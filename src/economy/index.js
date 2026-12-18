// Module économie (Quentin). API : voir claude/quentin.md, « Infos pour les autres ».
// Un portefeuille par personnage ; le personnage par défaut est `game.state.activeCharacter`.
import { CONFIG } from "./config.js";
import { createProximity } from "./proximity.js";
import { SHOPS, CHARACTERS } from "./data/shops.js";
import { createCatalog } from "./shops.js";
import { STOCKS, MARKET_STEP_SECONDS } from "./data/stocks.js";
import { createMarket } from "./stocks.js";
import { createWallet, credit, spend, charge, serializeWallet, restoreWallet, MAX_MONEY } from "./wallet.js";

let game = null;
let catalog = createCatalog(SHOPS);
let wallets = {};
let owned = {}; // characterId -> { itemId: quantité } (clé `shopId/itemId`)
let offs = [];
let market = createMarket(STOCKS, 1);
let portfolios = {}; // characterId -> { symbole: { shares, invested } }
let acc = 0;
let incomeAcc = 0;
const zones = createProximity(SHOPS.map((s) => s.id));

function fresh() {
  wallets = {}; owned = {}; portfolios = {}; acc = 0; incomeAcc = 0;
  market = createMarket(STOCKS, CONFIG.marketSeed);
  for (const c of CHARACTERS) { wallets[c] = createWallet(CONFIG.startingMoney); owned[c] = {}; portfolios[c] = {}; }
}
fresh();

function emit(name, data) { if (game) game.emit(name, data); }
function who(id) {
  const c = id || (game && game.state.get("activeCharacter")) || CHARACTERS[0];
  if (!wallets[c]) { wallets[c] = createWallet(CONFIG.startingMoney); owned[c] = {}; portfolios[c] = {}; }
  return c;
}
function changed(characterId, delta, reason) {
  emit("economy:changed", { characterId, balance: wallets[characterId].balance, delta, reason });
}

export const MAX = MAX_MONEY;
export function getMoney(characterId) { return wallets[who(characterId)].balance; }
export function canAfford(amount, characterId) {
  return Number.isFinite(amount) && amount >= 0 && amount <= getMoney(characterId);
}

/** Ajoute de l'argent (plafonné à 2 000 000 000). Renvoie le montant réellement crédité. */
export function addMoney(amount, reason = "credit", characterId) {
  const c = who(characterId);
  const a = credit(wallets[c], amount, reason);
  if (a) changed(c, a, reason);
  return a;
}

/** Paie exactement `amount` ou refuse (rien retiré, `economy:refused`). */
export function spendMoney(amount, reason = "spend", characterId) {
  const c = who(characterId);
  if (spend(wallets[c], amount, reason)) { changed(c, -Math.floor(amount), reason); return true; }
  emit("economy:refused", { characterId: c, amount, balance: wallets[c].balance, reason });
  return false;
}

export function getHistory(characterId) { return wallets[who(characterId)].history.slice(); }
export function getShops() { return catalog.shops(); }
export function getShop(shopId) { return catalog.shop(shopId); }
export function owns(shopId, itemId, characterId) { return (owned[who(characterId)][`${shopId}/${itemId}`] || 0) > 0; }

/** Vrai si la police recherche le joueur : pas d'achat en magasin (GTA V). Lu sans supposer que le module existe. */
function policeBlocks() {
  try { return !!(game && game.police && game.police.blocksActivities); } catch { return false; }
}

/**
 * Un gilet n'apporte rien si le joueur actif porte déjà autant ou plus (Cleo garde le meilleur niveau : Math.max).
 * On ne sait lire l'armure que du personnage actif (`game.player.armor`) ; pour un autre personnage, on ne bloque pas.
 */
function armorGivesNothing(characterId, item) {
  try {
    const active = game && game.state.get("activeCharacter");
    const worn = game && game.player && game.player.armor;
    const level = Number(item.data && item.data.armor);
    return (!active || active === characterId) && Number.isFinite(worn) && Number.isFinite(level) && worn >= level;
  } catch { return false; }
}

/**
 * Achète `qty` fois un article. Renvoie { ok, reason?, price? }.
 * En cas de succès : débite, émet `economy:purchase` (le consommateur donne l'objet : Iris pour
 * armes et munitions, Dante pour véhicules et modifications) puis `economy:changed`.
 */
// Achat en cours d'émission, pour savoir si le consommateur l'a refusé (vehicle:mod-failed).
let pending = null;

export function buy(shopId, itemId, { characterId, qty = 1 } = {}) {
  const c = who(characterId);
  const item = catalog.item(shopId, itemId);
  if (!item) return { ok: false, reason: "unknown-item" };
  if (policeBlocks()) {
    emit("economy:refused", { characterId: c, amount: item.price * (Number.isInteger(qty) ? qty : 1), balance: wallets[c].balance, reason: "police" });
    return { ok: false, reason: "police" };
  }
  if (item.kind === "armor" && armorGivesNothing(c, item)) {
    emit("economy:refused", { characterId: c, amount: item.price, balance: wallets[c].balance, reason: "armor-already-better" });
    return { ok: false, reason: "armor-already-better" };
  }
  if (!Number.isInteger(qty) || qty < 1 || (!item.repeatable && qty > 1)) return { ok: false, reason: "bad-quantity" };
  const key = `${shopId}/${itemId}`;
  if (!item.repeatable && owned[c][key]) return { ok: false, reason: "already-owned" };
  const price = item.price * qty;
  if (!spendMoney(price, `buy:${key}`, c)) return { ok: false, reason: "insufficient-funds", price };
  owned[c][key] = (owned[c][key] || 0) + qty;
  const current = (pending = { characterId: c, itemId, failed: null });
  emit("economy:purchase", { characterId: c, shopId, itemId, kind: item.kind, qty, price, data: item.data || null });
  pending = null;
  if (current.failed) {
    // Modification refusée pendant l'émission (remboursée par onModFailed) : l'article n'est pas acquis.
    owned[c][key] -= qty;
    if (!owned[c][key]) delete owned[c][key];
    return { ok: false, reason: current.failed };
  }
  return { ok: true, price };
}

// --- Bourse ---------------------------------------------------------------------------
export function getStocks() { return market.list(); }
export function getPortfolio(characterId) {
  const p = portfolios[who(characterId)];
  return Object.entries(p).filter(([, v]) => v.shares > 0).map(([id, v]) => ({
    id, shares: v.shares, invested: v.invested, value: Math.floor(market.price(id) * v.shares),
  }));
}

/** Achète `shares` actions (entier ≥ 1) au cours actuel. Renvoie { ok, price?, total?, reason? }. */
export function buyStock(symbol, shares, { characterId } = {}) {
  const c = who(characterId);
  const price = market.price(symbol);
  if (price === null) return { ok: false, reason: "unknown-stock" };
  if (!Number.isInteger(shares) || shares < 1) return { ok: false, reason: "bad-quantity" };
  const total = Math.ceil(price * shares);
  if (!spendMoney(total, `stock:buy:${symbol}`, c)) return { ok: false, reason: "insufficient-funds", total };
  const pos = portfolios[c][symbol] || (portfolios[c][symbol] = { shares: 0, invested: 0 });
  pos.shares += shares; pos.invested += total;
  emit("economy:trade", { characterId: c, symbol, side: "buy", shares, price, total });
  return { ok: true, price, total };
}

/** Vend `shares` actions au cours actuel (le produit est arrondi à l'inférieur). */
export function sellStock(symbol, shares, { characterId } = {}) {
  const c = who(characterId);
  const price = market.price(symbol);
  if (price === null) return { ok: false, reason: "unknown-stock" };
  const pos = portfolios[c][symbol];
  if (!Number.isInteger(shares) || shares < 1) return { ok: false, reason: "bad-quantity" };
  if (!pos || pos.shares < shares) return { ok: false, reason: "not-enough-shares" };
  const total = Math.floor(price * shares);
  pos.invested = Math.round(pos.invested * (1 - shares / pos.shares));
  pos.shares -= shares;
  addMoney(total, `stock:sell:${symbol}`, c);
  emit("economy:trade", { characterId: c, symbol, side: "sell", shares, price, total });
  return { ok: true, price, total };
}

/** Revenu total par intervalle des propriétés d'un personnage. */
export function getIncome(characterId) {
  let sum = 0;
  for (const [key, n] of Object.entries(owned[who(characterId)])) {
    if (n < 1) continue;
    const [shopId, itemId] = key.split("/");
    const it = catalog.item(shopId, itemId);
    if (it && it.kind === "property" && it.data && Number.isFinite(it.data.income)) sum += it.data.income;
  }
  return sum;
}

function payIncome() {
  for (const c of Object.keys(wallets)) {
    const amount = getIncome(c);
    if (!amount) continue;
    const paid = addMoney(amount, "income", c);
    if (paid) emit("economy:income", { characterId: c, amount: paid });
  }
}

/** Appelé par la boucle du jeu avec le dt de jeu (secondes) : fait avancer les cours. */
/** Boutique devant laquelle se trouve le personnage actif : { shopId, name } ou null. */
export function nearbyShop() {
  const z = zones.current();
  return z ? { shopId: z.shopId, name: catalog.shop(z.shopId).name } : null;
}

function watchShops() {
  const change = game && zones.update(game);
  if (!change) return;
  const { left, entered } = change;
  if (left) emit("economy:shop-exit", { characterId: left.characterId, shopId: left.shopId });
  if (entered) emit("economy:shop-enter", { characterId: entered.characterId, shopId: entered.shopId, name: catalog.shop(entered.shopId).name });
}

export function update(dt) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  watchShops();
  incomeAcc += dt;
  while (incomeAcc >= CONFIG.incomeIntervalSeconds) { incomeAcc -= CONFIG.incomeIntervalSeconds; payIncome(); }
  acc += dt;
  let stepped = false;
  while (acc >= MARKET_STEP_SECONDS) { acc -= MARKET_STEP_SECONDS; market.step(); stepped = true; }
  if (stepped) emit("economy:stocks", { stocks: market.list().map((s) => ({ id: s.id, price: s.price })) });
}

function onStockShift(d) {
  if (d && market.shift(d.symbol, d.pct)) emit("economy:stocks", { stocks: market.list().map((s) => ({ id: s.id, price: s.price })) });
}

/** Dante n'a pas pu appliquer la modification payée : on rembourse (vehicle:mod-failed porte `price` et `characterId`). */
function onModFailed(d) {
  if (pending && d && d.itemId === pending.itemId && who(d.characterId) === pending.characterId) pending.failed = d.reason ?? "mod-failed";
  if (d && Number.isFinite(d.price) && d.price > 0) {
    const paid = addMoney(d.price, `refund:vehicle-mod:${d.itemId ?? ""}`, d.characterId);
    if (paid) emit("economy:refund", { characterId: who(d.characterId), amount: paid, itemId: d.itemId ?? null, reason: d.reason ?? null });
  }
}

function onMissionPassed(d) {
  const money = d && d.reward && d.reward.money;
  if (money) addMoney(money, `mission:${d.id}`, d.characterId);
}

function onRespawn(d) {
  // Facture seulement : la confiscation d'armure et de munitions (d.confiscate) revient à Iris.
  const fee = d && d.fee;
  if (!fee) return;
  const c = who(d.characterId);
  // Hôpital : proportionnelle à l'argent porté et plafonnée ; `fee` (Cleo) est la limite haute demandée.
  // Police (caution) : montant fixe `fee`, plafonné au solde ; le montant réel n'a pas été trouvé.
  const due = d.kind === "hospital"
    ? Math.min(fee, CONFIG.hospitalBillCap, Math.floor(wallets[c].balance * CONFIG.hospitalBillRatio))
    : fee;
  const taken = charge(wallets[c], due, `respawn:${d.kind}`);
  if (taken) changed(c, -taken, `respawn:${d.kind}`);
}

export function init(g) {
  game = g;
  fresh();
  zones.reset();
  offs.forEach((f) => f());
  offs = [g.on("mission:passed", onMissionPassed), g.on("player:respawn", onRespawn), g.on("stocks:shift", onStockShift), g.on("vehicle:mod-failed", onModFailed)];
  for (const c of CHARACTERS) changed(c, 0, "init");
}

export function serialize() {
  const wal = {};
  for (const c of Object.keys(wallets)) wal[c] = serializeWallet(wallets[c]);
  return {
    version: 3, wallets: wal, owned: JSON.parse(JSON.stringify(owned)),
    portfolios: JSON.parse(JSON.stringify(portfolios)), market: market.save(), acc, incomeAcc,
  };
}

export function deserialize(data) {
  fresh();
  if (data && data.wallets) {
    for (const c of Object.keys(data.wallets)) { who(c); restoreWallet(wallets[c], data.wallets[c]); }
    for (const c of Object.keys(data.owned || {})) { who(c); owned[c] = { ...data.owned[c] }; }
    for (const c of Object.keys(data.portfolios || {})) { who(c); portfolios[c] = JSON.parse(JSON.stringify(data.portfolios[c])); }
    market.load(data.market);
    acc = Number.isFinite(data.acc) ? data.acc : 0;
    incomeAcc = Number.isFinite(data.incomeAcc) ? data.incomeAcc : 0;
  } else if (data && Number.isFinite(data.balance)) {
    restoreWallet(wallets[who()], data); // ancien format (une seule bourse)
  }
  for (const c of Object.keys(wallets)) changed(c, 0, "load");
}
