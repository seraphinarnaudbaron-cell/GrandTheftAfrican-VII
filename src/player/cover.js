// Abris côté joueur (Cleo). Iris détecte l'abri et tient l'état (`combat:cover` : normale du mur, point d'ancrage,
// hauteur) ; ici on déplace le joueur : dos au mur, il ne peut que glisser le long, jamais le traverser ni s'en
// éloigner en marchant. Fonctions pures (testables sous Node), aucun import du reste du module.

/**
 * Vitesse voulue le long du mur, plus le léger rappel qui garde le joueur sur la ligne d'abri.
 * @param p      { x, z } position du joueur (pieds)
 * @param cover  { nx, nz (normale du mur, tournée vers le joueur), ax, az (point d'ancrage) }
 * @param ix,iz  intention de déplacement MONDE (norme <= 1)
 * @param cfg    CONFIG.cover : { speed, pull, maxPull, slideLimit }
 * @param out    { vx, vz } réutilisé (pas d'allocation par pas)
 * @returns out, avec en plus `along` (position le long du mur depuis l'ancre, m) et `slide` (-1..1, vitesse relative)
 */
export function coverVelocity(p, cover, ix, iz, cfg, out) {
  const tx = cover.nz, tz = -cover.nx;                    // tangente du mur (normale tournée de 90°)
  const along = (p.x - cover.ax) * tx + (p.z - cover.az) * tz;
  const off = (p.x - cover.ax) * cover.nx + (p.z - cover.az) * cover.nz; // écart à la ligne d'abri (m, + = trop loin du mur)
  let s = ix * tx + iz * tz;                              // part de l'intention qui longe le mur ; le reste est perdu
  s = s > 1 ? 1 : s < -1 ? -1 : s;
  // Au bout de la course permise on s'arrête (Iris fait sortir de l'abri à 1,3 m de l'ancre : on reste en deçà)
  if ((s > 0 && along >= cfg.slideLimit) || (s < 0 && along <= -cfg.slideLimit)) s = 0;
  let pull = -off * cfg.pull;
  pull = pull > cfg.maxPull ? cfg.maxPull : pull < -cfg.maxPull ? -cfg.maxPull : pull;
  out.vx = tx * s * cfg.speed + cover.nx * pull;
  out.vz = tz * s * cfg.speed + cover.nz * pull;
  out.along = along;
  out.slide = s;
  return out;
}

/** Cap du personnage à l'abri : dos au mur, donc dans le sens de la normale (qui s'éloigne du mur). */
export function coverHeading(cover) {
  return Math.atan2(cover.nx, cover.nz);
}

/**
 * Convertit l'événement `combat:cover` (état "enter") en l'abri du contrôleur, dans `out`, sans allocation.
 * Renvoie null si la normale ou l'ancre sont inutilisables (le joueur ignore alors l'abri plutôt que d'aller à NaN).
 */
export function coverFromEvent(d, out) {
  if (!d || !d.normal || !d.anchor) return null;
  const nx = +d.normal.x, nz = +d.normal.z, ax = +d.anchor.x, az = +d.anchor.z;
  const l = Math.hypot(nx, nz);
  if (!(l > 1e-6) || !Number.isFinite(ax) || !Number.isFinite(az)) return null;
  out.nx = nx / l; out.nz = nz / l; out.ax = ax; out.az = az;
  out.low = d.height === "low";
  return out;
}
