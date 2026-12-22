// Effets des compétences (MECANIQUES.md §3) : données réglables et calculs PURS. Valeurs de départ choisies par Paul,
// à ajuster en jouant : ce ne sont pas des valeurs de GTA V. Compétence sur 0..100, l'effet varie linéairement.
// Chaque entrée : [facteur à 0, facteur à 100]. 1 = comportement actuel du jeu.
export const EFFECTS = {
  shootingSpread: { skill: "shooting", range: [1, 0.55] },   // dispersion des tirs (Iris : à multiplier à spreadMul)
  drivingGrip: { skill: "driving", range: [1, 1.15] },       // adhérence du véhicule conduit (Dante)
  stealthDetection: { skill: "stealth", range: [1, 0.6] },   // portée de détection par la police et les PNJ (Jules, IA)
  flyingStability: { skill: "flying", range: [1, 0.5] },     // turbulences (aucun aéronef dans le jeu pour l'instant)
};

export const LABELS = { endurance: "Endurance", lungs: "Apnée", shooting: "Tir", strength: "Force", stealth: "Discrétion", flying: "Pilotage", driving: "Conduite", special: "Capacité spéciale" };

/** Multiplicateur d'un effet pour des compétences données. Effet ou compétence inconnus, valeur illisible : 1 (neutre) ou niveau 0. */
export function multiplier(effect, skills, table = EFFECTS) {
  const e = table[effect];
  if (!e) return 1;
  const raw = skills && skills[e.skill];
  const t = Number.isFinite(raw) ? Math.min(100, Math.max(0, raw)) / 100 : 0;
  return e.range[0] + (e.range[1] - e.range[0]) * t;
}

/** Compétences dont la partie entière a monté entre deux relevés : [{ skill, level }]. */
export function levelUps(before, after) {
  if (!before || !after) return [];
  const out = [];
  for (const k of Object.keys(LABELS)) {
    if (Number.isFinite(before[k]) && Number.isFinite(after[k]) && Math.floor(after[k]) > Math.floor(before[k])) out.push({ skill: k, level: Math.floor(after[k]) });
  }
  return out;
}
