// Points de vue de paul : captures 150254, 150324. Seul paul écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Dépôt et parking au nord de la prise de vue. Repères (e, n) en mètres depuis l'appareil (est, nord),
// déduits des pixels des deux photos (appareil à 2,5 m) : les distances sont estimées, à l'œil.
const H = '150254';

export default {
  captures: ['150254', '150324'],
  construire(P) {
    const T = P.THREE, mat = P.mat;
    const capDe = (e, n) => Math.atan2(e, n) * 180 / Math.PI;
    /** Objet au sol en (e, n) ; son axe x pointe vers l'azimut `axe` (degrés). */
    const poser = (e, n, axe, dessin) => P.objet(H, capDe(e, n), Math.hypot(e, n), dessin, (capDe(e, n) - axe + 90) * Math.PI / 180);
    /** Découpe [a, b] en tronçons qui suivent le terrain. */
    const ligne = (a, b, pas, fn) => {
      const dx = b[0] - a[0], dn = b[1] - a[1], L = Math.hypot(dx, dn), k = Math.max(1, Math.round(L / pas));
      for (let i = 0; i < k; i += 1) fn(a[0] + dx * (i + 0.5) / k, a[1] + dn * (i + 0.5) / k, capDe(dx, dn), L / k, i);
    };

    // sol du parking : enrobé gris, par dalles de 1,5 m qui suivent le terrain
    const y0 = P.pos(H, 0, 0)[1];
    P.objet(H, 0, 0, (A) => {
      const enrobe = mat(0x807e79, { roughness: 1 });
      const pt = (e, n) => [e, P.pos(H, capDe(e, n), Math.hypot(e, n))[1] - y0 + 0.035, -n];
      for (let e = -5.8; e < 9.4; e += 1.5) for (let n = 3; n < 40; n += 1.5) A.quad(pt(e, n), pt(e + 1.5, n), pt(e + 1.5, n + 1.5), pt(e, n + 1.5), enrobe);
    });

    // muret de béton à gauche : long côté dans l'axe, retour vers l'ouest au fond
    for (const [a, b] of [[[-6, 4], [-6, 12]], [[-6, 12], [-13.5, 13.5]]]) {
      ligne(a, b, 2, (e, n, axe, l) => poser(e, n, axe, (A) => {
        const beton = mat(0xaaa79e);
        A.box(l + 0.04, 1.5, 0.3, 0, 0.7, 0, beton); A.box(l + 0.04, 0.08, 0.36, 0, 1.47, 0, mat(0xbdbab0));
      }));
    }

    // voitures garées : [est, nord, azimut de la longueur, couleur]
    const voiture = (couleur) => (A) => {
      const c = mat(couleur, { metalness: 0.35, roughness: 0.45 }), noir = mat(0x151517), jante = mat(0x9a9ca0), vitre = mat(0x1c2630, { roughness: 0.2 });
      A.box(4.0, 0.55, 1.72, 0, 0.62, 0, c);
      A.box(2.25, 0.46, 1.6, -0.25, 1.12, 0, vitre); A.box(1.85, 0.08, 1.64, -0.32, 1.39, 0, c);
      for (const x of [-1.33, -0.35, 0.82]) A.box(0.09, 0.46, 1.64, x, 1.12, 0, c);
      for (const x of [-1.3, 1.3]) for (const z of [-0.8, 0.8]) {
        A.add(new T.CylinderGeometry(0.32, 0.32, 0.22, 12), noir, x, 0.32, z, 0, Math.PI / 2);
        A.add(new T.CylinderGeometry(0.17, 0.17, 0.24, 10), jante, x, 0.32, z, 0, Math.PI / 2);
      }
      for (const z of [-0.55, 0.55]) { A.box(0.04, 0.14, 0.34, 2.01, 0.68, z, mat(0xe8e6da)); A.box(0.04, 0.14, 0.3, -2.01, 0.68, z, mat(0x8e1f1c)); }
    };
    for (const [e, n, axe, col] of [
      [7.6, 11.2, 100, 0x1b1d33], // voiture sombre au premier plan à droite (visible sur les deux photos)
      [2.6, 22.5, 75, 0x9aa0a6], [2.9, 25.3, 75, 0x6f747a], [3.2, 28.1, 75, 0xc9ccd0], [3.5, 31, 75, 0x2a2d33],
      [9.8, 26.5, 100, 0x25272b], [10.2, 30, 100, 0x8d9298], [10.6, 33.5, 100, 0x1f3050],
    ]) poser(e, n, axe, voiture(col));

    // marquages blancs des places
    const trait = (a, b) => ligne(a, b, 1.2, (e, n, axe, l) => poser(e, n, axe, (A) => A.box(l, 0.02, 0.1, 0, 0.06, 0, mat(0xe4e2da))));
    for (let i = 0; i < 5; i += 1) trait([0.6, 14 + i * 2.8], [4.8, 15.1 + i * 2.8]);
    trait([0.6, 14], [0.6, 25.2]);
    for (let i = 0; i < 6; i += 1) trait([7.2, 14.5 + i * 3.4], [11.6, 13.8 + i * 3.4]);

    // sacs de gravats blancs le long de la haie
    for (const [e, n] of [[7.5, 14.8], [8.1, 15.9], [7.7, 17.1]]) poser(e, n, 10, (A) => {
      const toile = mat(0xdcd9cf);
      A.box(0.9, 0.85, 0.9, 0, 0.42, 0, toile);
      for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) A.box(0.08, 0.2, 0.08, x, 0.94, z, toile);
      A.box(0.7, 0.06, 0.7, 0, 0.86, 0, mat(0x77726a));
    });

    // chargeuse jaune au fond du dépôt
    poser(-10, 23, 80, (A) => {
      const jaune = mat(0xd9a114), noir = mat(0x17171a), vitre = mat(0x27313a, { roughness: 0.2 });
      for (const x of [-1.2, 1.2]) for (const z of [-0.95, 0.95]) A.add(new T.CylinderGeometry(0.65, 0.65, 0.45, 14), noir, x, 0.65, z, 0, Math.PI / 2);
      A.box(3.4, 0.7, 1.3, 0, 1.1, 0, jaune); A.box(1.3, 0.55, 1.35, -1.15, 1.7, 0, jaune);
      A.box(1.15, 1.2, 1.25, 0.05, 2.05, 0, vitre);
      for (const x of [-0.52, 0.62]) for (const z of [-0.62, 0.62]) A.box(0.09, 1.25, 0.09, x, 2.05, z, noir);
      A.box(1.4, 0.14, 1.5, 0.05, 2.74, 0, jaune);
      for (const z of [-0.5, 0.5]) A.box(1.5, 0.16, 0.16, 2.1, 0.95, z, jaune, 0);
      A.box(0.5, 0.75, 2.3, 3.0, 0.55, 0, mat(0x55524c));
    });

    // plaque ronde dans le sol, au premier plan de 150324
    P.objet('150324', 71, 4.3, (A) => {
      A.add(new T.CylinderGeometry(0.55, 0.55, 0.03, 16), mat(0xb4afa2), 0, 0.04, 0);
      A.add(new T.CylinderGeometry(0.34, 0.34, 0.04, 16), mat(0x4d4a46), 0, 0.05, 0);
    });

    // haie haute et dense qui borde le parking à l'est, herbes folles au pied
    ligne([10, 4], [15, 45], 2.1, (e, n, axe, l, i) => poser(e, n, axe, (A) => {
      const verts = [mat(0x33502a, { roughness: 1, emissive: 0x16240f }), mat(0x3f6131, { roughness: 1, emissive: 0x1c2b13 }), mat(0x2a4424, { roughness: 1, emissive: 0x121e0d })];
      const touffe = (r, x, y, z, m, sy = 1) => { const g = new T.IcosahedronGeometry(r, 0); g.scale(1, sy, 1); A.add(g, verts[m % 3], x, y, z, i + x); };
      touffe(1.5, 0, 1.3, 0, i, 1.1); touffe(1.25, 0.7, 2.7, 0.3, i + 1); touffe(1.05, -0.6, 3.3, -0.2, i + 2);
      touffe(0.7, 0.2, 4.2 + (i % 3) * 0.35, 0, i, 1.3);
      for (let k = -2; k <= 2; k += 1) A.add(new T.ConeGeometry(0.28, 0.6 + ((i + k + 4) % 3) * 0.15, 5), mat(0x5d7a33), k * 0.42, 0.3, k % 2 ? 1.5 : -1.5);
    }));
  },
};
