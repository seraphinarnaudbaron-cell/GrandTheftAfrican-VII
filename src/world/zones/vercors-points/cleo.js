// Points de vue de cleo : captures 151624, 151657. Seul cleo écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
export default {
  captures: ["151624", "151657"],
  construire(P) {
    const H = '151657', C = P.vue(H).cap, T = P.THREE;
    // (x à droite, f devant) en mètres depuis la prise de vue → cap et distance ; mesurés sur la photo, à l’œil (±1 m)
    const la = (x, f, dessin, tourne = 0) => P.objet(H, C + Math.atan2(x, f) * 180 / Math.PI, Math.hypot(x, f), dessin, tourne + Math.atan2(x, f));
    const cyl = (r, l, n = 8) => new T.CylinderGeometry(r, r, l, n);
    // muret blanc sous la grille (la grille existe déjà), en 8 tronçons qui suivent le sol
    const a = [3.9, 15], b = [15.1, 11.8], n = 8;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]), angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const sur = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    for (let i = 0; i < n; i++) {
      la(...sur((i + 0.5) / n), (A, S, { mat }) => {
        A.box(long / n + 0.04, 1.6, 0.25, 0, -0.15, 0, mat(0xd8d6cf)); // bas (0,65 m) : le terrain monte ici, contrairement à la rue de la photo
        A.box(long / n + 0.04, 0.08, 0.32, 0, 0.68, 0, mat(0xb9b6ad));
      }, angle);
    }
    // cinq hôtels à insectes posés sur le muret, derrière la grille
    for (const t of [0.34, 0.39, 0.44, 0.5, 0.55]) {
      const [x, f] = sur(t);
      la(x, f + 0.25, (A, S, { mat }) => {
        const bois = mat(0x3b2a1c);
        A.box(0.34, 0.75, 0.2, 0, 1.08, 0, bois);
        for (const y of [0.9, 1.1, 1.3]) A.box(0.28, 0.1, 0.02, 0, y, 0.11, mat(0x8a6a45));
        for (const s of [-1, 1]) A.box(0.27, 0.05, 0.24, s * 0.1, 1.55, 0, bois, 0, 0, -s * 0.75);
      }, angle);
    }
    // lampadaire à crosse, avec ses panneaux (attention + 30)
    la(-0.9, 15.5, (A, S, { mat, enseigne }) => {
      const gris = mat(0x8d9296);
      A.add(cyl(0.08, 6.4), gris, 0, 3.2, 0);
      for (const [x, y, rz] of [[-0.15, 6.7, 0.5], [-0.55, 7.12, 1.0], [-1.1, 7.34, 1.4]]) A.add(cyl(0.055, 0.7), gris, x, y, 0, 0, 0, rz);
      A.box(0.55, 0.14, 0.22, -1.65, 7.36, 0, mat(0x5a5f63));
      A.box(0.42, 0.95, 0.04, 0, 2.35, 0.1, mat(0xf2f2ee));
      enseigne(S, '!', 0.3, 0.3, 0, 2.58, 0.13, '#c62222', '#ffffff');
      enseigne(S, '30', 0.3, 0.3, 0, 2.14, 0.13, '#c62222', '#ffffff');
    });
    // miroir de sortie à cadre rayé, à l’angle du bâtiment
    la(4.4, 15.2, (A, S, { mat }) => {
      A.box(0.7, 1.0, 0.08, 0, 3.15, 0.1, mat(0xf2f2ee));
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) A.box(0.1, 0.1, 0.02, s * 0.3, 2.75 + i * 0.2, 0.15, mat(0x1c1c1c));
      A.box(0.46, 0.76, 0.02, 0, 3.15, 0.16, mat(0x9fb2bd));
    });
    // stationnement interdit sur poteau, plaque dessous, et roue noire au pied
    la(8.7, 12.4, (A, S, { mat }) => {
      A.add(cyl(0.04, 2.7), mat(0x2b2f33), 0, 1.35, 0);
      A.add(cyl(0.3, 0.04, 20), mat(0xc62222), 0, 2.7, 0.04, 0, Math.PI / 2);
      A.add(cyl(0.23, 0.05, 20), mat(0x1f4fa8), 0, 2.7, 0.05, 0, Math.PI / 2);
      A.box(0.05, 0.52, 0.02, 0, 2.7, 0.09, mat(0xc62222), 0, 0, Math.PI / 4);
      A.box(0.62, 0.2, 0.03, 0, 2.27, 0.05, mat(0xf2f2ee));
      A.add(new T.TorusGeometry(0.2, 0.05, 6, 16), mat(0x141414), 0.2, 0.3, 0.1);
      for (let i = 0; i < 4; i++) A.box(0.38, 0.04, 0.04, 0.2, 0.3, 0.1, mat(0x141414), 0, 0, i * Math.PI / 4);
    });
    // table de pique-nique sur la terrasse, derrière la grille
    la(9.4, 17, (A, S, { mat }) => {
      const bois = mat(0xb08a5e);
      A.box(1.7, 0.07, 0.75, 0, 0.75, 0, bois);
      for (const z of [-0.6, 0.6]) A.box(1.7, 0.06, 0.25, 0, 0.45, z, bois);
      for (const x of [-0.65, 0.65]) A.box(0.09, 0.75, 0.6, x, 0.37, 0, mat(0x6d5238));
    });
  },
};
