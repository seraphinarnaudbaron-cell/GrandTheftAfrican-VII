// Points de vue de el : captures 151336, 151341. Seul el écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Mur de soutènement le long de l’av. Impératrice Zita (axe au cap 147°), grillage, herbes et arbre.
// Dimensions estimées à l’œil sur les deux captures : non mesurées.
const N = 3, AXE = 57; // mur à 3 m de la prise de vue, perpendiculairement (cap 57°)

export default {
  captures: ['151336', '151341'],
  construire(P) {
    const pose = (t, n, dessin) => {
      const ecart = Math.atan2(t, n);
      P.objet('151336', AXE + ecart * 180 / Math.PI, Math.hypot(t, n), dessin, ecart);
    };
    // t : mètres le long du mur, positif vers le sud-sud-est
    for (const t of [-3, -1, 1, 3, 5, 7, 9, 11, 13]) {
      const beton = t < 6, h = beton ? 1.5 : 1.4;
      pose(t, N, (A, S, { mat }) => {
        A.box(2.02, h + 0.5, 0.35, 0, (h - 0.5) / 2, 0, mat(beton ? 0x85847c : 0xaaa395));
        A.box(2.02, 0.12, 0.42, 0, h + 0.04, 0, mat(beton ? 0x8c8660 : 0xbdb6a4)); // couronnement moussu
        for (let i = 0; i < 9; i++) { // taches claires (béton) ou pierres (mur ancien)
          const x = -0.85 + (i % 5) * 0.42, y = 0.25 + ((i * 7) % 5) * (h - 0.5) / 5;
          A.box(beton ? 0.12 : 0.34, beton ? 0.07 : 0.17, 0.02, x, y, 0.18, mat(beton ? 0xc2c1b6 : i % 2 ? 0xc4bdae : 0x8f897c));
        }
        for (let i = 0; i < 12; i++) // herbes au pied du grillage
          A.box(0.05, 0.14 + (i % 3) * 0.09, 0.05, -0.92 + i * 0.167, h + 0.16, -0.12 + (i % 2) * 0.1, mat(i % 2 ? 0x4f7a32 : 0x6a8f3c));
        if (!beton) return;
        const fil = mat(0x6f7670);
        A.box(0.05, 1.15, 0.05, -1, h + 0.65, 0, mat(0x3f4a40)); // poteau
        for (const y of [0.3, 0.55, 0.8, 1.05]) A.box(2, 0.008, 0.008, 0, h + y, 0, fil);
        for (let i = 0; i < 10; i++) A.box(0.006, 0.95, 0.006, -0.9 + i * 0.2, h + 0.57, 0, fil);
      });
    }
    // grand feuillu derrière le mur, qui déborde sur la rue (capture 151341)
    pose(8, 5, (A, S, { mat }) => {
      A.box(0.4, 4, 0.4, 0, 2, 0, mat(0x4a3a2a));
      const boule = (r, x, y, z, c) => A.add(new P.THREE.IcosahedronGeometry(r, 1), mat(c), x, y, z);
      boule(2.3, 0, 5.2, 0, 0x4f8a3c); boule(1.7, -1.8, 4.2, 0.8, 0x5a9642);
      boule(1.7, 1.8, 4.4, 1, 0x477c36); boule(1.6, 0.2, 4, 2, 0x66a04c); boule(1.5, 0, 6.8, 0.3, 0x5a9642);
    });
  },
};
