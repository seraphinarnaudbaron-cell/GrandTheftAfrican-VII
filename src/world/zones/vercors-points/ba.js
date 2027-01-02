// Points de vue de ba : captures 145142, 145153. Seul ba écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
export default {
  captures: ['145142', '145153'],
  construire(P) {
    const { mat, pot, cable, THREE } = P;
    const bois = mat(0x6e4a2c), fer = mat(0x202224), pierre = mat(0xb9b5ac), blanc = mat(0xe4e1d8);

    // 145142 : gradins au fond de la placette, puis muret blanc couronné
    P.objet('145142', 104, 27, (A) => {
      for (let i = 0; i < 3; i++) A.box(17 - i * 0.6, 0.16, 0.55, 0, 0.08 + i * 0.16, -i * 0.55, pierre);
    });
    P.objet('145142', 97, 32, (A) => {
      A.box(18, 1.2, 0.3, 0, 0.6, 0, blanc);
      A.box(18.2, 0.12, 0.42, 0, 1.26, 0, pierre);
    });
    // bac carré en briques autour de l’arbre de gauche
    P.objet('145142', 77, 19, (A) => {
      const brique = mat(0x8a4a38);
      for (const s of [-1, 1]) { A.box(2.2, 0.45, 0.25, 0, 0.22, s * 0.98, brique); A.box(0.25, 0.45, 1.7, s * 0.98, 0.22, 0, brique); }
    });
    // voitures garées derrière les gradins : fourgon blanc et berline blanche
    const voiture = (cap, d, L, H) => P.objet('145142', cap, d, (A) => {
      const caisse = mat(0xf0f0ee), vitre = mat(0x2a3440);
      A.box(L, 0.7, 1.8, 0, 0.7, 0, caisse);
      A.box(L * 0.6, H, 1.7, -L * 0.1, 1.05 + H / 2, 0, caisse);
      A.box(L * 0.2, H * 0.7, 1.74, L * 0.18, 1.05 + H * 0.5, 0, vitre);
      for (const x of [-L * 0.32, L * 0.32]) for (const z of [-0.85, 0.85]) A.add(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 10), fer, x, 0.34, z, 0, Math.PI / 2);
    });
    voiture(93.5, 30, 4.8, 1.0);
    voiture(141, 33, 4.2, 0.55);

    // vu des deux captures (cap ~141°) : bancs de pierre en arc, sur deux niveaux
    P.objet('145142', 141, 22, (A) => {
      for (const [r, h, n] of [[3.2, 0.45, 9], [2.0, 0.8, 6]]) for (let i = 0; i < n; i++) {
        const a = -1.2 + (2.4 * i) / (n - 1), x = r * Math.sin(a), z = r * Math.cos(a) - 2;
        A.add(new THREE.BoxGeometry(r * 2.4 / (n - 1), 0.16, 0.6), pierre, x, h, z, a);
        A.box(0.25, h, 0.25, x, h / 2, z, pierre);
      }
    });

    // 145153 : terrasse au premier plan à droite (tables, chaises, grand parasol sombre, pots)
    const table = (cap, d) => P.objet('145153', cap, d, (A) => {
      A.add(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 14), bois, 0, 0.74, 0);
      A.box(0.07, 0.72, 0.07, 0, 0.36, 0, fer);
      for (const s of [-1, 1]) {
        A.box(0.42, 0.05, 0.42, s * 0.68, 0.46, 0, bois);
        A.box(0.05, 0.45, 0.42, s * 0.88, 0.7, 0, bois);
        for (const x of [-0.17, 0.17]) for (const z of [-0.17, 0.17]) A.box(0.04, 0.45, 0.04, s * 0.68 + x, 0.23, z, fer);
      }
    });
    table(219, 7.2); table(212, 10); table(207, 13.5);
    P.objet('145153', 214, 8.6, (A) => {
      A.box(0.08, 2.5, 0.08, 0, 1.25, 0, fer);
      A.add(new THREE.ConeGeometry(1.7, 0.55, 8), mat(0x2b2b2e), 0, 2.6, 0);
    });
    P.objet('145153', 209, 8, (A) => { pot(A, 0, 0, 0.55, 0xa5603f); pot(A, 0.9, -0.5, 0.45, 0x6b6e72); });
    // présentoir vitré sur poteaux, en bord de terrasse
    P.objet('145153', 212, 6.2, (A) => {
      for (const x of [-0.5, 0.5]) A.box(0.09, 1.9, 0.09, x, 0.95, 0, bois);
      A.box(0.95, 0.85, 0.07, 0, 1.35, 0, bois);
      A.box(0.82, 0.72, 0.02, 0, 1.35, 0.045, mat(0xd8d6c4));
      A.box(1.15, 0.08, 0.2, 0, 1.94, 0, bois);
    });
    // poteau indicateur noir à lames
    P.objet('145153', 207, 9.5, (A) => {
      A.box(0.08, 2.5, 0.08, 0, 1.25, 0, fer);
      for (let i = 0; i < 4; i++) { A.box(1.1, 0.17, 0.05, 0.55, 2.35 - i * 0.22, 0, fer); A.box(0.7, 0.03, 0.01, 0.55, 2.35 - i * 0.22, 0.031, blanc); }
    });
    // plaque d’égout au sol, côté trottoir de gauche
    P.objet('145153', 156, 11.5, (A) => {
      A.box(0.95, 0.04, 0.7, 0, 0.1, 0, mat(0x4a4744));
      for (let i = -3; i <= 3; i++) A.box(0.05, 0.02, 0.6, i * 0.12, 0.13, 0, fer);
    });
    // tourniquets de cartes postales devant le tabac
    for (const [cap, d] of [[165, 31], [168, 31.5]]) P.objet('145153', cap, d, (A) => {
      A.box(0.06, 1.7, 0.06, 0, 0.85, 0, fer);
      for (let i = 0; i < 4; i++) A.box(0.55, 0.22, 0.55, 0, 0.65 + i * 0.32, 0, mat([0x3b6ea5, 0xc9b458, 0xb24a3f, 0xdcd8cc][i]));
    });
    // guirlande blanche en travers de la rue
    P.objet('145153', 196, 18, (A) => {
      cable(A, [-7, 8.6, 0], [7, 7.4, 0], 0.015, 0x777777);
      for (const s of [-1, 1]) {
        let prec = [0, 7.9, 0];
        for (let i = 1; i <= 8; i++) {
          const p = [s * i * 0.32, 7.9 - Math.sin((i / 8) * Math.PI) * 0.75 + i * 0.04, 0];
          cable(A, prec, p, 0.035, 0xf4f4f0); cable(A, p, [p[0], 7.95 + i * 0.02, 0], 0.012, 0xf4f4f0); prec = p;
        }
      }
    });
  },
};
