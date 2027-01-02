// Points de vue de va : captures 150618, 150613. Seul va écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Caps et distances estimés à l’œil sur les photos (à quelques mètres près).
export default {
  captures: ['150618', '150613'],
  construire(P) {
    const R = Math.PI / 180;
    // position relative [est, sud] depuis le point de prise de vue
    const rel = (cap, d) => [Math.sin(cap * R) * d, -Math.cos(cap * R) * d];
    // ouvrage droit entre deux points visés (cap, distance) : x local le long du segment
    const segment = (h, a, b, dessin) => {
      const p = rel(...a), q = rel(...b), dx = q[0] - p[0], dz = q[1] - p[1];
      const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
      const cap = Math.atan2(mx, -mz) / R, L = Math.hypot(dx, dz);
      P.objet(h, cap, Math.hypot(mx, mz), (A, S, o) => dessin(A, L, o), Math.atan2(-dz, dx) + cap * R);
    };

    // poteau électrique à gauche et ses fils
    P.objet('150618', 190.3, 7.1, (A, S, { mat, cable }) => {
      A.box(0.18, 8, 0.18, 0, 4, 0, mat(0x6e6253));
      A.box(0.9, 0.08, 0.08, 0, 7.7, 0, mat(0x55504a));
      for (const x of [-0.4, 0.4]) { cable(A, [x, 7.75, 0], [x - 2, 7.2, 9]); cable(A, [x, 7.75, 0], [x + 4, 7.2, -18]); }
    });

    // portail : piliers clairs, vantail sombre, muret blanc le long de la rue
    for (const [cap, d] of [[197, 13], [208, 17]]) P.objet('150618', cap, d, (A, S, { mat }) => {
      A.box(0.45, 1.7, 0.45, 0, 0.85, 0, mat(0xd8d2c4)); A.box(0.55, 0.1, 0.55, 0, 1.75, 0, mat(0xbdb6a6));
    });
    segment('150618', [197, 13], [208, 17], (A, L, { mat }) => {
      A.box(L - 0.5, 1.3, 0.08, 0, 0.75, 0, mat(0x2f3438));
    });
    segment('150618', [209, 15.5], [225, 36], (A, L, { mat }) => {
      A.box(L, 0.9, 0.25, 0, 0.3, 0, mat(0xd8d5cc));
    });

    // clôture : piquets de bois et deux fils, dans l’herbe à gauche
    segment('150618', [155, 9], [180, 12], (A, L, { mat, cable }) => {
      for (let i = 0; i <= 4; i++) A.box(0.08, 1.4, 0.08, -L / 2 + (L * i) / 4, 0.5, 0, mat(0x7a6247));
      for (const y of [0.7, 1.05]) cable(A, [-L / 2, y, 0], [L / 2, y, 0], 0.006, 0x55504a);
    });

    // bornes en bois au bord droit
    for (const [cap, d] of [[256, 7.3], [246, 10.9], [241.4, 13.6]]) P.objet('150613', cap, d, (A, S, { mat }) => {
      A.box(0.16, 0.9, 0.16, 0, 0.35, 0, mat(0x6b4e33));
    });

    // panneau de stationnement interdit (disque bleu cerclé de rouge, barre rouge)
    P.objet('150618', 245, 22, (A, S, { mat, THREE }) => {
      A.box(0.07, 2.4, 0.07, 0, 1.2, 0, mat(0x999999));
      A.add(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 20), mat(0xc8252c), 0, 2.45, 0.04, 0, Math.PI / 2);
      A.add(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 20), mat(0x1f4fa0), 0, 2.45, 0.05, 0, Math.PI / 2);
      A.add(new THREE.BoxGeometry(0.55, 0.07, 0.02), mat(0xc8252c), 0, 2.45, 0.075, 0, 0, Math.PI / 4);
    });

    // conteneurs de tri gris à couvercle clair
    P.objet('150618', 241, 24, (A, S, { mat }) => {
      for (const x of [-0.7, 0.7]) {
        A.box(1.2, 1.1, 1.1, x, 0.55, 0, mat(0x6a6d6c)); A.box(1.25, 0.18, 1.15, x, 1.19, 0, mat(0xb9b09a));
      }
    });
  },
};
