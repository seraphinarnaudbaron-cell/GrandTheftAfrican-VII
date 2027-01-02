// Points de vue de ji : captures 152041, 152047. Seul ji écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Positions estimées sur les photos, recalées sur la chaussée du jeu (approximatives, pas un relevé).
export default {
  captures: ['152041', '152047'],
  construire(P) {
    // (avant, côté) en mètres depuis la prise de vue ; côté positif = à droite
    const rel = (h, av, co) => {
      const cap = (P.vue(h).cap + Math.atan2(co, av) * 180 / Math.PI + 360) % 360;
      return [cap, Math.hypot(av, co)];
    };
    const pose = (h, av, co, dessin, face) => {
      const [cap, d] = rel(h, av, co);
      return P.objet(h, cap, d, dessin, face === undefined ? 0 : (cap - face) * Math.PI / 180);
    };
    // suit le terrain : un tronçon d’environ 1,5 m à la fois, x local = sens de la ligne
    const ligne = (h, a, b, dessin) => {
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5));
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) / n;
      const axe = P.vue(h).cap + Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        pose(h, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (A, S, o) => dessin(A, o, l, i), axe + 90);
      }
    };

    const grillage = (A, { mat }, l) => {
      A.box(l, 0.35, 0.2, 0, 0.17, 0, mat(0x9a978e));
      A.box(0.05, 1.05, 0.05, -l / 2, 0.86, 0, mat(0x2f5a3c));
      for (const y of [0.55, 0.9, 1.3]) A.box(l, 0.025, 0.02, 0, y, 0, mat(0x2f5a3c));
      for (let x = -l / 2 + 0.25; x < l / 2; x += 0.25) A.box(0.012, 0.95, 0.012, x, 0.85, 0, mat(0x2f5a3c));
    };
    const haie = (couleur, h) => (A, { mat }, l, i) => {
      A.box(l + 0.05, h, 0.7, 0, h / 2, 0, mat(couleur));
      A.box(l * 0.8, 0.12, 0.55, 0, h + (i % 2 ? 0.05 : 0.02), 0, mat(couleur));
    };
    const muret = (A, { mat }, l) => {
      A.box(l, 0.65, 0.22, 0, 0.32, 0, mat(0xd8d4ca));
      A.box(l, 0.06, 0.28, 0, 0.68, 0, mat(0xb9b5ab));
      for (let x = -l / 2 + 0.1; x < l / 2; x += 0.2) A.box(0.08, 0.55, 0.04, x, 0.98, 0, mat(0x3b2b22));
      A.box(l, 0.05, 0.05, 0, 1.08, 0, mat(0x3b2b22));
    };
    const pilier = (A, S, { mat }) => {
      A.box(0.42, 1.35, 0.42, 0, 0.67, 0, mat(0xdedad0));
      A.box(0.52, 0.1, 0.52, 0, 1.4, 0, mat(0xb9b5ab));
    };
    const portail = (A, { mat }, l) => {
      for (let x = -l / 2; x <= l / 2; x += 0.14) A.box(0.035, 1.15, 0.035, x, 0.68, 0, mat(0x202022));
      for (const y of [0.25, 1.15]) A.box(l, 0.06, 0.05, 0, y, 0, mat(0x202022));
    };
    const enrobe = (A, { mat }, l) => A.box(l, 0.03, 3.2, 0, 0.02, 0, mat(0x5c5a58));
    const grille = (A, S, { mat }) => {
      A.box(0.45, 0.04, 2.2, 0, 0.05, 0, mat(0x4a3a30));
      for (let z = -1; z <= 1; z += 0.18) A.box(0.38, 0.02, 0.05, 0, 0.08, z, mat(0x1c1a18));
    };

    // --- 152041 : rue du Dr Lefrançois, vers le sud-est ---
    ligne('152041', [1.5, -4.9], [20, -7.2], grillage);
    ligne('152041', [8, -7.8], [26, -9.8], haie(0x3f5a2a, 1.5));
    ligne('152041', [2, -6.0], [9, -6.8], haie(0x8a2f22, 0.8));
    // poteau et fils
    const poteau = (A, S, { mat, cable }) => {
      A.box(0.22, 8, 0.22, 0, 4, 0, mat(0x6f675c));
      A.box(1.1, 0.08, 0.08, 0, 7.7, 0, mat(0x55504a));
    };
    pose('152041', 10, -5.9, poteau);
    pose('152041', 34, -8.9, poteau);
    for (const dy of [7.75, 7.3]) {
      const a = P.pos('152041', ...rel('152041', 10, -5.9), dy), b = P.pos('152041', ...rel('152041', 34, -8.9), dy);
      pose('152041', 10, -5.9, (A, S, { mat }) => {
        const dx = b[0] - a[0], dz = b[2] - a[2], c = S.rotation.y, h = b[1] - a[1];
        const lx = dx * Math.cos(c) - dz * Math.sin(c), lz = dx * Math.sin(c) + dz * Math.cos(c);
        const plat = Math.hypot(lx, lz);
        A.add(new P.THREE.BoxGeometry(0.02, 0.02, Math.hypot(plat, h)), mat(0x222222),
          lx / 2, a[1] - S.position.y + h / 2, lz / 2, Math.atan2(lx, lz), -Math.atan2(h, plat));
      });
    }
    pose('152041', 7.6, -3.4, (A, S, { mat }) => A.add(new P.THREE.CylinderGeometry(0.38, 0.38, 0.03, 14), mat(0x3a3836), 0, 0.04, 0));
    for (let i = 0; i < 24; i++) pose('152041', 2.5 + i * 0.6, -4.35 - i * 0.075 - (i % 3) * 0.12, (A, S, { mat }) => {
      for (let k = 0; k < 5; k++) A.box(0.09, 0.01, 0.07, ((k * 37) % 10) / 14 - 0.3, 0.06, ((k * 53) % 10) / 14 - 0.3, mat(k % 2 ? 0x8a5a2b : 0xa9742f));
    });
    // côté droit : entrées, murets blancs, piliers, clôtures sombres
    ligne('152041', [6, 5.4], [6, 10], enrobe);
    pose('152041', 5.2, 6.1, grille);
    ligne('152041', [9.5, 8.6], [17, 9.2], muret);
    ligne('152041', [21, 9.6], [38, 11.5], muret);
    for (const [av, co] of [[9.5, 8.6], [17, 9.2], [21, 9.6], [38, 11.5]]) pose('152041', av, co, pilier);
    ligne('152041', [17.4, 9.25], [20.6, 9.55], portail);

    // --- 152047 : haie taillée et entrée, vers le sud-sud-ouest ---
    ligne('152047', [7.0, -1.5], [3.7, 5.5], haie(0x2f4a22, 1.25));
    pose('152047', 7.3, -1.9, (A, S, { mat }) => A.box(0.14, 1.6, 0.14, 0, 0.8, 0, mat(0x202022)));
    ligne('152047', [7.6, -1.9], [10.2, -1.9], portail);
    ligne('152047', [9.4, -4.2], [14, -4.2], enrobe);
    pose('152047', 9.6, -3.6, grille);
    ligne('152047', [14, -8], [24, -27], muret);
    for (const [av, co] of [[10.2, -5.8], [14, -8], [19, -17.5], [24, -27]]) pose('152047', av, co, pilier);
    // panneau triangulaire sur poteau, au bord du trottoir
    pose('152047', 12.6, -14.2, (A, S, { mat }) => {
      A.box(0.09, 2.6, 0.09, 0, 1.3, 0, mat(0x8d9094));
      const tri = (r, c, z) => A.add(new P.THREE.CylinderGeometry(r, r, 0.03, 3), mat(c), 0, 2.45, z, 0, -Math.PI / 2);
      tri(0.55, 0xc4232a, 0.07); tri(0.4, 0xf2f2ee, 0.085);
      A.box(0.3, 0.07, 0.02, 0, 2.35, 0.11, mat(0x151515));
    });
    // jardin : boule taillée, arbuste roux, petit arbre nu
    pose('152047', 15, -3, (A, S, { mat }) => A.add(new P.THREE.IcosahedronGeometry(0.6, 1), mat(0x2f4a22), 0, 0.65, 0));
    ligne('152047', [11, -1], [11.5, 2], haie(0x7d4a2a, 0.5));
    pose('152047', 12.5, 1.6, (A, S, { mat }) => {
      A.box(0.14, 1.5, 0.14, 0, 0.75, 0, mat(0x55453a));
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4, p = 0.35 + (i % 3) * 0.25, l = 0.9 + (i % 4) * 0.15;
        A.add(new P.THREE.BoxGeometry(0.035, l, 0.035), mat(0x6b584a),
          Math.sin(p) * Math.cos(a) * l / 2, 1.45 + Math.cos(p) * l / 2, Math.sin(p) * Math.sin(a) * l / 2, 0, Math.sin(a) * p, -Math.cos(a) * p);
      }
    });
  },
};
