// Points de vue de ge : captures 145830, 145907. Seul ge écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Av. de Prenatier : palissade bois à redans et sa végétation à droite, dos de panneau, deux petits panneaux, tas de terre à gauche.
// Positions estimées d’après les deux photos (précision de quelques mètres).
export default {
  captures: ["145830", "145907"],
  construire(P) {
    const H = '145830', v = P.vue(H);
    // axe de la route sous la prise de vue, direction nord-est (u) et normale vers la droite (n)
    const u = [0.707, -0.707], n = [0.707, 0.707], pied = [-317.97, -305.67];
    const lieu = (d, l) => [pied[0] + u[0] * d + n[0] * l, pied[1] + u[1] * d + n[1] * l];
    const poser = (d, l, dessin) => {
      const [x, z] = lieu(d, l), dx = x - v.x, dz = z - v.z;
      const cap = (Math.atan2(dx, -dz) * 180) / Math.PI;
      // tourne : l’axe x du dessin suit la route
      P.objet(H, cap, Math.hypot(dx, dz), dessin, Math.atan2(-u[1], u[0]) + (cap * Math.PI) / 180);
    };
    const boule = (r) => new P.THREE.IcosahedronGeometry(r, 0);

    // palissade : panneaux de 2 m, hauteur par paliers, lames horizontales et poteaux
    for (let i = 0; i < 12; i++) {
      const d = -5 + i * 2, h = [2.8, 2.8, 2.8, 2.8, 2.6, 2.6, 2.6, 2.4, 2.4, 2.4, 2.2, 2.2][i];
      poser(d, 7.2, (A, S, { mat }) => {
        for (let k = 0, y = 0.12; y < h; k++, y += 0.2) A.box(2.02, 0.2, 0.06, 0, y, 0, mat(k % 2 ? 0xa57a52 : 0xb0855b));
        for (const x of [-1, 1]) A.box(0.1, h + 0.5, 0.11, x, (h - 0.3) / 2, 0, mat(0x7d5e40));
        // feuillage qui dépasse derrière (côté +z du dessin = loin de la route)
        for (let k = 0; k < 3; k++) A.add(boule(0.55 + 0.15 * ((i + k) % 3)), mat((i + k) % 2 ? 0x3f6130 : 0x4d7238), k * 0.7 - 0.7, h + 0.15 + 0.25 * ((i + k) % 2), 0.8);
      });
      // herbes hautes au pied, côté route
      poser(d, 6.6, (A, S, { mat }) => {
        for (let k = 0; k < 22; k++) {
          const t = 0.25 + 0.09 * ((i * 5 + k * 3) % 5);
          A.add(new P.THREE.ConeGeometry(0.2, t, 4), mat(k % 3 ? 0x5f8a34 : 0x76963f), -0.97 + k * 0.092, t / 2 - 0.05, ((k * 7) % 5) * 0.2 - 0.4);
        }
      });
    }

    // dos d’un grand panneau sur deux pieds, côté gauche
    P.objet(H, 30, 24, (A, S, { mat }) => {
      for (const x of [-0.65, 0.65]) A.box(0.09, 2.6, 0.09, x, 1.3, 0, mat(0x6b6f70));
      A.box(1.9, 1.25, 0.05, 0, 2.15, 0.06, mat(0x6f7a6a));
    });
    // deux petits panneaux plus loin, côté droit (forme seule, sans pictogramme)
    P.objet(H, 51, 35, (A, S, { mat }) => {
      A.box(0.07, 2.3, 0.07, 0, 1.15, 0, mat(0x777b7c));
      for (const [y, c, r] of [[2.3, 0xc8332b, 0.45], [1.65, 0xc8332b, 0.3]]) {
        A.add(new P.THREE.CylinderGeometry(r, r, 0.04, 3), mat(c), 0, y, 0.06, 0, -Math.PI / 2, 0);
        A.add(new P.THREE.CylinderGeometry(r * 0.68, r * 0.68, 0.05, 3), mat(0xf2f2ee), 0, y, 0.075, 0, -Math.PI / 2, 0);
      }
    });
    // tas de terre du chantier, à gauche
    for (const [cap, dist, r, h] of [[5, 34, 3.2, 1.6], [13, 31, 2.6, 2.0], [20, 37, 3.6, 1.5]]) {
      P.objet(H, cap, dist, (A, S, { mat }) => {
        A.add(new P.THREE.ConeGeometry(r, h, 9), mat(0xa5825c), 0, h / 2 - 0.2, 0);
        A.add(new P.THREE.ConeGeometry(r * 0.6, h * 0.55, 7), mat(0xb7976f), r * 0.7, h * 0.27 - 0.2, 0.4);
      });
    }
  },
};
