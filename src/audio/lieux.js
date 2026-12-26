// Ambiance par lieu réel (Vercors). Table et sélection écrites par Is (claude/reports/is/ambiances.js, 2026-12-25),
// reprises ici par Leo ; les réglages sonores sont dans AMBIENCES (mix.js). Réglées sans écoute. Pur : ni DOM, ni Web Audio.
import { loadForet } from "../world/terrain/vercors-sentiers/foret.js";

export const REGLAGES = { distRiviere: 40, rayonForet: 25, partForet: 0.5, stabilite: 2 }; // m, m, 0..1, s

/** Distance (m) au cours d'eau le plus proche ; hydro = game.terrain.real.hydro ([{ nature, pts: [[x, z]] }]). */
export function distanceEau(hydro, x, z) {
  let best = Infinity;
  for (const c of hydro ?? []) for (let k = 0; k + 1 < c.pts.length; k++) {
    const [ax, az] = c.pts[k], dx = c.pts[k + 1][0] - ax, dz = c.pts[k + 1][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9)));
    best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z));
  }
  return best;
}

/** Part de cellules boisées autour de (x, z) ; foret = loadForet() (codes 1 à 5 ; 6 = lande, exclue). */
export function partBoisee(foret, x, z, { n = 481, pas = 5, rayon = REGLAGES.rayonForet } = {}) {
  if (!foret) return 0;
  const ci = Math.round(x / pas + (n - 1) / 2), cj = Math.round(z / pas + (n - 1) / 2), r = Math.round(rayon / pas);
  let bois = 0, total = 0;
  for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
    if (i < 0 || j < 0 || i >= n || j >= n || (i - ci) ** 2 + (j - cj) ** 2 > r * r) continue;
    total++; const c = foret[j * n + i]; if (c >= 1 && c <= 5) bois++;
  }
  return total ? bois / total : 0;
}

/** Priorité : rivière, bourg, forêt, hameau, campagne. type = champ `type` de « lieu:enter ». */
export function choisir({ type = null, part = 0, dist = Infinity }) {
  if (dist <= REGLAGES.distRiviere) return "riviere";
  if (type === "bourg" || type === "quartier") return "bourg";
  if (part >= REGLAGES.partForet) return "foret";
  return type === "hameau" ? "hameau" : "campagne";
}

/** Évite le clignotement en lisière : une nouvelle ambiance doit durer `stabilite` secondes. */
export function creerSelecteur(stabilite = REGLAGES.stabilite) {
  let actuel = null, candidat = null, t = 0;
  return (nom, dt) => {
    if (actuel === null) actuel = nom;
    if (nom === actuel) { candidat = null; t = 0; return actuel; }
    if (nom !== candidat) { candidat = nom; t = 0; }
    t += dt;
    if (t >= stabilite) { actuel = nom; candidat = null; t = 0; }
    return actuel;
  };
}

/** Sélecteur branché sur le jeu : `at(game, x, z, dt)` rend le nom d'ambiance, ou null hors de la carte réelle. */
export function createPlaceAmbience(load = loadForet) {
  let foret = null, demande = false;
  const stable = creerSelecteur();
  return (game, x, z, dt) => {
    const real = game.terrain && game.terrain.real;
    if (!real) return null;
    if (!demande) { demande = true; Promise.resolve(load()).then((f) => { foret = f; }, () => {}); }
    const zone = game.lieux ? game.lieux.at(x, z).zone : null;
    return stable(choisir({ type: zone && zone.t, part: partBoisee(foret, x, z), dist: distanceEau(real.hydro, x, z) }), dt);
  };
}
