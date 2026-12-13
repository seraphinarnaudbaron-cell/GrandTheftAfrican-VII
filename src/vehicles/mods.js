// Modifications de véhicule (atelier de Quentin) : données pures, sans dépendance.
// Chaque modification a un niveau 0..MAX_LEVEL ; applyMods() produit les paramètres effectifs
// à partir des paramètres de base du type, sans jamais les modifier.

export const MAX_LEVEL = 4;
export const MODS = ["engine", "brakes", "tires", "armor"]; // + "paint" (couleur, sans niveau)

export const PAINT_COLORS = [0xd04040, 0x3070d0, 0x30a050, 0xe0c030, 0xf0f0f0, 0x202020, 0xe07020, 0x8040c0];

export const emptyMods = () => ({ engine: 0, brakes: 0, tires: 0, armor: 0 });

/** Paramètres effectifs : moteur (accélération, vitesse max), freins, pneus (adhérence), blindage (résistance aux chocs). */
export function applyMods(base, mods) {
  const p = { ...base };
  p.accel = base.accel * (1 + 0.08 * mods.engine);
  p.maxSpeed = base.maxSpeed * (1 + 0.04 * mods.engine);
  p.brake = base.brake * (1 + 0.1 * mods.brakes);
  p.grip = base.grip * (1 + 0.05 * mods.tires);
  p.fragility = base.fragility * Math.max(0.3, 1 - 0.15 * mods.armor);
  p.bodyHealth = base.bodyHealth * (1 + 0.2 * mods.armor);
  return p;
}
