// Points de vue de ax : captures 145204, 145232. Seul ax écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
export default {
  captures: ['145204', '145232'],
  construire(P) {
    const { mat, enseigne, pot } = P, T = P.THREE;
    const noir = mat(0x1f2023), osier = mat(0xa8743f), bleu = mat(0x56657a), bois = mat(0x8a5a32), creme = mat(0xe3dac6), rouge = mat(0x8e1f26), toile = mat(0xf1efe8);
    const chaise = (A, x, z, sens, m) => { // sens : côté du dossier (+1 droite, -1 gauche)
      A.box(0.44, 0.06, 0.44, x, 0.46, z, m); A.box(0.07, 0.48, 0.44, x + sens * 0.2, 0.73, z, m);
      for (const dx of [-0.18, 0.18]) for (const dz of [-0.18, 0.18]) A.box(0.04, 0.44, 0.04, x + dx, 0.22, z + dz, noir);
    };
    const table = (A, m) => {
      A.add(new T.CylinderGeometry(0.34, 0.34, 0.04, 12), bois, 0, 0.75, 0); A.box(0.05, 0.73, 0.05, 0, 0.37, 0, noir);
      A.box(0.4, 0.03, 0.4, 0, 0.02, 0, noir); chaise(A, -0.6, 0, -1, m); chaise(A, 0.6, 0, 1, m);
    };
    const tables = (h, liste, m) => liste.forEach(([cap, d]) => P.objet(h, cap, d, (A) => table(A, m)));

    // 145204, à gauche : terrasse noire, séparations crème, clôture métallique le long de la rue
    tables('145204', [[155, 9.5], [164, 9], [170, 11.5], [178, 12.5], [181, 15]], noir);
    for (const [cap, d] of [[159, 9.2], [171, 10.4], [179, 13.6]]) P.objet('145204', cap, d, (A) => A.box(0.9, 0.55, 0.05, 0, 1.0, 0, creme));
    const point = (h, cap, d) => { const [x, , z] = P.pos(h, cap, d); return [x, z]; };
    const [ax, az] = point('145204', 160, 6.5), [bx, bz] = point('145204', 191, 16);
    const long = Math.hypot(bx - ax, bz - az), angle = Math.atan2(az - bz, bx - ax), n = 7;
    const v = P.vue('145204');
    for (let i = 0; i < n; i++) {
      const x = ax + (bx - ax) * (i + 0.5) / n, z = az + (bz - az) * (i + 0.5) / n, l = long / n;
      const cap = Math.atan2(x - v.x, v.z - z) * 180 / Math.PI, d = Math.hypot(x - v.x, z - v.z);
      P.objet('145204', cap, d, (A) => {
        for (const y of [0.2, 0.95]) A.box(l, 0.05, 0.05, 0, y, 0, noir);
        for (const sx of [-l / 2, l / 2]) A.box(0.07, 1.05, 0.07, sx, 0.52, 0, noir);
        for (const s of [-1, 1]) A.add(new T.BoxGeometry(Math.hypot(l, 0.75), 0.035, 0.035), noir, 0, 0.575, 0, 0, 0, s * Math.atan2(0.75, l));
      }, angle + cap * Math.PI / 180);
    }
    // 145204, à droite : terrasse en osier et porte-menu
    tables('145204', [[236, 12], [232, 14.5], [242, 13.5], [251, 11]], osier);
    P.objet('145204', 240, 9.2, (A) => {
      A.box(0.55, 1.15, 0.07, 0, 0.95, 0, noir); A.box(0.45, 0.8, 0.02, 0, 1.05, 0.05, creme);
      A.box(0.08, 0.4, 0.08, 0, 0.2, 0, noir); A.box(0.5, 0.04, 0.35, 0, 0.02, 0, noir);
    });
    // 145204 : voiture noire garée devant le Casino
    P.objet('145204', 201, 27, (A) => {
      A.box(4.3, 0.65, 1.8, 0, 0.68, 0, noir); A.box(2.3, 0.6, 1.7, -0.3, 1.3, 0, noir);
      A.box(2.0, 0.4, 1.72, -0.3, 1.33, 0, mat(0x55697a));
      for (const x of [-1.4, 1.4]) for (const z of [-0.85, 0.85]) A.add(new T.CylinderGeometry(0.34, 0.34, 0.25, 14), mat(0x111111), x, 0.34, z, 0, Math.PI / 2);
    });

    // 145232 : terrasse du Central Bar (chaises bleues), parasols blancs, moto, porte-menu et ardoise
    tables('145232', [[272, 8.5], [284, 7.6], [296, 7], [279, 10.5], [262, 12]], bleu);
    tables('145232', [[238, 15], [233, 17.5]], osier);
    for (const [cap, d] of [[263, 10], [274, 11]]) P.objet('145232', cap, d, (A) => {
      A.box(0.06, 2.4, 0.06, 0, 1.2, 0, noir); A.add(new T.ConeGeometry(1.15, 0.4, 8), toile, 0, 2.45, 0);
    });
    P.objet('145232', 260, 6.4, (A) => {
      for (const x of [-0.7, 0.7]) A.add(new T.TorusGeometry(0.28, 0.09, 8, 18), noir, x, 0.37, 0);
      A.box(0.9, 0.3, 0.26, 0, 0.6, 0, noir); A.box(0.5, 0.2, 0.3, 0.18, 0.84, 0, rouge); A.box(0.55, 0.1, 0.24, -0.35, 0.82, 0, mat(0x4a2e1c));
      A.add(new T.CylinderGeometry(0.035, 0.035, 0.85, 8), mat(0x999999), 0.6, 0.7, 0, 0, 0, 0.4); A.box(0.06, 0.05, 0.65, 0.43, 1.09, 0, noir);
    });
    P.objet('145232', 281, 6, (A, S) => {
      A.box(0.55, 1.5, 0.08, 0, 0.8, 0, rouge); A.box(0.43, 0.75, 0.02, 0, 0.85, 0.05, toile); A.box(0.6, 0.05, 0.4, 0, 0.03, 0, noir);
      enseigne(S, 'Le Central Bar', 0.5, 0.18, 0, 1.4, 0.06, '#8e1f26', '#ffffff');
    });
    P.objet('145232', 286, 5.4, (A, S) => {
      A.box(0.65, 1.0, 0.06, 0, 0.62, 0, bois); A.box(0.55, 0.88, 0.02, 0, 0.64, 0.04, noir);
      enseigne(S, 'Plat du jour', 0.5, 0.16, 0, 0.95, 0.06, '#1f2023', '#ffffff');
    });
    for (const [cap, d] of [[254, 9], [258, 9.6]]) P.objet('145232', cap, d, (A) => pot(A, 0, 0, 0.55));
  },
};
