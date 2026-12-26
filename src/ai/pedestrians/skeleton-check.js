// Squelette aligné avec son maillage ? (#344) Un squelette tourné ne se voit pas au repos mais déforme tout dès qu'un os bouge.
// Même mesure que src/art/characters/tools/verifie-squelette.mjs, sur l'objet Three.js construit (sans import de three) :
// écart entre une articulation (inverse de sa matrice de liaison) et le barycentre des sommets qu'elle pilote, rapporté à la taille.
// Détection à l'exécution plutôt que liste figée : un fichier régénéré revient dans le tirage sans toucher à ce module.
export const THRESHOLD = 0.2; // observé : 7 à 16 % pour les fichiers sains, 61 à 70 % pour les décalés
const BONES = new Set(["head", "lowerarm01l", "wristl", "lowerleg01l", "footl"]); // GLTFLoader retire les points des noms d'os

function jointPosition(m) { // -A⁻¹ t d'une matrice affine colonne-majeure [A | t]
  const [a, d, g, , b, e, h, , c, f, i, , x, y, z] = m;
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (!det) return null;
  return [
    -((e * i - f * h) * x + (c * h - b * i) * y + (b * f - c * e) * z) / det,
    -((f * g - d * i) * x + (a * i - c * g) * y + (c * d - a * f) * z) / det,
    -((d * h - e * g) * x + (b * g - a * h) * y + (a * e - b * d) * z) / det,
  ];
}

/** Pire écart (fraction de la taille du maillage), ou null si l'objet n'a pas de peau ou pas ces os. */
export function skeletonOffset(object) {
  const sum = new Map(), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  object.traverse((o) => {
    if (!o.isSkinnedMesh || !o.skeleton || !o.geometry) return;
    const { position: pos, skinIndex: ji, skinWeight: wt } = o.geometry.attributes;
    if (!pos || !ji || !wt) return;
    const { bones, boneInverses } = o.skeleton;
    const wanted = bones.map((bone, j) => {
      const name = String(bone.name).replace(/\./g, "").toLowerCase();
      if (!BONES.has(name)) return null;
      let s = sum.get(name);
      if (!s) { const q = jointPosition(boneInverses[j].elements); if (!q) return null; sum.set(name, s = { q, t: [0, 0, 0], w: 0 }); }
      return s;
    });
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v);
      if (x < lo[0]) lo[0] = x; if (x > hi[0]) hi[0] = x; if (y < lo[1]) lo[1] = y; if (y > hi[1]) hi[1] = y; if (z < lo[2]) lo[2] = z; if (z > hi[2]) hi[2] = z;
      for (let k = 0; k < 4; k++) {
        const w = k === 0 ? wt.getX(v) : k === 1 ? wt.getY(v) : k === 2 ? wt.getZ(v) : wt.getW(v);
        if (!(w > 0)) continue;
        const s = wanted[k === 0 ? ji.getX(v) : k === 1 ? ji.getY(v) : k === 2 ? ji.getZ(v) : ji.getW(v)];
        if (s) { s.t[0] += x * w; s.t[1] += y * w; s.t[2] += z * w; s.w += w; }
      }
    }
  });
  const height = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  if (!(height > 0)) return null;
  let worst = null;
  for (const { q, t, w } of sum.values()) {
    if (!w) continue;
    const d = Math.hypot(q[0] - t[0] / w, q[1] - t[1] / w, q[2] - t[2] / w) / height;
    if (worst === null || d > worst) worst = d;
  }
  return worst;
}
