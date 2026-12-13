// Résolveur de capsule (Nils) pour le joueur de Cleo. Fonction pure : le monde lui est passé.
//
// Contrat (proposé par Cleo, src/player/controller.js:105) :
//   resolveCapsule(from, to, capsule, world, opts) => { x, y, z }
//   from / to = { x, y, z } : PIEDS avant le pas et pieds voulus ; capsule = { radius, height, ... } (m).
// Cleo garde la gravité, le saut, la hauteur de marche et le sol : je ne corrige que
//   - XZ : poussée hors des murs (glissement le long de la paroi, par dépénétration) ;
//   - Y  : plafond (la tête ne passe pas dans le dessous d'un volume quand on monte).
// Pas de surface « marchable » sur les toits ou les véhicules pour l'instant (le sol reste celui d'Elsa).
//
// world = {
//   boxes(x, z, r)  => AABB { minX, maxX, minY, maxY, minZ, maxZ }[]  touchant le disque (x, z, r)
//   vehicles(x, z, r) => { x, y, z, heading, w, h, l }[]  véhicules pouvant toucher le disque (x, z, r) (optionnel ;
//                      une implémentation qui ignore les arguments et renvoie tous les véhicules reste correcte)
// }
// Obstacle franchissable : tout volume dont le haut est à moins de `stepHeight` au-dessus des pieds
// (bordure) ou dont le bas est au-dessus de la tête (surplomb) est ignoré.

const ITER = 4;           // passes de dépénétration par sous-pas
const POS = new Float64Array(2);   // position courante (x, z), réutilisée : resolveCapsule n'est pas réentrante
const LP = new Float64Array(2);    // position dans le repère d'un véhicule, réutilisée
const NONE = [];
const EPS = 1e-9;

export const DEFAULTS = { stepHeight: 0.35 };

/** Pousse (x, z) hors d'un rectangle [minX,maxX]×[minZ,maxZ] ; renvoie true si déplacé. out = [x, z]. */
function pushOutRect(out, r, minX, maxX, minZ, maxZ, px, pz) {
  const x = out[0], z = out[1];
  const cx = x < minX ? minX : x > maxX ? maxX : x;
  const cz = z < minZ ? minZ : z > maxZ ? maxZ : z;
  const dx = x - cx, dz = z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return false;
  if (d2 > EPS) {
    const d = Math.sqrt(d2), k = (r - d) / d;
    out[0] = x + dx * k; out[1] = z + dz * k;
    return true;
  }
  // Centre DANS le rectangle : on sort par la face du côté d'où l'on vient, sinon par la plus proche.
  if (px < minX) { out[0] = minX - r; return true; }
  if (px > maxX) { out[0] = maxX + r; return true; }
  if (pz < minZ) { out[1] = minZ - r; return true; }
  if (pz > maxZ) { out[1] = maxZ + r; return true; }
  const l = x - minX, rr = maxX - x, b = z - minZ, f = maxZ - z;
  const m = Math.min(l, rr, b, f);
  if (m === l) out[0] = minX - r; else if (m === rr) out[0] = maxX + r;
  else if (m === b) out[1] = minZ - r; else out[1] = maxZ + r;
  return true;
}

export function resolveCapsule(from, to, capsule, world, opts = {}) {
  const r = capsule.radius, h = capsule.height;
  const step = opts.stepHeight ?? DEFAULTS.stepHeight;
  const dx = to.x - from.x, dz = to.z - from.z;
  const dist = Math.hypot(dx, dz);
  const n = Math.max(1, Math.ceil(dist / (r * 0.5)));   // sous-pas : jamais plus d'un demi-rayon à la fois
  const pos = POS; pos[0] = from.x; pos[1] = from.z;
  let ty = to.y;

  // Véhicules susceptibles d'être touchés pendant tout le déplacement : disque centré au milieu du trajet.
  // Colliders susceptibles d'être touchés pendant tout le déplacement et ses poussées : UNE seule requête.
  const boxes = world.boxes ? world.boxes(from.x + dx / 2, from.z + dz / 2, dist / 2 + 4 * r + 0.1) : NONE;
  const vehicles = world.vehicles ? world.vehicles(from.x + dx / 2, from.z + dz / 2, dist / 2 + r + 1) : null;

  for (let i = 1; i <= n; i++) {
    const k = i / n;
    const px = pos[0], pz = pos[1];
    pos[0] += dx / n; pos[1] += dz / n;                  // on avance depuis la position CORRIGÉE (sinon la poussée est perdue)
    const fy = from.y + (to.y - from.y) * k;            // pieds à ce sous-pas
    const head = (to.y > from.y ? from.y : fy) + h;      // en montant, le plafond est traité plus bas (clamp en Y), pas comme un mur
    for (let it = 0; it < ITER; it++) {
      let moved = false;
      for (const b of boxes) {
        if (fy + step >= b.maxY || head <= b.minY) continue;      // bordure franchissable / surplomb
        if (pushOutRect(pos, r, b.minX, b.maxX, b.minZ, b.maxZ, px, pz)) moved = true;
      }
      if (vehicles) for (const v of vehicles) {
        if (fy + step >= v.y + v.h || head <= v.y) continue;
        const reach = r + 0.5 * Math.hypot(v.w, v.l);
        if (Math.abs(pos[0] - v.x) > reach || Math.abs(pos[1] - v.z) > reach) continue;
        const s = Math.sin(v.heading), c = Math.cos(v.heading);
        // repère local : x = droite (-c, s), z = avant (s, c)
        const lp = LP; lp[0] = -c * (pos[0] - v.x) + s * (pos[1] - v.z); lp[1] = s * (pos[0] - v.x) + c * (pos[1] - v.z);
        const lpx = -c * (px - v.x) + s * (pz - v.z), lpz = s * (px - v.x) + c * (pz - v.z);
        if (pushOutRect(lp, r, -v.w / 2, v.w / 2, -v.l / 2, v.l / 2, lpx, lpz)) {
          pos[0] = v.x + lp[0] * -c + lp[1] * s;
          pos[1] = v.z + lp[0] * s + lp[1] * c;
          moved = true;
        }
      }
      if (!moved) break;
    }
  }

  // Plafond : en montant, la tête s'arrête sous le dessous d'un volume dont l'emprise est au-dessus de nous.
  if (to.y > from.y) {
    for (const b of boxes) {
      if (b.minY < from.y + h - 1e-6) continue;                      // pas un plafond (on le touche déjà par le côté)
      if (to.y + h <= b.minY) continue;                              // la tête n'y arrive pas
      const cx = pos[0] < b.minX ? b.minX : pos[0] > b.maxX ? b.maxX : pos[0];
      const cz = pos[1] < b.minZ ? b.minZ : pos[1] > b.maxZ ? b.maxZ : pos[1];
      if ((pos[0] - cx) ** 2 + (pos[1] - cz) ** 2 >= r * r) continue; // pas sous ce volume
      ty = Math.min(ty, b.minY - h);
    }
  }
  return { x: pos[0], y: ty, z: pos[1] };
}
