// Garage (Du) : prix et achat, sans DOM ni THREE (testé sous Node). La modification elle-même est faite par game.vehicles.setMod (Dante, src/vehicles/mods.js).
import { MODS, MAX_LEVEL, PAINT_COLORS } from '../mods.js';
export { MODS, MAX_LEVEL, PAINT_COLORS };
export const PRIX_PEINTURE = 200;           // prix actuel de la boutique (economy/data/shops.js, « respray »)
export const PRIX_PAR_NIVEAU = 3000;        // niveau n = 3000 × n ; le niveau 1 vaut le « Moteur niveau 1 » actuel. Équilibrage proposé, à ajuster.
export const NOMS = { engine: 'Moteur', brakes: 'Freins', tires: 'Pneus', armor: 'Blindage' };
export const prixNiveau = (n) => PRIX_PAR_NIVEAU * n;
/** Paie puis applique ; rembourse si le véhicule refuse. eco : { spendMoney, addMoney } ; vehicles : { setMod }. */
export function acheter({ eco, vehicles, id, mod, niveau, couleur }) {
  if (mod !== 'paint' && (!MODS.includes(mod) || !Number.isInteger(niveau) || niveau < 1 || niveau > MAX_LEVEL)) return { ok: false, reason: 'bad-item' };
  const prix = mod === 'paint' ? PRIX_PEINTURE : prixNiveau(niveau);
  if (!eco.spendMoney(prix, `garage:${mod}`)) return { ok: false, reason: 'insufficient-funds', prix };
  const r = vehicles.setMod(id, mod, mod === 'paint' ? { color: couleur } : { level: niveau });
  if (!r || !r.ok) { eco.addMoney(prix, `refund:garage:${mod}`); return { ok: false, reason: (r && r.reason) || 'mod-failed', prix }; }
  return { ok: true, prix };
}
