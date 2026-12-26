// Église Saint-Bonnet de Villard-de-Lans (Gi). ÉVOCATION procédurale, pas un relevé.
// Sourcé : clocher début XVIe, pierre blanche, gargouilles aux angles (chien, sanglier, ours, tête d'homme coiffée) —
//   villard-de-lans.fr/fr/mon-village/historique/. Choix plausibles : baies, portail, rosace, croix, ordre des gargouilles.
// Emplacement du clocher : `placeClocher` de `vercors-centre` (Bo), réutilisé. Son module n'étant pas inscrit dans `src/modules.js`,
// la tour et la flèche sont dessinées ici (demande à Bo dans claude/gi.md : ne pas en poser une deuxième).
// Un seul maillage (un appel de dessin). Aucune collision. Ne fait rien hors ?carte=vercors.
import * as THREE from '../../../render/three.js';
import { ajouterBatiment } from '../../buildings/vercors/roofs.js';
import { FACADE_NO_PATTERN } from '../../buildings/vercors-facade.js';
import { placeClocher, COTE_CLOCHER } from '../../../world/zones/vercors-centre/index.js';

export const NEF = 491, ANNEXE = 503;
const PIERRE = 0xd8d2c2, OMBRE = 0x23262b, BOIS = 0x5a3a24, VERRE = 0x3b4f7a, ARDOISE = 0x4a4e57;
const HAUSSE = 15;   // m au-dessus de l'égout (BD TOPO `h`) : choix plausible, pour dépasser le faîtage
let game = null, mesh = null;

/** Face ouest d'une emprise : arête de plus de 3 m dont le milieu est le plus à l'ouest, parmi celles tournées vers l'ouest. */
export function faceOuest(pts) {
  let aire = 0;
  pts.forEach(([x, z], i) => { const [a, b] = pts[(i + 1) % pts.length]; aire += x * b - a * z; });
  const faces = [];
  pts.forEach(([x, z], i) => {
    const [a, b] = pts[(i + 1) % pts.length], l = Math.hypot(a - x, b - z), s = Math.sign(aire);
    const nx = s * (b - z) / l, nz = -s * (a - x) / l;
    if (l > 3 && nx < -0.7) faces.push({ x: (x + a) / 2, z: (z + b) / 2, nx, nz, l, angle: Math.atan2(nx, nz) });
  });
  return faces.sort((p, q) => p.x - q.x)[0] || null;
}

/** Liste de boîtes et de disques dans un repère local, fusionnés en une géométrie colorée. */
function assembleur() {
  const pos = [], nor = [], col = [];
  const add = (g, c, m) => {
    const n = g.toNonIndexed(); n.applyMatrix4(m); const k = new THREE.Color(c);
    pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array);
    for (let i = 0; i < n.attributes.position.count; i++) col.push(k.r, k.g, k.b);
    n.dispose(); g.dispose();
  };
  /** Repère posé en (x,y,z), tourné de `angle` : +z local = vers l'extérieur du mur. */
  const repere = (x, y, z, angle) => {
    const base = new THREE.Matrix4().makeRotationY(angle).setPosition(x, y, z);
    const at = (px, py, pz) => base.clone().multiply(new THREE.Matrix4().makeTranslation(px, py, pz));
    return {
      boite: (w, h, d, c, px, py, pz) => add(new THREE.BoxGeometry(w, h, d), c, at(px, py, pz)),
      fleche: (r, h, c, px, py, pz) => add(new THREE.ConeGeometry(r, h, 4).rotateY(Math.PI / 4), c, at(px, py, pz)),
      disque: (r, c, px, py, pz, n = 12) => add(new THREE.CylinderGeometry(r, r, 0.12, n).rotateX(Math.PI / 2), c, at(px, py, pz)),
    };
  };
  const geometrie = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };
  /** Recouvre les murs (pignons compris) d'un bâtiment de pierre unie, à 4 cm devant ceux de `vercors-batiments`. */
  const parement = (t, b) => {
    const T = { pos: [], col: [], uv: [], pat: [] }, k = new THREE.Color(PIERRE);
    ajouterBatiment(T, t, b);
    for (let i = 0; i < T.pat.length; i += 3) {
      if (T.pat[i] === FACADE_NO_PATTERN) continue;   // toit, débord, cheminée
      const [A, B, C] = [0, 1, 2].map((j) => new THREE.Vector3().fromArray(T.pos, (i + j) * 3));
      const n = new THREE.Triangle(A, B, C).getNormal(new THREE.Vector3());
      for (const v of [A, B, C]) { pos.push(v.x + n.x * 0.04, v.y, v.z + n.z * 0.04); nor.push(n.x, n.y, n.z); col.push(k.r, k.g, k.b); }
    }
  };
  return { repere, geometrie, parement };
}

const E = 1.6;   // échelle des gargouilles, grossies pour rester lisibles depuis la place
// Gargouilles : +z local sort de l'angle. Chacune est [largeur, hauteur, profondeur, x, y, z].
const GARGOUILLES = [
  [[0.35, 0.35, 0.9, 0, 0, 0.45], [0.42, 0.42, 0.4, 0, 0.08, 1.0], [0.2, 0.18, 0.3, 0, 0, 1.3], [0.1, 0.35, 0.12, -0.24, 0.05, 0.95], [0.1, 0.35, 0.12, 0.24, 0.05, 0.95]],   // chien : oreilles tombantes
  [[0.55, 0.45, 0.8, 0, 0, 0.4], [0.45, 0.4, 0.45, 0, -0.05, 1.0], [0.24, 0.22, 0.3, 0, -0.12, 1.35], [0.07, 0.25, 0.07, -0.17, 0, 1.4], [0.07, 0.25, 0.07, 0.17, 0, 1.4], [0.1, 0.18, 0.6, 0, 0.3, 0.45]],   // sanglier : défenses, échine
  [[0.6, 0.55, 0.7, 0, 0, 0.35], [0.55, 0.52, 0.45, 0, 0.1, 0.9], [0.28, 0.22, 0.22, 0, 0, 1.2], [0.16, 0.16, 0.1, -0.22, 0.43, 0.9], [0.16, 0.16, 0.1, 0.22, 0.43, 0.9]],   // ours : oreilles rondes
  [[0.3, 0.3, 0.6, 0, -0.1, 0.3], [0.4, 0.48, 0.4, 0, 0.05, 0.75], [0.1, 0.14, 0.12, 0, 0, 1.0], [0.56, 0.14, 0.52, 0, 0.36, 0.75], [0.32, 0.18, 0.32, 0, 0.5, 0.75]],   // tête d'homme et coiffe
];

/** Hautes fenêtres cintrées, réparties sur les murs de plus de 5 m de la nef, sauf la face de la rosace. Choix plausible. */
function fenetres(a, t, nef) {
  const sol = Math.max(...nef.pts.map(([x, z]) => t.getHeightAt(x, z))), ouest = faceOuest(nef.pts);
  let aire = 0;
  nef.pts.forEach(([x, z], i) => { const [u, v] = nef.pts[(i + 1) % nef.pts.length]; aire += x * v - u * z; });
  const s = Math.sign(aire);
  nef.pts.forEach(([x, z], i) => {
    const [u, v] = nef.pts[(i + 1) % nef.pts.length], l = Math.hypot(u - x, v - z);
    if (l <= 5 || (ouest && Math.hypot((x + u) / 2 - ouest.x, (z + v) / 2 - ouest.z) < 0.1)) return;
    const angle = Math.atan2(s * (v - z), -s * (u - x)), nb = Math.floor(l / 5);
    for (let j = 0; j < nb; j++) {
      const k = (j + 0.5) / nb, f = a.repere(x + (u - x) * k, sol, z + (v - z) * k, angle);
      f.boite(1.4, 4.6, 0.08, PIERRE, 0, 5.3, 0.08); f.disque(0.7, PIERRE, 0, 7.6, 0.06);
      f.boite(1.0, 4.4, 0.08, VERRE, 0, 5.4, 0.11); f.disque(0.5, VERRE, 0, 7.6, 0.09);
    }
  });
}

export function modeleEglise(t, batiments) {
  const a = assembleur();
  const clocher = placeClocher(batiments);
  if (clocher) {
    const { x, z, angle, h } = clocher, d = COTE_CLOCHER / 2, y0 = t.getHeightAt(x, z), haut = y0 + h + HAUSSE;
    const tour = a.repere(x, y0, z, angle);
    tour.boite(COTE_CLOCHER, h + HAUSSE, COTE_CLOCHER, PIERRE, 0, (h + HAUSSE) / 2, 0);
    tour.fleche(COTE_CLOCHER * 0.72, 9, ARDOISE, 0, h + HAUSSE + 4.5, 0);
    for (let i = 0; i < 4; i++) {
      // Gargouille sur la diagonale, à partir de l'arête d'angle
      const diag = angle + Math.PI / 4 + i * Math.PI / 2, r = d * Math.SQRT2 - 0.1;
      const g = a.repere(x + Math.sin(diag) * r, haut - 0.9, z + Math.cos(diag) * r, diag);
      for (const [w, ht, p, px, py, pz] of GARGOUILLES[i]) g.boite(w * E, ht * E, p * E, PIERRE, px * E, py * E, pz * E);
      // Baies jumelées sur chaque face, sous la corniche (les abat-sons de Bo restent visibles au centre)
      const face = angle + i * Math.PI / 2;
      const f = a.repere(x + Math.sin(face) * d, haut - 2, z + Math.cos(face) * d, face);
      f.boite(1.2, 2.2, 0.1, OMBRE, 0, -0.1, 0.06); f.disque(0.6, OMBRE, 0, 1.0, 0.05);
      for (const s of [-1, 1]) { f.boite(0.55, 1.9, 0.1, OMBRE, s * 1.45, 0, 0.06); f.disque(0.275, OMBRE, s * 1.45, 0.95, 0.05); }
      f.boite(COTE_CLOCHER + 0.3, 0.28, 0.3, PIERRE, 0, 1.75, 0.05);   // corniche
    }
    const c = a.repere(x, haut + 9, z, angle);
    c.boite(0.12, 1.4, 0.12, OMBRE, 0, 0.6, 0); c.boite(0.75, 0.12, 0.12, OMBRE, 0, 0.9, 0);
  }
  // Portail sur la face ouest de l'annexe, rosace au-dessus sur le mur ouest de la nef
  const annexe = batiments[ANNEXE], nef = batiments[NEF];
  for (const b of [nef, annexe]) if (b) a.parement(t, b);
  if (nef) fenetres(a, t, nef);
  const p = annexe && faceOuest(annexe.pts);
  if (p) {
    const f = a.repere(p.x, t.getHeightAt(p.x, p.z), p.z, p.angle);
    f.disque(1.65, PIERRE, 0, 2.6, 0.08); f.boite(3.3, 2.6, 0.16, PIERRE, 0, 1.3, 0.08);   // encadrement cintré
    f.disque(1.25, BOIS, 0, 2.6, 0.13); f.boite(2.5, 2.6, 0.16, BOIS, 0, 1.3, 0.13);
    f.boite(0.08, 2.6, 0.04, OMBRE, 0, 1.3, 0.23);
  }
  const n = nef && faceOuest(nef.pts);
  if (n) {
    const sol = Math.max(...nef.pts.map(([x, z]) => t.getHeightAt(x, z)));
    const f = a.repere(n.x, sol + 9, n.z, n.angle);
    f.disque(1.45, PIERRE, 0, 0, 0.06); f.disque(1.15, VERRE, 0, 0, 0.1);
    f.boite(2.3, 0.1, 0.05, PIERRE, 0, 0, 0.18); f.boite(0.1, 2.3, 0.05, PIERRE, 0, 0, 0.18);
  }
  return a.geometrie();
}

export function init(g) {
  if (!g.terrain?.real) return;
  game = g;
  mesh = new THREE.Mesh(modeleEglise(g.terrain, g.terrain.real.batiments), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 }));
  mesh.name = 'vercors-eglise';
  g.render?.addToScene?.(mesh, { castShadow: false, receiveShadow: true });
}

export function dispose() {
  if (mesh) { game?.render?.removeFromScene?.(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
  game = null; mesh = null;
}
export default { init, dispose };
