// Sentiers, chemins et escaliers du Vercors (Camille) : rubans lissés, posés sur le relief, à BORDS ADOUCIS, en UN SEUL maillage (1 appel de dessin).
// Remplace le rendu de `vercors-mesh.js` (Elsa : ruban plat d'une teinte, bords durs, tracé anguleux) pour les natures Sentier, Chemin, Escalier.
//
// Technique : une coupe de 4 sommets par échantillon [bord ext. gauche, bord int. gauche, bord int. droit, bord ext. droit]. Les sommets
// extérieurs prennent la COULEUR DU SOL à cet endroit (`terrain.groundColorAt`), les intérieurs la teinte de la terre battue : le dégradé de
// couleurs de sommets fond le sentier dans l'herbe ou la litière de forêt SANS transparence (matériau opaque, aucun triangle de plus par bord).
// Le tracé BD TOPO (polyligne brute) est lissé (Chaikin) puis rééchantillonné tous les `PAS` m.
import * as THREE from "../../../render/three.js";
import { h01 } from "./foret.js";

/** Largeur de la terre battue (m, demi-largeur `hw`), largeur du fondu (`fade`) et teinte, par nature BD TOPO. Choix locaux (pas des données IGN). */
export const STYLE_SENTIER = {
  Sentier: { hw: 0.55, fade: 0.55, c: 0x8f7d5c, lift: 0.05 },
  Chemin: { hw: 1.4, fade: 0.7, c: 0x86765a, lift: 0.05 },
  Escalier: { hw: 0.8, fade: 0.25, c: 0x8d8c86, lift: 0.07 },
};
export const NATURES = Object.keys(STYLE_SENTIER);
const PAS = 4; // m : 2,5 m donnait 77 784 triangles toujours dessinés (mesuré, un seul maillage non coupé par le champ de la caméra)
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Lissage de Chaikin (coins coupés au quart/trois quarts), extrémités conservées. */
export function chaikin(pts, tours = 2) {
  let p = pts;
  for (let t = 0; t < tours && p.length > 2; t++) {
    const q = [p[0]];
    for (let i = 0; i + 1 < p.length; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1]; q.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]); }
    q.push(p[p.length - 1]); p = q;
  }
  return p;
}

/** Rééchantillonne à pas constant (≤ pas) en suivant la polyligne. */
export function reechantillonner(pts, pas = PAS) {
  const out = [pts[0]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], k = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / pas));
    for (let u = 1; u <= k; u++) out.push([ax + ((bx - ax) * u) / k, az + ((bz - az) * u) / k]);
  }
  return out;
}

/** Liste des tracés concernés (natures Sentier, Chemin, Escalier ; les ponts sont ignorés comme dans `vercors-mesh.js`). */
export const sentiersDe = (routes) => (routes ?? []).filter((r) => STYLE_SENTIER[r.nature] && !r.pont && r.pts.length >= 2);

/** @param {object} t terrain (getHeightAt, getNormalAt, groundColorAt?)  @param {Array} routes  @param {THREE.Material} material  @returns {{ mesh: THREE.Mesh|null, stats: object }} */
export function buildSentiers(t, routes, material) {
  const pos = [], nor = [], col = [], idx = [], tmp = new THREE.Color(), terre = new THREE.Color(), st = { tracés: 0, echantillons: 0, longueur_m: 0, triangles: 0 };
  for (const r of sentiersDe(routes)) {
    const S = STYLE_SENTIER[r.nature], P = reechantillonner(chaikin(r.pts), PAS);
    if (P.length < 2) continue;
    const base = pos.length / 3; terre.setHex(S.c);
    let L = 0;
    P.forEach(([x, z], i) => {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, px = -(b[1] - a[1]) / l, pz = (b[0] - a[0]) / l;
      if (i) L += Math.hypot(x - P[i - 1][0], z - P[i - 1][1]);
      // la terre est un peu plus claire par endroits (piétinement) et plus sombre à l'ombre : variation douce le long du tracé
      const v = 0.88 + 0.24 * (0.5 * h01(Math.round(x / 6), Math.round(z / 6), 7) + 0.5 * h01(Math.round(x / 15), Math.round(z / 15), 8)), wide = 1 + 0.18 * (h01(Math.round(x / 9), Math.round(z / 9), 9) - 0.5);
      for (const [d, inner] of [[-(S.hw + S.fade) * wide, false], [-S.hw * wide, true], [S.hw * wide, true], [(S.hw + S.fade) * wide, false]]) {
        const vx = x + px * d, vz = z + pz * d, h = t.getHeightAt(vx, vz), nm = t.getNormalAt(vx, vz);
        pos.push(vx, h + (inner ? S.lift : S.lift * 0.4), vz); nor.push(nm.x, nm.y, nm.z);
        if (inner || !t.groundColorAt) col.push(terre.r * v, terre.g * v, terre.b * v);
        else { t.groundColorAt(vx, vz, h, nm, tmp); col.push(tmp.r, tmp.g, tmp.b); }
      }
    });
    for (let i = 0; i + 1 < P.length; i++) for (let s = 0; s < 3; s++) { const a = base + i * 4 + s, b = a + 1, c = a + 4, d = a + 5; idx.push(a, b, c, b, d, c); }
    st.tracés++; st.echantillons += P.length; st.longueur_m += L;
  }
  if (!pos.length) return { mesh: null, stats: st };
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, material); mesh.name = "vercors-sentiers-rubans"; mesh.frustumCulled = false;
  st.triangles = idx.length / 3; st.longueur_m = Math.round(st.longueur_m);
  return { mesh, stats: st };
}

/**
 * Retire du maillage de routes d'Elsa (`terrain.mesh.roads`, `vercors-mesh.js`) les triangles des sentiers, chemins et escaliers (reconnus à la teinte
 * de leurs sommets : ROUTE_STYLE), pour ne pas les dessiner deux fois. Réversible : `rendre()` remet l'index d'origine. N'écrit rien dans les fichiers
 * d'Elsa ; même principe que le masquage des bâtiments par vercors-batiments (Gaspard).
 */
export function creerFiltreRoutes(ROUTE_STYLE) {
  const teintes = NATURES.map((nat) => ROUTE_STYLE[nat]?.c).filter(Boolean);
  const mine = (r, g, b) => teintes.some((c) => Math.abs(c.r - r) < 1e-4 && Math.abs(c.g - g) < 1e-4 && Math.abs(c.b - b) < 1e-4);
  const faits = new Map();
  return {
    /** Filtre un maillage une seule fois ; renvoie le nombre de triangles retirés (0 si déjà fait). */
    filtrer(mesh) {
      if (!mesh?.isMesh || faits.has(mesh) || !mesh.geometry?.index || !mesh.geometry.attributes.color) return 0;
      const g = mesh.geometry, I = g.index.array, C = g.attributes.color, keep = [];
      for (let i = 0; i < I.length; i += 3) { const v = I[i]; if (!mine(C.getX(v), C.getY(v), C.getZ(v))) keep.push(I[i], I[i + 1], I[i + 2]); }
      const retires = (I.length - keep.length) / 3;
      faits.set(mesh, g.index);
      g.setIndex(new THREE.BufferAttribute(new (I.constructor)(keep), 1)); // attribut, pas tableau typé brut : BufferGeometry.setIndex ne convertit que les Array
      return retires;
    },
    rendre() { for (const [mesh, index] of faits) mesh.geometry.setIndex(index); faits.clear(); },
    get nb() { return faits.size; },
  };
}
