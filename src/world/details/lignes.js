// Er : clôtures et murets réels (lignes OSM de El : forme "ligne", points [[x, z]]). Hauteurs ESTIMÉES : la donnée n'en fournit pas.
// Une géométrie par type (un appel de dessin chacun), posée sur le relief par tronçons de 2 m au plus.
import * as THREE from "../../render/three.js";

export const PAS = 2;
export const STYLES = {
  cloture: { couleur: 0x6b4f35, poteau: [0.12, 1.1], lisses: [[0.45, 0.08, 0.05], [0.9, 0.08, 0.05]] },   // [hauteur, épaisseur verticale, largeur]
  muret: { couleur: 0x8d8a82, lisses: [[0.4, 0.9, 0.35]] },
};

/** Découpe une polyligne en tronçons d'au plus `pas` mètres : [[x1, z1, x2, z2], ...]. Les points invalides sont ignorés. */
export function troncons(points, pas = PAS) {
  const p = (Array.isArray(points) ? points : []).filter((q) => Number.isFinite(q?.[0]) && Number.isFinite(q?.[1]));
  const sortie = [];
  for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], [bx, bz] = p[i];
    const long = Math.hypot(bx - ax, bz - az), n = Math.ceil(long / pas);
    for (let k = 0; k < n; k++) {
      sortie.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n, ax + (bx - ax) * (k + 1) / n, az + (bz - az) * (k + 1) / n]);
    }
  }
  return sortie;
}

/**
 * @param {Array} objets { type, points } ; les autres types sont ignorés
 * @param {(x:number,z:number)=>number} hauteur
 * @param {(x:number,z:number)=>boolean} [surRoute] un tronçon qui touche une route n'est pas dessiné (ouverture dans le mur)
 * @returns {THREE.Group} un maillage par type présent ; userData.coupes = tronçons écartés
 */
export function construireLignes(objets, hauteur, surRoute = () => false) {
  const group = new THREE.Group(); group.name = "er-lignes";
  group.userData.coupes = 0;
  for (const [type, style] of Object.entries(STYLES)) {
    const pos = [];
    const boite = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), base = boite.attributes.position;
    const m = new THREE.Matrix4(), v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    const q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
    const ajouter = () => { for (let i = 0; i < base.count; i++) { v.fromBufferAttribute(base, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); } };
    const poteau = (x, z) => {
      const [l, h] = style.poteau;
      m.compose(c.set(x, hauteur(x, z) + h / 2, z), q.identity(), s.set(l, h, l)); ajouter();
    };
    for (const o of objets) {
      if (o?.type !== type) continue;
      const tous = troncons(o.points);
      const liste = tous.filter(([x1, z1, x2, z2]) => !surRoute(x1, z1) && !surRoute((x1 + x2) / 2, (z1 + z2) / 2) && !surRoute(x2, z2));
      group.userData.coupes += tous.length - liste.length;
      for (const [x1, z1, x2, z2] of liste) {
        a.set(x1, hauteur(x1, z1), z1); b.set(x2, hauteur(x2, z2), z2);
        const long = a.distanceTo(b);
        q.setFromUnitVectors(X, c.subVectors(b, a).normalize());   // suit la pente
        for (const [y, h, l] of style.lisses) {
          m.compose(c.addVectors(a, b).multiplyScalar(0.5).setY((a.y + b.y) / 2 + y), q, s.set(long, h, l)); ajouter();
        }
        if (style.poteau) poteau(x1, z1);
      }
      // poteau de fin de chaque suite continue (avant une ouverture et en bout de tracé)
      if (style.poteau) liste.forEach((d, i) => { const n = liste[i + 1]; if (!n || n[0] !== d[2] || n[1] !== d[3]) poteau(d[2], d[3]); });
    }
    boite.dispose();
    if (!pos.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals(); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: style.couleur }));
    mesh.name = `er-${type}`;
    group.add(mesh);
  }
  return group;
}
