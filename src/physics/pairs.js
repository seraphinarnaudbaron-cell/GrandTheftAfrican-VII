// Collisions véhicule contre véhicule (Nils, Issue #22 étape 4).
//
// Même principe que vehicles.js (décor), pour chaque PAIRE de véhicules :
//   a) pose actuelle qui se chevauche : on écarte les deux, au prorata inverse des masses ;
//   b) poses PRÉDITES (vitesse et lacet actuels) qui se chevauchent : impulsion le long de la normale de
//      contact, avec les masses `params.mass` ; chacun garde sa vitesse tangentielle.
// `applyImpact(id, { speed, zone })` est appelé pour LES DEUX véhicules. `speed` = part de la vitesse
// d'approche que CE véhicule absorbe : approche × (masse de l'autre / somme des masses). Un mur (masse
// infinie) donne donc la vitesse d'approche entière, comme dans vehicles.js ; la voiture légère encaisse
// plus que la lourde. Dante calcule les dégâts et émet `vehicle:crash`. Aucun événement inventé ici.
//
// Plusieurs véhicules à la fois (amas, anneau de voitures qui convergent) : une impulsion par paire en un
// seul balayage laisse de la vitesse d'approche (la dernière paire défait une partie de la première) et un
// véhicule pénètre d'un pas entier. Après le premier passage (dépénétration + impulsion avec rebond,
// `applyImpact` une seule fois par paire), jusqu'à `TUNING.pairPasses - 1` passes reprennent TOUTES les
// paires : dépénétration, et impulsion SANS rebond pour la vitesse d'approche restante. On s'arrête dès
// qu'une passe ne change plus rien. C'est un solveur d'impulsions séquentiel classique.
//
// Un véhicule détruit est immobile pour Dante (stepModel n'est plus appelé) : il est traité comme un
// obstacle de masse infinie. Un véhicule endormi (`v.asleep`) est un corps normal : il est réveillé par
// setState s'il est touché. Tangage et roulis ignorés.

import { obbVsObb } from "./sat.js";
import { TUNING, zoneOf } from "./vehicles.js";
import { bodyOf } from "./body.js";

const DEFAULT_MASS = 1000;   // seulement si params.mass est absent

// Tampons de travail réutilisés (resolvePair n'est pas réentrant) : aucune allocation hors contact.
const hitTmp = { nx: 0, nz: 0, depth: 0 };      // résultat de chaque test SAT
const contactBuf = { nx: 0, nz: 0, depth: 0 };  // dernier contact de la pose actuelle
const predBuf = { nx: 0, nz: 0, depth: 0 };     // contact de la pose prédite

function resolvePair(vm, A, B, dt, tuning, full) {
  const a = A.state, b = B.state;
  // les deux à l'arrêt et endormis : rien ne peut se passer
  if (A.asleep && B.asleep) return false;
  const sa = bodyOf(A), sb = bodyOf(B);   // enregistrements de forme unique (jamais `params` : voir body.js)
  // Rejet bon marché d'abord (la grande majorité des paires est loin) : distance en X puis en Z contre la portée maximale.
  const speedSum = Math.abs(a.vx) + Math.abs(a.vz) + Math.abs(b.vx) + Math.abs(b.vz);   // majorant de |va| + |vb|
  const reach = 0.5 * (Math.abs(sa.w) + Math.abs(sa.l) + Math.abs(sb.w) + Math.abs(sb.l)) + speedSum * dt + 0.5;   // majorant des demi-diagonales
  if (Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach) return false;
  // Un véhicule détruit n'est plus avancé par Dante (stepModel n'est plus appelé) : sa vitesse stockée est
  // périmée et vaut zéro pour les collisions, sinon elle masquerait l'approche réelle de l'autre véhicule.
  const avx = a.destroyed ? 0 : a.vx, avz = a.destroyed ? 0 : a.vz, ayaw = a.destroyed ? 0 : a.yawRate;
  const bvx = b.destroyed ? 0 : b.vx, bvz = b.destroyed ? 0 : b.vz, byaw = b.destroyed ? 0 : b.yawRate;
  const ahw = sa.w / 2, ahl = sa.l / 2, bhw = sb.w / 2, bhl = sb.l / 2;
  // recouvrement vertical (roues posées sur le sol : presque toujours vrai ; rampes/ponts à venir)
  if (!(a.y + tuning.stepHeight < b.y + sb.h && a.y + sa.h > b.y + tuning.stepHeight)) return false;

  const mA = sa.mass, mB = sb.mass;
  const iA = a.destroyed ? 0 : 1 / mA, iB = b.destroyed ? 0 : 1 / mB;
  if (iA + iB === 0) return false;

  // a) pose actuelle : écarter
  let ax = a.x, az = a.z, bx = b.x, bz = b.z, pushed = false, contact = null;
  for (let it = 0; it < 3; it++) {
    const hit = obbVsObb(ax, az, a.heading, ahw, ahl, bx, bz, b.heading, bhw, bhl, hitTmp);
    if (!hit) break;
    const d = hit.depth + tuning.pushEps, wA = iA / (iA + iB), wB = iB / (iA + iB);
    ax += hit.nx * d * wA; az += hit.nz * d * wA;
    bx -= hit.nx * d * wB; bz -= hit.nz * d * wB;
    pushed = true;
    contact = contactBuf; contactBuf.nx = hit.nx; contactBuf.nz = hit.nz; contactBuf.depth = hit.depth;
  }
  // b) poses prédites
  const predicted = obbVsObb(
    ax + avx * dt, az + avz * dt, a.heading + ayaw * dt, ahw, ahl,
    bx + bvx * dt, bz + bvz * dt, b.heading + byaw * dt, bhw, bhl, predBuf, avx - bvx, avz - bvz);
  const c = predicted || contact;
  if (!c) return false;                                   // aucun contact : rien à corriger, aucune allocation
  let patchA = null, patchB = null, approach = 0;
  const vrel = (avx - bvx) * c.nx + (avz - bvz) * c.nz;   // < 0 : A et B se rapprochent
  if (vrel < 0) {
    approach = -vrel;
    const e = full ? tuning.pairRestitution : 0;                 // passes suivantes : inélastique, on ne fait que retirer l'approche restante
    const j = ((1 + e) * approach) / (iA + iB);
    patchA = { vx: avx + j * iA * c.nx, vz: avz + j * iA * c.nz };
    patchB = { vx: bvx - j * iB * c.nx, vz: bvz - j * iB * c.nz };
    if (full) { patchA.yawRate = ayaw * tuning.yawDamping; patchB.yawRate = byaw * tuning.yawDamping; }
  }
  if (pushed) {
    if (!patchA) { patchA = {}; patchB = {}; }
    patchA.x = ax; patchA.z = az; patchB.x = bx; patchB.z = bz;
  }

  if (full && approach > tuning.impactMin) {
    const sA = approach * shareOf(iA, iB), sB = approach * shareOf(iB, iA);
    if (!a.destroyed) vm.applyImpact(A.id, { speed: sA, zone: zoneOf(a.heading, c.nx, c.nz) });
    if (!b.destroyed) vm.applyImpact(B.id, { speed: sB, zone: zoneOf(b.heading, -c.nx, -c.nz) });
  }
  const changed = pushed || approach > 1e-6;
  if (patchA) {
    if (!a.destroyed) vm.setState(A.id, patchA);
    if (!b.destroyed) vm.setState(B.id, patchB);
  }
  return changed;
}

// part de la vitesse d'approche absorbée : masse de l'AUTRE / somme (en masses inverses : x / (x + y))
function shareOf(x, y) { return x + y === 0 ? 0 : x / (x + y); }

/** `vehicles` : liste déjà obtenue par l'appelant (physics.fixedUpdate) ; sinon game.vehicles.list(). */
export function stepVehiclePairs(game, dt, tuning = TUNING, vehicles) {
  const vm = game.vehicles;
  if (!vm || typeof vm.list !== "function") return;
  const list = vehicles ?? vm.list();
  const n = list.length;
  if (n < 2) return;
  let anyChanged = false;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    if (resolvePair(vm, list[i], list[j], dt, tuning, true)) anyChanged = true;
  }
  // relaxation : tant qu'une passe a encore changé quelque chose, on reprend toutes les paires
  for (let pass = 1; pass < tuning.pairPasses && anyChanged; pass++) {
    anyChanged = false;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (resolvePair(vm, list[i], list[j], dt, tuning, false)) anyChanged = true;
    }
  }
}
