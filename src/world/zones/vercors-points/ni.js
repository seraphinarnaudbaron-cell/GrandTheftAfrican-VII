// Points de vue de ni : captures 150232, 150227. Seul ni écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Distances et tailles estimées à l'œil sur les photos (non mesurées).

// Suite pseudo-aléatoire fixe : même dessin à chaque chargement.
const suite = (g) => () => ((g = (g * 16807) % 2147483647) / 2147483647);

export default {
  captures: ['150232', '150227'],
  construire(P) {
    const boule = (r) => new P.THREE.IcosahedronGeometry(r, 0);

    // Fourré : quelques troncs fins et des touffes de feuillage.
    const fourre = (h, cap, d, haut, graine) => P.objet(h, cap, d, (A, S, { mat }) => {
      const a = suite(graine), verts = [0x7aa84a, 0x8dbb55, 0x66943f].map((c) => mat(c));
      for (let i = 0; i < 4; i++) A.box(0.07, haut * 0.5, 0.07, (a() - 0.5) * 1.2, haut * 0.25, (a() - 0.5), mat(0x5a4a38));
      for (let i = 0; i < 30; i++) {
        const y = 0.15 + a() ** 1.4 * (haut - 0.45), large = 1.3 * (1 - (0.5 * y) / haut);
        A.add(boule(0.28 + a() * 0.3), verts[i % 3], (a() - 0.5) * 2 * large, y, (a() - 0.5) * large, a() * 3, a() * 3, 0);
      }
    });

    // 150232 : haie sauvage au premier plan, entre la prise de vue et le bâtiment.
    [[108, 8.5, 2.6], [120, 9, 3.4], [133, 8, 3], [146, 9.5, 4.2], [158, 9, 3.2], [168, 11, 4]]
      .forEach(([cap, d, haut], i) => fourre('150232', cap, d, haut, 11 + i));
    // 150227 : buissons au bord gauche de la route.
    [[155, 10, 3.6], [166, 13, 3], [175, 26, 2.8]]
      .forEach(([cap, d, haut], i) => fourre('150227', cap, d, haut, 41 + i));

    // 150227 : gabion (cage de pierres) et éboulis clair au pied du talus, à droite.
    P.objet('150227', 226, 12, (A, S, { mat }) => {
      const a = suite(7), fil = mat(0x6b6f72);
      A.box(1.7, 0.85, 0.8, 0, 0.43, 0, mat(0x9a958a));
      for (let i = 0; i <= 6; i++) A.box(0.03, 0.9, 0.84, -0.85 + i * 0.283, 0.45, 0, fil);
      for (const y of [0.05, 0.47, 0.89]) A.box(1.74, 0.03, 0.84, 0, y, 0, fil);
      for (let i = 0; i < 18; i++) A.add(boule(0.1 + a() * 0.08), mat(0xb9b4a8), -0.75 + a() * 1.5, 0.15 + a() * 0.6, 0.4, a() * 3, a() * 3, 0);
    });
    [[222, 15, 1], [233, 14, 2], [241, 12, 3], [218, 18, 4]].forEach(([cap, d, g]) => P.objet('150227', cap, d, (A, S, { mat }) => {
      const a = suite(g * 101);
      for (let i = 0; i < 14; i++) A.add(boule(0.12 + a() * 0.28), mat(i % 3 ? 0xd9d3c3 : 0xc4bca8), (a() - 0.5) * 3, 0.05 + a() * 0.25, (a() - 0.5) * 2, a() * 3, a() * 3, 0);
    }));

    // Vu sur les deux photos : kiosque en bois, jardinières, poteau, cars garés au fond.
    P.objet('150232', 188, 30, (A, S, { mat }) => {
      const bois = mat(0x8a5a32);
      A.box(3.6, 1.9, 2.2, 0, 0.95, 0, bois);
      A.box(4.2, 0.14, 2.9, 0, 2.15, 0, mat(0x3c4652));
      A.box(1.6, 0.9, 0.05, -0.5, 1.2, 1.12, mat(0x2a2320));
      for (const x of [-2.6, 2.5, 3.6]) {
        A.box(0.8, 0.45, 0.6, x, 0.23, 1.2, bois);
        A.add(boule(0.35), mat(0x4f7a2e), x, 0.65, 1.2);
      }
    });
    P.objet('150232', 186, 45, (A, S, { mat }) => {
      A.box(0.22, 8, 0.22, 0, 4, 0, mat(0x8b857a));
      A.box(1.2, 0.09, 0.09, 0, 7.7, 0, mat(0x55524c));
    });
    for (const [cap, d] of [[177, 52], [183, 64]]) P.objet('150232', cap, d, (A, S, { mat }) => {
      const roue = mat(0x1c1c1c);
      A.box(8, 2.3, 2.4, 0, 1.6, 0, mat(0x2f5fa8));
      A.box(7.6, 0.8, 2.44, 0, 2.1, 0, mat(0x222c36));
      A.box(8, 0.15, 2.4, 0, 2.82, 0, mat(0xdfe3e6));
      for (const x of [-2.8, 2.8]) A.box(0.9, 0.9, 2.5, x, 0.45, 0, roue);
    });
  },
};
