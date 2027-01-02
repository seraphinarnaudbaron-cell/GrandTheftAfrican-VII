// Points de vue de lu : captures 150436. Seul lu écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Chem. de la Bessia : clôture en panneaux soudés, portail, bordure, borne, coffret, herbes hautes et buissons.
const H = '150436';
const C = 30.5; // cap de la capture ; les relevés sont donnés en écart au centre de la photo [degrés, mètres]
const CLOTURE = [[-44, 11.2], [-32, 8.4], [-16.5, 7], [0, 6.4], [15, 6.3], [26, 8.7], [34, 12.3], [41, 18.4]];
const PORTAIL = [[-53, 10.8], [-44, 11.2]];

export default {
  captures: [H],
  construire(P) {
    P.objet(H, 0, 0, (A, S, { mat }) => {
      const { THREE } = P, o = P.pos(H, 0, 0);
      const local = ([e, d]) => { const p = P.pos(H, C + e, d); return new THREE.Vector3(p[0] - o[0], p[1] - o[1], p[2] - o[2]); };
      const metal = mat(0x8d9499), pierre = mat(0x9a968c);
      // barre droite entre deux points (suit la pente du terrain)
      const barre = (a, b, h, p, m) => {
        const d = b.clone().sub(a), n = d.length(), c = a.clone().add(b).multiplyScalar(0.5);
        const g = new THREE.BoxGeometry(n, h, p);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize()));
        A.add(g, m, c.x, c.y, c.z);
      };
      const haut = (v, y) => v.clone().setY(v.y + y);
      const travee = (a, b, h) => {
        const n = Math.max(1, Math.round(a.distanceTo(b) / 0.2));
        for (let i = 0; i <= n; i += 1) {
          const v = a.clone().lerp(b, i / n);
          A.box(0.015, h - 0.15, 0.015, v.x, v.y + (h - 0.15) / 2 + 0.15, v.z, metal);
        }
        for (const y of [0.2, 0.75, 1.35, h]) barre(haut(a, y), haut(b, y), 0.025, 0.025, metal);
      };
      const poteau = (v, h, l = 0.07) => A.box(l, h, l, v.x, v.y + h / 2, v.z, metal);
      const pts = CLOTURE.map(local);
      pts.slice(1).forEach((b, i) => {
        const a = pts[i], n = Math.max(1, Math.round(a.distanceTo(b) / 1.8));
        for (let k = 0; k < n; k += 1) {
          const u = a.clone().lerp(b, k / n), v = a.clone().lerp(b, (k + 1) / n);
          travee(u, v, 1.9); poteau(u, 2);
        }
      });
      poteau(pts.at(-1), 2);
      // portail : deux gros montants, cadre et barreaux
      const [g0, g1] = PORTAIL.map(local);
      travee(g0, g1, 1.85); poteau(g0, 2.1, 0.14); poteau(g1, 2.1, 0.14);
      barre(haut(g0, 0.25), haut(g1, 1.75), 0.05, 0.04, metal);
      // bordure de pierre devant la clôture
      const bord = CLOTURE.map(([e, d]) => local([e, d - 0.3]));
      bord.slice(1).forEach((b, i) => barre(haut(bord[i], 0.06), haut(b, 0.06), 0.14, 0.18, pierre));
      // borne grise au premier plan et coffret beige au pied de la clôture
      const borne = local([-17, 4.4]); A.box(0.14, 1.1, 0.14, borne.x, borne.y + 0.55, borne.z, metal);
      const coffret = local([-15, 7.4]); A.box(0.35, 0.8, 0.22, coffret.x, coffret.y + 0.4, coffret.z, mat(0xcdbf9f));
      // herbes hautes le long de la clôture, puis buissons
      const verts = [mat(0x5f7a35), mat(0x78904a)];
      pts.slice(1).forEach((b, i) => {
        const a = pts[i], n = Math.round(a.distanceTo(b) / 0.35);
        for (let k = 0; k < n; k += 1) {
          const v = a.clone().lerp(b, (k + 0.5) / n), h = 0.35 + ((k * 7 + i * 3) % 5) * 0.11;
          const recul = v.clone().setY(0).normalize().multiplyScalar(0.3 + ((k * 3) % 4) * 0.25);
          A.add(new THREE.ConeGeometry(0.22, h, 5), verts[(k + i) % 2], v.x + recul.x, v.y + h / 2, v.z + recul.z);
        }
      });
      for (const [e, d, r] of [[-41, 14, 1], [31, 14, 1.3], [37, 17, 1.6], [45, 19, 1.4], [23, 13, 0.8]]) {
        const v = local([e, d]);
        for (const [dx, dy, k] of [[0, 0.8, 1], [0.7, 0.55, 0.7], [-0.6, 0.6, 0.75]]) {
          A.add(new THREE.IcosahedronGeometry(r * k, 0), verts[k === 1 ? 0 : 1], v.x + dx * r, v.y + dy * r, v.z);
        }
      }
    });
  },
};
