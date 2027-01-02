// Points de vue de jean : captures 152031, 152036. Seul jean écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
export default {
  captures: ['152031', '152036'],
  construire(P) {
    const rad = Math.PI / 180;
    const xz = ([cap, d]) => [Math.sin(cap * rad) * d, -Math.cos(cap * rad) * d];
    // pièces posées une à une au sol, alignées de a vers b ([cap, distance])
    const ligne = (h, a, b, dessin, pas = 1) => {
      const [ax, az] = xz(a), [bx, bz] = xz(b), L = Math.hypot(bx - ax, bz - az);
      const n = Math.ceil(L / pas), l = L / n, t = Math.atan2(az - bz, bx - ax);
      for (let i = 0; i < n; i++) {
        const x = ax + (bx - ax) * (i + 0.5) / n, z = az + (bz - az) * (i + 0.5) / n;
        const cap = Math.atan2(x, -z) / rad;
        P.objet(h, cap, Math.hypot(x, z), (A, S, o) => dessin(A, l, o), t + cap * rad);
      }
    };
    const muret = (A, l, { mat }) => { A.box(l, 0.5, 0.25, 0, 0.2, 0, mat(0xb9b4a8)); A.box(l, 0.08, 0.32, 0, 0.49, 0, mat(0x8f8b82)); };
    const grillage = (A, l, { mat }) => {
      const v = mat(0x3f6b4a);
      for (const y of [0.55, 0.85, 1.1]) A.box(l, 0.02, 0.02, 0, y, 0, v);
      for (let x = -l / 2; x < l / 2; x += 0.2) A.box(0.015, 1.1, 0.015, x, 0.55, 0, v);
    };
    const pilier = (h, cap, d, c, haut) => P.objet(h, cap, d, (A, S, { mat }) => {
      A.box(0.38, haut, 0.38, 0, haut / 2 - 0.05, 0, mat(c)); A.box(0.48, 0.1, 0.48, 0, haut, 0, mat(0x8f8b82));
    });

    // 152031 : entrée du chalet (piliers, murets, allée de gravier, panneaux, grillage, haie)
    pilier('152031', 7, 6.9, 0xd8d4ca, 1.25);
    pilier('152031', 29, 5.7, 0xd8d4ca, 1.25);
    ligne('152031', [356, 7.4], [6, 7], muret);
    ligne('152031', [30, 5.7], [44, 5.2], muret);
    ligne('152031', [44, 5.3], [36, 13], grillage);
    ligne('152031', [17, 6.3], [16, 15], (A, l, { mat }) => A.box(l + 0.1, 0.06, 2.6, 0, 0.03, 0, mat(0xbdb6a6)));
    ligne('152031', [34, 17], [52, 15], (A, l, { mat }) => A.box(l, 1.4, 0.7, 0, 0.6, 0, mat(0x3d5a2e)));
    P.objet('152031', 344, 6.5, (A, S, { mat, enseigne }) => { // passage piéton
      A.box(0.08, 2.4, 0.08, 0, 1.2, 0, mat(0x2f5d3a));
      enseigne(S, '🚶', 0.6, 0.6, 0, 2.2, 0.06, '#1f5fbf', '#ffffff');
      enseigne(S, 'PASSAGE SURÉLEVÉ', 0.6, 0.3, 0, 1.7, 0.06, '#ffffff', '#111111');
    });
    P.objet('152031', 326, 12, (A, S, { mat, enseigne }) => { // cédez le passage
      A.box(0.07, 1.9, 0.07, 0, 0.95, 0, mat(0x9a9a9a));
      enseigne(S, '▽', 0.6, 0.6, 0, 1.85, 0.05, '#ffffff', '#c22020');
    });

    // 152036 : portillon en pierre, boîte aux lettres, clôtures, poteau, plaque, buissons
    pilier('152036', 53, 5.5, 0x9c8b72, 1.3);
    pilier('152036', 66, 5.8, 0x9c8b72, 1.3);
    pilier('152036', 27, 5.4, 0xcfcbc2, 1.1);
    ligne('152036', [55.5, 5.55], [63.5, 5.75], (A, l, { mat }) => { // portillon
      const n = mat(0x25282b);
      A.box(l, 0.06, 0.05, 0, 1.0, 0, n); A.box(l, 0.5, 0.04, 0, 0.35, 0, n);
      for (let x = -l / 2 + 0.05; x < l / 2; x += 0.12) A.box(0.025, 0.9, 0.025, x, 0.55, 0, n);
    }, 2);
    P.objet('152036', 66, 5.8, (A, S, { mat }) => { // boîte aux lettres en forme de maisonnette
      A.box(0.32, 0.3, 0.24, 0, 1.52, 0, mat(0x6b4a2b)); A.box(0.42, 0.07, 0.32, 0, 1.7, 0, mat(0x33383d));
      A.box(0.16, 0.05, 0.01, 0, 1.52, 0.13, mat(0x2f7f86));
    });
    ligne('152036', [28, 5.4], [43, 6], muret);
    ligne('152036', [52, 5.6], [52, 13], grillage);
    for (const [a, b] of [[[68, 5.9], [99, 9.7]], [[99, 9.7], [115, 18]]]) {
      ligne('152036', a, b, muret); ligne('152036', a, b, grillage);
    }
    P.objet('152036', 104, 10.9, (A, S, { mat }) => { // poteau électrique en bois
      A.box(0.24, 7.5, 0.24, 0, 3.75, 0, mat(0x6e6256)); A.box(0.9, 0.07, 0.07, 0, 7.2, 0, mat(0x333333));
    });
    P.objet('152036', 105, 8.3, (A, S, { mat }) => { // plaque d’égout
      A.add(new P.THREE.CylinderGeometry(0.34, 0.34, 0.04, 16), mat(0x55514c), 0, 0.04, 0);
    });
    for (const [cap, d] of [[78, 7.6], [83, 8.2], [106, 12.5], [110, 14]]) {
      P.objet('152036', cap, d, (A, S, { mat }) => {
        A.add(new P.THREE.IcosahedronGeometry(0.55, 0), mat(0x8c2f2a), 0, 0.6, 0);
      });
    }
  },
};
