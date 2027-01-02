// Refuse une sauvegarde v1 vide ou abîmée AVANT que le noyau ne touche à la partie (#765).
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const okWallet = (w) => isObj(w) && Number.isFinite(w.balance);

export function check(save) {
  if (!isObj(save)) throw new Error("sauvegarde illisible");
  if (!isObj(save.modules) || Object.keys(save.modules).length === 0) throw new Error("sauvegarde vide : rien à charger");
  if ("economy" in save.modules) {
    const e = save.modules.economy;
    // Format à bourses (v2 et v3 de l'économie) ou ancien format à un seul solde.
    const ok = isObj(e) && (isObj(e.wallets) ? Object.keys(e.wallets).length > 0 && Object.values(e.wallets).every(okWallet) : okWallet(e));
    if (!ok) throw new Error("sauvegarde abîmée : argent illisible");
  }
  return save;
}
