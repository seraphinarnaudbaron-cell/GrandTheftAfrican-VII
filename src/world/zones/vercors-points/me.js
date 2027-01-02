// Points de vue de me : captures 152236, 152231. Seul me écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
export default {
  captures: ["152236", "152231"],
  construire(P) {
    const H = '152236';
    // Bande au sol qui suit le relief : points [cap, distance] comptés depuis la prise de vue
    const origine = () => P.pos(H, 0, 0);
    P.objet(H, 0, 0, (A, S, { mat }) => {
      const o = origine(), nc = 10, nd = 8, g = new P.THREE.PlaneGeometry(1, 1, nc, nd), p = g.attributes.position;
      for (let j = 0; j <= nd; j++) for (let i = 0; i <= nc; i++) {
        const q = P.pos(H, 45 + 130 * i / nc, 3 + (45 + 130 * i / nc > 140 ? 7 : 13) * j / nd, 0.05), k = j * (nc + 1) + i;
        p.setXYZ(k, q[0] - o[0], q[1] - o[1], q[2] - o[2]);
      }
      g.computeVertexNormals();
      A.add(g, mat(0x77756f), 0, 0, 0);
    });
    // Panneau bleu à l'entrée de l'allée (visible sur les deux photos)
    P.objet(H, 101, 19, (A, S, { mat, enseigne }) => {
      for (const x of [-0.45, 0.45]) A.box(0.08, 2.7, 0.08, x, 1.35, 0, mat(0x666a6e));
      enseigne(S, 'ACCUEIL', 1.0, 2.0, 0, 1.65, 0.06, '#1d55a8', '#ffffff');
    });
    // Voiture vert foncé garée au milieu du parking
    P.objet(H, 96, 12.7, (A, S, { mat, VITRE }) => {
      const vert = mat(0x1f3b30), noir = mat(0x151515);
      S.position.y += 0.15; A.box(1.75, 0.65, 4.1, 0, 0.67, 0, vert);
      A.box(1.6, 0.55, 2.2, 0, 1.27, 0.2, VITRE());
      A.box(1.64, 0.08, 1.9, 0, 1.58, 0.3, vert);
      for (const x of [-0.82, 0.82]) for (const z of [-1.35, 1.35]) A.box(0.22, 0.6, 0.6, x, 0.3, z, noir);
    }, 0.25);
    // Muret en pierres devant le bâtiment, puis rambardes de la rampe
    for (const cap of [52, 58, 64, 70]) P.objet(H, cap, 31, (A, S, { mat }) => {
      A.box(3.3, 0.9, 0.5, 0, 0.45, 0, mat(0x8a857b));
      A.box(3.3, 0.1, 0.6, 0, 0.95, 0, mat(0x9b968c));
    });
    for (const cap of [76, 81, 86]) P.objet(H, cap, 30, (A, S, { mat }) => {
      const m = mat(0x9aa0a5);
      for (const y of [0.55, 1.05]) A.box(2.7, 0.06, 0.06, 0, y, 0, m);
      for (const x of [-1.3, 0, 1.3]) A.box(0.06, 1.05, 0.06, x, 0.52, 0, m);
    });
    // Lampadaire devant l'aile du bâtiment
    P.objet(H, 80, 29, (A, S, { mat }) => {
      A.box(0.12, 7.5, 0.12, 0, 3.75, 0, mat(0x55595d));
      A.box(0.6, 0.14, 0.25, 0.2, 7.5, 0, mat(0x3a3d40));
    });
    // Rideau dense d'épicéas derrière les voitures (les troncs nus laissaient voir au travers)
    [[118, 13], [126, 12], [134, 11.5], [142, 11], [150, 11], [158, 11.5], [166, 12], [174, 13]].forEach(([cap, d], n) => {
      P.objet('152231', cap, d, (A, S, { mat }) => {
        const verts = [mat(0x274a22), mat(0x35592a)], h = 5.5 + (n % 3) * 0.8;
        for (let i = 0; i < 4; i++) {
          const r = 1.55 - i * 0.28;
          A.add(new P.THREE.ConeGeometry(r, h * 0.4, 7), verts[(n + i) % 2], 0, h * (0.2 + i * 0.2), 0);
        }
      });
    });
  },
};
