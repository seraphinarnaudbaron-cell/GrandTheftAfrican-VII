// Marché boursier (Quentin). Logique pure, déterministe (générateur à graine), sans dépendance au jeu.
const HISTORY = 30;
const MIN_PRICE = 1;

/** Générateur à graine dont l'état peut être lu et restauré (pour la sauvegarde). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.state = () => a;
  f.setState = (v) => { a = v >>> 0; };
  return f;
}

const round2 = (n) => Math.round(n * 100) / 100;

export function createMarket(defs, seed = 1) {
  const rng = mulberry32(seed);
  const stocks = new Map();
  for (const d of defs) stocks.set(d.id, { ...d, price: round2(d.price), history: [round2(d.price)] });
  const gauss = () => {
    const u = Math.max(rng(), 1e-12), v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const push = (s, p) => { s.price = p; s.history.push(p); if (s.history.length > HISTORY) s.history.shift(); };
  return {
    /** Un pas de marché : tous les cours bougent. */
    step() {
      for (const s of stocks.values()) push(s, Math.max(MIN_PRICE, round2(s.price * Math.exp(s.drift + s.vol * gauss()))));
    },
    /** Choc externe (événement du jeu) : multiplie le cours, borné à ±50 % par appel. */
    shift(id, pct) {
      const s = stocks.get(id);
      if (!s || !Number.isFinite(pct)) return false;
      push(s, Math.max(MIN_PRICE, round2(s.price * (1 + Math.max(-0.5, Math.min(0.5, pct))))));
      return true;
    },
    price: (id) => (stocks.has(id) ? stocks.get(id).price : null),
    list: () => [...stocks.values()].map((s) => ({ id: s.id, name: s.name, price: s.price, history: s.history.slice() })),
    save: () => ({
      rng: rng.state(),
      stocks: Object.fromEntries([...stocks.values()].map((s) => [s.id, { price: s.price, history: s.history.slice() }])),
    }),
    load(data) {
      if (!data || !data.stocks) return;
      for (const [id, v] of Object.entries(data.stocks)) {
        const s = stocks.get(id);
        if (s && Number.isFinite(v.price) && v.price >= MIN_PRICE) {
          s.price = v.price;
          s.history = Array.isArray(v.history) ? v.history.filter(Number.isFinite).slice(-HISTORY) : [v.price];
          if (!s.history.length) s.history = [v.price];
        }
      }
      if (Number.isFinite(data.rng)) rng.setState(data.rng);
    },
  };
}
