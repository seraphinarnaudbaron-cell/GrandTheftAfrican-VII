// Cinématique inverse du bras gauche (Paco) : fonctions PURES (aucune dépendance à Three.js), testables dans Node.
//
// Le bras a 3 degrés de liberté : épaule en deux rotations (z = écart latéral, puis x = avant/arrière, dans cet ordre,
// comme l'ordre d'Euler XYZ de Three.js : v' = Rx(rx)·Rz(rz)·v) et coude (rotation x). Les angles sont dans la
// convention d'anim.js : `shoulder` et `elbow` « positif = vers l'avant » (rotation.x = −angle), `adduction` =
// rotation z de l'épaule (positif = vers +X du buste).
//
// fk(q) renvoie la position de la main (bout de l'avant-bras) dans le repère du buste, RELATIVE à l'épaule.
import { CONFIG } from "./config.js";

const { upperArm: L1, foreArm: L2 } = CONFIG.body;
export const LIMITS = { shoulder: [-0.6, 2.9], adduction: [-0.9, 0.9], elbow: [0.03, 2.5] };

/** Position de la main relative à l'épaule, repère du buste, pour q = { shoulder, adduction, elbow }. */
export function fk(q) {
  const rex = -q.elbow, rz = q.adduction, rx = -q.shoulder;
  const uy = -L1 - L2 * Math.cos(rex), uz = -L2 * Math.sin(rex); // épaule → main, avant la rotation de l'épaule
  const x = -uy * Math.sin(rz), y = uy * Math.cos(rz), z = uz;   // Rz
  return { x, y: y * Math.cos(rx) - z * Math.sin(rx), z: y * Math.sin(rx) + z * Math.cos(rx) }; // Rx
}

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

// Résout un système 3x3 (élimination de Gauss) ; renvoie null si singulier.
function solve3(A, b) {
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < 3; c++) {
    let p = c;
    for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < 3; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k < 4; k++) M[r][k] -= f * M[c][k];
    }
  }
  return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]];
}

/**
 * Trouve (shoulder, adduction, elbow) qui amènent la main sur `target` (relatif à l'épaule, repère du buste).
 * `init` : angles de départ (la pose d'animation : la solution la plus proche est préférée).
 * Renvoie { shoulder, adduction, elbow, error } ; error = distance restante (m). Cible hors de portée : bras tendu vers elle.
 */
function solveFrom(target, init, iterations) {
  // cible hors de portée : on la ramène à 98 % de la longueur du bras
  const reach = L1 + L2, d = Math.hypot(target.x, target.y, target.z);
  const t = d > reach * 0.98 ? { x: target.x * (reach * 0.98) / d, y: target.y * (reach * 0.98) / d, z: target.z * (reach * 0.98) / d } : target;
  const q = { shoulder: init.shoulder, adduction: init.adduction, elbow: Math.max(LIMITS.elbow[0] + 0.05, init.elbow) };
  const keys = ["shoulder", "adduction", "elbow"], h = 1e-5;
  const resid = () => { const p = fk(q); return [p.x - t.x, p.y - t.y, p.z - t.z]; };
  for (let it = 0; it < iterations; it++) {
    const r = resid();
    if (Math.hypot(r[0], r[1], r[2]) < 1e-4) break;
    const J = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    keys.forEach((k, j) => {
      const save = q[k]; q[k] = save + h; const a = resid(); q[k] = save - h; const b = resid(); q[k] = save;
      for (let i = 0; i < 3; i++) J[i][j] = (a[i] - b[i]) / (2 * h);
    });
    // Levenberg-Marquardt : amortissement pour rester stable près des singularités (bras tendu)
    const JTJ = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], JTr = [0, 0, 0];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { for (let k = 0; k < 3; k++) JTJ[i][j] += J[k][i] * J[k][j]; JTr[i] += J[j][i] * r[j]; }
    for (let i = 0; i < 3; i++) JTJ[i][i] += 1e-3;
    const dq = solve3(JTJ, JTr.map((v) => -v));
    if (!dq) break;
    keys.forEach((k, j) => { q[k] = clamp(q[k] + Math.max(-0.5, Math.min(0.5, dq[j])), LIMITS[k]); });
  }
  const p = fk(q);
  // error : distance restante à la cible ORIGINALE (pas à la cible ramenée à portée) : > 0 si elle est inatteignable
  return { shoulder: q.shoulder, adduction: q.adduction, elbow: q.elbow, error: Math.hypot(p.x - target.x, p.y - target.y, p.z - target.z) };
}

// Autres points de départ si la solution proche de la pose d'animation échoue (minimum local : bras très tordu)
const SEEDS = [{ shoulder: 1.0, adduction: 0, elbow: 0.3 }, { shoulder: 1.8, adduction: -0.4, elbow: 1.2 }, { shoulder: 0.5, adduction: 0.4, elbow: 1.8 }, { shoulder: 2.2, adduction: 0.2, elbow: 0.8 }];

export function solveArm(target, init = { shoulder: 1.4, adduction: 0, elbow: 0.6 }, iterations = 10) {
  let best = solveFrom(target, init, iterations);
  for (let i = 0; best.error > 0.01 && i < SEEDS.length; i++) {
    const alt = solveFrom(target, SEEDS[i], iterations * 2);
    if (alt.error < best.error) best = alt;
  }
  return best;
}
