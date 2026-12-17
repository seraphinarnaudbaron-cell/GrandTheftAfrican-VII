// Escalade du joueur à pied (Issue #304, slot J2) : trouver un rebord devant soi et calculer la trajectoire pour s'y hisser.
//
// Fonctions PURES : le monde est passé en paramètre (liste de boîtes AABB { minX, maxX, minY, maxY, minZ, maxZ }, celles
// de game.city.getCollidersNear), rien n'est lu dans `game`. Le contrôleur (controller.js) s'en sert quand le joueur
// appuie sur « saut » face à un mur dont le haut est à portée : au lieu de sauter, il s'agrippe et se hisse dessus.
//
// Repère : le joueur est repéré par ses PIEDS (x, y, z) ; cap = atan2(dx, dz) (même convention que le contrôleur).
import { CONFIG } from "./config.js";

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const seg = (u, a, b) => clamp01((u - a) / (b - a));
const EPS = 1e-9;

/**
 * Entrée et sortie d'un rayon (partant de (ox, oz) dans la direction unitaire (dx, dz)) dans le rectangle XZ d'une boîte.
 * Écrit { tIn, tOut, nx, nz } dans `out` (nx, nz : normale de la face d'entrée, vers l'extérieur) ; false si le rayon la manque.
 */
export function raySlabXZ(out, ox, oz, dx, dz, b) {
  let tMin = -Infinity, tMax = Infinity, nx = 0, nz = 0;
  if (Math.abs(dx) < EPS) {
    if (ox < b.minX || ox > b.maxX) return false;
  } else {
    let t1 = (b.minX - ox) / dx, t2 = (b.maxX - ox) / dx, n = -1;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; n = 1; }
    if (t1 > tMin) { tMin = t1; nx = n; nz = 0; }
    if (t2 < tMax) tMax = t2;
  }
  if (Math.abs(dz) < EPS) {
    if (oz < b.minZ || oz > b.maxZ) return false;
  } else {
    let t1 = (b.minZ - oz) / dz, t2 = (b.maxZ - oz) / dz, n = -1;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; n = 1; }
    if (t1 > tMin) { tMin = t1; nx = 0; nz = n; }
    if (t2 < tMax) tMax = t2;
  }
  if (tMax < tMin || tMax < 0) return false;
  out.tIn = tMin; out.tOut = tMax; out.nx = nx; out.nz = nz;
  return true;
}

const HIT = { tIn: 0, tOut: 0, nx: 0, nz: 0 };

/**
 * Cherche un rebord escaladable devant le joueur.
 * @param {ArrayLike<object>} boxes boîtes AABB proches (au moins celles qui touchent le disque de portée)
 * @param {{x:number,y:number,z:number}} p pieds du joueur
 * @param {number} dx direction voulue (unitaire, plan XZ)
 * @param {number} dz
 * @param {number} radius rayon de la capsule du joueur
 * @param {object} [C] CONFIG.climb
 * @param {object} [out] objet réutilisé pour le résultat
 * @returns {object|null} { x1, y1, z1 (arrivée, pieds), hx, hz (point d'accroche), height, heading, nx, nz, id } ou null
 */
export function findLedge(boxes, p, dx, dz, radius, C = CONFIG.climb, out = {}) {
  if (!boxes || !boxes.length) return null;
  let best = null, bestT = Infinity;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const height = b.maxY - p.y;
    if (!(height >= C.minHeight && height <= C.maxHeight)) continue;      // trop bas (on marche) ou hors d'atteinte
    if (b.minY > p.y + C.chestHeight) continue;                           // surplomb : rien à saisir à hauteur de poitrine
    if (!raySlabXZ(HIT, p.x, p.z, dx, dz, b)) continue;
    const tIn = Math.max(HIT.tIn, 0);
    if (HIT.tIn < 0) continue;                                            // déjà dans la boîte : pas un mur devant soi
    if (tIn - radius > C.reach) continue;                                 // trop loin
    if (HIT.tOut - tIn < C.topDepth) continue;                            // dessus trop étroit pour s'y tenir
    if (tIn < bestT) { bestT = tIn; best = b; out.nx = HIT.nx; out.nz = HIT.nz; out.tOut = HIT.tOut; }
  }
  if (!best) return null;
  const top = best.maxY;
  const inset = Math.min(C.inset, (out.tOut - bestT) * 0.5);              // jamais au-delà du milieu de la surface
  const x1 = p.x + dx * (bestT + inset), z1 = p.z + dz * (bestT + inset);
  // Place libre au-dessus du rebord : aucune autre boîte ne doit gêner la tête à l'arrivée
  for (let i = 0; i < boxes.length; i++) {
    const c = boxes[i];
    if (c === best) continue;
    if (x1 + radius < c.minX || x1 - radius > c.maxX || z1 + radius < c.minZ || z1 - radius > c.maxZ) continue;
    if (c.maxY > top + 0.05 && c.minY < top + C.headroom) return null;
  }
  out.x1 = x1; out.y1 = top; out.z1 = z1;
  out.hx = p.x + dx * (bestT - C.standOff); out.hz = p.z + dz * (bestT - C.standOff);
  out.height = top - p.y;
  out.heading = Math.atan2(dx, dz);
  out.id = best.id;
  return out;
}

/** Durée de la montée (s) pour un rebord à `height` mètres. */
export function climbDuration(height, C = CONFIG.climb) {
  return C.duration.base + C.duration.perMeter * Math.max(0, height);
}

/**
 * Démarre une escalade : état à garder dans `p.climb`.
 * Trois temps (u = t / durée) : approche du mur (0 → 0,25), montée le long du mur (0,15 → 0,7), passage par-dessus le bord
 * et placement debout sur le dessus (0,7 → 1).
 */
export function startClimb(p, ledge, C = CONFIG.climb) {
  return {
    t: 0, T: climbDuration(ledge.height, C),
    x0: p.x, y0: p.y, z0: p.z,
    hx: ledge.hx, hz: ledge.hz,
    x1: ledge.x1, y1: ledge.y1, z1: ledge.z1,
    height: ledge.height, heading: ledge.heading, u: 0,
  };
}

/**
 * Fait avancer l'escalade de `dt` secondes ; écrit la position des pieds dans `out` { x, y, z } et renvoie la progression
 * u (0..1). `c.u` est tenu à jour ; l'escalade est finie quand u vaut 1.
 */
export function stepClimb(c, dt, out) {
  c.t = Math.min(c.T, c.t + (dt > 0 ? dt : 0));
  const u = c.u = c.T > 0 ? c.t / c.T : 1;
  const toWall = smooth(seg(u, 0, 0.25));      // approche du mur
  const rise = smooth(seg(u, 0.15, 0.7));      // montée le long du mur
  const over = smooth(seg(u, 0.7, 1));         // passage par-dessus, jusqu'au point d'arrivée
  const ax = c.x0 + (c.hx - c.x0) * toWall, az = c.z0 + (c.hz - c.z0) * toWall;
  out.x = ax + (c.x1 - ax) * over;
  out.z = az + (c.z1 - az) * over;
  // Les pieds montent jusqu'à la hauteur du bord pendant la montée ; la dernière phase ne fait que glisser vers l'avant
  out.y = c.y0 + (c.y1 - c.y0) * rise;
  return u;
}

/** Vrai si l'escalade est terminée. */
export function climbDone(c) { return c.u >= 1; }

/** Hauteur du dessus le plus haut sous (x, z) qu'un joueur dont les pieds sont à `y` peut atteindre d'un pas (−Infinity : aucun). */
export function supportTop(boxes, x, z, y, stepHeight) {
  let best = -Infinity;
  if (!boxes) return best;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
    if (b.maxY <= y + stepHeight + 1e-6 && b.maxY > best) best = b.maxY;
  }
  return best;
}
