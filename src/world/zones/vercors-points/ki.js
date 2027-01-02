// Points de vue de ki : captures 152007, 151943. Seul ki écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
export default {
  captures: ['152007', '151943'],
  construire(P) {
    const T = P.THREE, H = '152007';
    const rond = (r, h, n = 8) => new T.CylinderGeometry(r, r, h, n);
    // Touffes de la haie haute (angle du chemin de la Croix) : [cap, distance, rayon, hauteur, teinte]
    const touffes = [
      [-29, 14, 1.6, 4.2, 0x5a7d40], [-22, 13.2, 1.5, 3.6, 0x6c9246], [-12, 12.4, 1.5, 4.8, 0x4f7640],
      [-2, 12.2, 1.3, 3.0, 0x7d3b47], [6, 12.6, 1.6, 4.4, 0x638a45], [14, 12.6, 1.4, 5.4, 0x547b3d],
      [23, 13.2, 1.6, 4.6, 0x729742], [31, 14.6, 1.5, 4.0, 0x5d853f], [39, 18, 1.5, 3.6, 0x689040],
      [45, 22.5, 1.3, 3.2, 0x58803e], [-18, 16, 2.0, 6.2, 0x466a39], [4, 16.5, 2.1, 6.6, 0x4c7240],
      [21, 17, 1.8, 6.0, 0x52783e],
    ];
    for (const [cap, d, r, h, c] of touffes) P.objet(H, cap, d, (A, S, { mat }) => {
      const m = mat(c);
      for (let i = 0; i < 4; i += 1) {
        const y = 0.6 + (h - 1.2) * i / 3, k = 1 - i * 0.12;
        A.add(new T.IcosahedronGeometry(r * k, 1), m, (i % 2 ? 0.25 : -0.25), y, (i % 3) * 0.15, i * 1.3);
      }
    });
    // Panneaux 30 et passage piétons, sur le même poteau, à gauche
    P.objet(H, -28, 10.6, (A, S, { mat, enseigne }) => {
      A.box(0.07, 2.7, 0.07, 0, 1.35, 0, mat(0x777b80));
      A.add(rond(0.38, 0.04, 20), mat(0xc0202a), 0, 2.45, 0.05, 0, Math.PI / 2);
      A.add(rond(0.29, 0.05, 20), mat(0xf2f2f2), 0, 2.45, 0.06, 0, Math.PI / 2);
      enseigne(S, '30', 0.38, 0.3, 0, 2.45, 0.1, '#f2f2f2', '#111111');
      A.add(rond(0.45, 0.04, 3), mat(0xc0202a), 0, 1.65, 0.05, 0, -Math.PI / 2);
      A.add(rond(0.3, 0.05, 3), mat(0xf2f2f2), 0, 1.65, 0.06, 0, -Math.PI / 2);
    });
    // Petite rambarde métallique et borne rouge-brun au bord du trottoir
    P.objet(H, -31, 10.8, (A, S, { mat }) => {
      const m = mat(0x8a9096);
      for (const x of [-0.6, 0, 0.6]) A.box(0.05, 0.9, 0.05, x, 0.45, 0, m);
      A.box(1.3, 0.05, 0.05, 0, 0.9, 0, m); A.box(1.3, 0.04, 0.04, 0, 0.5, 0, m);
      A.add(rond(0.17, 0.75, 10), mat(0x8c3a26), 0.95, 0.38, 0);
    });
    // Poteau fin devant la haie
    P.objet(H, 26, 11, (A, S, { mat }) => {
      A.box(0.06, 2.9, 0.06, 0, 1.45, 0, mat(0x6d7378));
      A.box(0.22, 0.3, 0.03, 0, 2.75, 0.04, mat(0x50565c));
    });
    // Voitures garées, sans marque ni inscription
    const roues = (A, mat, lg, larg) => {
      for (const x of [-lg, lg]) for (const z of [-larg, larg]) A.add(rond(0.34, 0.24, 12), mat(0x151515), x, 0.34, z, 0, Math.PI / 2);
    };
    const fourgon = (teinte, L, h) => (A, S, { mat, VITRE }) => {
      const m = mat(teinte);
      A.box(L * 0.74, h - 0.4, 1.9, L * 0.13, 0.4 + (h - 0.4) / 2, 0, m);
      A.box(L * 0.26, h * 0.5, 1.9, -L * 0.37, 0.4 + h * 0.25, 0, m);
      A.box(L * 0.18, h * 0.3, 1.94, -L * 0.33, h * 0.73, 0, VITRE);
      roues(A, mat, L * 0.33, 0.9);
    };
    P.objet('151943', 69, 29, fourgon(0xe3b21c, 4.3, 1.85));
    P.objet('151943', 78, 21, fourgon(0x2e3138, 5.2, 2.3));
    P.objet('151943', 86, 18.5, (A, S, { mat, VITRE }) => {
      const m = mat(0x3a2029);
      A.box(4.3, 0.75, 1.85, 0, 0.75, 0, m);
      A.box(2.5, 0.55, 1.75, 0.3, 1.4, 0, VITRE);
      A.box(2.2, 0.1, 1.77, 0.4, 1.72, 0, m);
      roues(A, mat, 1.4, 0.88);
    });
    // Lampadaire à droite
    P.objet('151943', 91, 21, (A, S, { mat }) => {
      A.add(rond(0.09, 6.6), mat(0x4a4f55), 0, 3.3, 0);
      A.box(1.1, 0.09, 0.09, -0.5, 6.6, 0, mat(0x4a4f55));
      A.box(0.6, 0.16, 0.28, -1.15, 6.55, 0, mat(0x33373c));
    });
    // Massifs au fond à droite, dont un pourpre
    for (const [cap, d, c] of [[88, 25, 0x6e2b34], [94, 24, 0x44622e], [99, 22, 0x567433]]) P.objet('151943', cap, d, (A, S, { mat }) => {
      A.add(new T.IcosahedronGeometry(1.4, 1), mat(c), 0, 1.1, 0);
      A.add(new T.IcosahedronGeometry(1.0, 1), mat(c), 0.3, 2.3, 0, 1);
    });
  },
};
