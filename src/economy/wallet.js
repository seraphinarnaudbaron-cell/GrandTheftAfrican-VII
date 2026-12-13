// Portefeuille (Quentin). Logique pure : aucune dépendance au jeu, testable seule.
// Les montants sont des entiers de dollars, jamais négatifs.

export const MAX_MONEY = 2_000_000_000; // plafond de GTA V (MECANIQUES §11)
const MAX_HISTORY = 50;

export function createWallet(initial = 0) {
  return { balance: Math.min(MAX_MONEY, Math.max(0, Math.floor(initial) || 0)), history: [] };
}

function record(w, entry) {
  w.history.push(entry);
  if (w.history.length > MAX_HISTORY) w.history.splice(0, w.history.length - MAX_HISTORY);
}

const valid = (n) => Number.isFinite(n) && n > 0;

/** Crédite `amount`, plafonné à MAX_MONEY. Renvoie le montant réellement crédité (0 si invalide ou plein). */
export function credit(w, amount, reason = "credit") {
  if (!valid(amount)) return 0;
  const a = Math.min(Math.floor(amount), MAX_MONEY - w.balance);
  if (a <= 0) return 0;
  w.balance += a;
  record(w, { delta: a, reason, balance: w.balance });
  return a;
}

/** Débite exactement `amount` ou rien. Renvoie true si le paiement a eu lieu. */
export function spend(w, amount, reason = "spend") {
  if (!valid(amount)) return false;
  const a = Math.floor(amount);
  if (a <= 0 || a > w.balance) return false;
  w.balance -= a;
  record(w, { delta: -a, reason, balance: w.balance });
  return true;
}

/** Prélève jusqu'à `amount` (plafonné au solde : pénalités). Renvoie le montant prélevé. */
export function charge(w, amount, reason = "charge") {
  if (!valid(amount)) return 0;
  const a = Math.min(Math.floor(amount), w.balance);
  if (a <= 0) return 0;
  w.balance -= a;
  record(w, { delta: -a, reason, balance: w.balance });
  return a;
}

export function serializeWallet(w) {
  return { balance: w.balance, history: w.history.slice() };
}

export function restoreWallet(w, data) {
  const b = data && Number.isFinite(data.balance) ? Math.min(MAX_MONEY, Math.max(0, Math.floor(data.balance))) : 0;
  w.balance = b;
  w.history = Array.isArray(data && data.history) ? data.history.slice(-MAX_HISTORY) : [];
}
