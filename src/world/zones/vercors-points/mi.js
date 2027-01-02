// Points de vue de mi : captures 152225, 152219. Seul mi écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Positions en mètres monde, estimées à l’œil depuis les deux photos (imp. de Meillarot).
export default {
  captures: ['152225', '152219'],
  construire(P) {
    const H = '152219', v = P.vue(H);
    const vers = (x, z) => [Math.atan2(x - v.x, v.z - z) * 180 / Math.PI, Math.hypot(x - v.x, z - v.z)];
    // groupe non tourné, posé en (x, z) ; dy(x, z) = dénivelé par rapport à ce point
    const lieu = (x, z, dessin) => {
      const [cap, d] = vers(x, z), y0 = P.pos(H, cap, d)[1];
      const dy = (px, pz) => P.pos(H, ...vers(px, pz))[1] - y0;
      P.objet(H, cap, d, (A, S, o) => dessin(A, S, o, (px, py, pz) => [px - x, py + dy(px, pz), pz - z]), cap * Math.PI / 180);
    };
    /** Tronçons de 1,5 m au plus de a à b. f(centre x, centre z, rotation, longueur) */
    const long = (a, b, f) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 1.5), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; f(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, ry, l / n); }
    };
    const hasard = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };

    lieu(181.5, -408, (A, S, { mat }, w) => {
      const T = P.THREE, pierre = mat(0x9d978b);
      const bloc = (l, h, p, m, x, y, z, ry = 0) => A.add(new T.BoxGeometry(l, h, p), m, ...w(x, y, z), ry);
      const boule = (r, m, x, y, z) => A.add(new T.IcosahedronGeometry(r, 0), m, ...w(x, y, z));
      // prolongement nord du mur du cimetière, jusqu’au lampadaire
      for (const [a, b, c] of [[[180.5, -400.5], [182, -410.5], 0xb9a48c], [[182, -410.5], [182.8, -414.6], 0xa7a295]]) {
        long(a, b, (x, z, ry, l) => { bloc(l + 0.06, 3.2, 0.35, mat(c), x, 1.3, z, ry); bloc(l + 0.06, 0.12, 0.46, pierre, x, 2.96, z, ry); });
      }
      // croix de pierre qui dépassent, et croix rouillée au-dessus de la porte
      for (const [x, z, y, c] of [[180.6, -406, 3.45, 0xb9b3a6], [181.2, -408.2, 3.3, 0xb9b3a6], [179.6, -418.4, 3.5, 0x8a4a2c]]) {
        bloc(0.1, 0.55, 0.1, mat(c), x, y, z); bloc(0.1, 0.09, 0.36, mat(c), x, y + 0.08, z);
      }
      bloc(0.14, 0.65, 0.4, mat(0xe4e2da), 181, 0.33, -401.5); // coffret électrique
      // massifs au pied du mur, dont un arbuste à fleurs blanches
      const verts = [mat(0x3f6b2a), mat(0x55803a)];
      for (let i = 0; i < 16; i++) {
        const t = i / 15, x = 181.9 + t * 1.4 + hasard(i) * 0.4, z = -404 - t * 5.2;
        boule(0.5 + hasard(i + 7) * 0.35, verts[i % 2], x, 0.45 + hasard(i + 3) * 0.3, z);
      }
      for (let i = 0; i < 7; i++) boule(0.55, verts[1], 182.9 + hasard(i) * 0.5, 0.5 + hasard(i + 1) * 0.8, -410.3 - hasard(i + 2) * 1.2);
      for (let i = 0; i < 60; i++) boule(0.07, mat(0xf2f1e8), 183.3 + hasard(i) * 0.5, 0.35 + hasard(i + 60) * 1.3, -410 - hasard(i + 120) * 1.8);
    });

    // grillage au-dessus de la benne et son panneau (la benne et le mur sud sont dans le relevé D2)
    const rot = 2.2 - Math.PI / 2, bx = 187.6, bz = -417.9;
    const [cb, db] = vers(bx, bz);
    P.objet(H, cb, db, (A, S, { mat, enseigne }) => {
      const gris = mat(0xd9dcd6), B = (l, h, p, x, y, z) => A.box(l, h, p, x, y, z, gris);
      for (const z of [-0.7, 0.7]) {
        for (let x = -1.15; x <= 1.16; x += 0.23) B(0.025, 0.6, 0.025, x, 1.4, z);
        for (const y of [1.4, 1.7]) B(2.34, 0.035, 0.035, 0, y, z);
      }
      for (const x of [-1.15, 1.15]) {
        for (let z = -0.47; z < 0.5; z += 0.23) B(0.025, 0.6, 0.025, x, 1.4, z);
        for (const y of [1.4, 1.7]) B(0.035, 0.035, 1.4, x, y, 0);
      }
      enseigne(S, 'DÉCHETS VERTS UNIQUEMENT', 1.7, 0.32, 0, 0.91, 0.775, '#1f5a32', '#ffffff');
    }, rot + cb * Math.PI / 180);

    // îlot : haie taillée sur muret, entre l’impasse et la rue
    lieu(190.5, -395.5, (A, S, { mat }, w) => {
      const T = P.THREE;
      long([192, -396.8], [187.6, -393.8], (x, z, ry, l) => {
        A.add(new T.BoxGeometry(l + 0.05, 0.35, 2.1), mat(0x8f887a), ...w(x, 0.17, z), ry);
        A.add(new T.BoxGeometry(l + 0.05, 1.9, 1.8), mat(0x34592a), ...w(x, 1.3, z), ry);
      });
      for (let i = 0; i < 9; i++) A.add(new T.IcosahedronGeometry(0.75, 0), mat(0x4a7434), ...w(188 + hasard(i) * 1.6, 1.9 + hasard(i + 9) * 0.9, -394.2 - hasard(i + 18)));
    });

    // grands épicéas serrés derrière les voitures garées
    lieu(199, -399.5, (A, S, { mat }, w) => {
      const T = P.THREE, verts = [mat(0x233d22), mat(0x2f4d28)];
      [[203.2, -403, 9], [201.8, -400.4, 11], [199.6, -399.6, 9.5], [197.4, -398.8, 10.5], [195.6, -397.2, 8], [204.6, -399.6, 8]].forEach(([x, z, h], i) => {
        for (let k = 0; k < 4; k++) A.add(new T.ConeGeometry((2.1 - k * 0.4) * h / 10, h * 0.36, 8), verts[(i + k) % 2], ...w(x, h * (0.2 + k * 0.21), z));
      });
    });

  },
};
