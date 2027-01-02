// Points de vue de lili : captures 150353, 150358. Seul lili écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Chemin de la Bessia : portail vert et ses piliers, haie, clôtures grillagées, voitures garées, poteaux, câbles, hautes herbes.
// Positions estimées à l'œil sur les deux photos (cap, distance), pas mesurées.
export default {
  captures: ['150353', '150358'],
  construire(P) {
    // Un seul groupe par ensemble ; q(cap, dist, haut) = point vu depuis la capture, dans le repère du groupe.
    const ensemble = (h, c0, d0, dessin) => P.objet(h, c0, d0, (A, S, o) => {
      const O = P.pos(h, c0, d0), t = -c0 * Math.PI / 180;
      const q = (cap, dist, haut = 0) => {
        const w = P.pos(h, cap, dist, haut), dx = w[0] - O[0], dz = w[2] - O[2];
        return [dx * Math.cos(t) - dz * Math.sin(t), w[1] - O[1], dx * Math.sin(t) + dz * Math.cos(t)];
      };
      const entre = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
      const angle = (a, b) => Math.atan2(a[2] - b[2], b[0] - a[0]);
      const monte = (p, y) => [p[0], p[1] + y, p[2]];
      const grillage = (a, b, haut, c = 0x5d666b) => {
        const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / 2.5));
        for (let i = 0; i <= n; i++) { const p = entre(a, b, i / n); A.box(0.06, haut, 0.06, p[0], p[1] + haut / 2, p[2], o.mat(c)); }
        for (const k of [0.12, 0.55, 0.98]) o.cable(A, monte(a, haut * k), monte(b, haut * k), 0.014, c);
        const m = Math.round(L / 0.35);
        for (let i = 1; i < m; i++) { const p = entre(a, b, i / m); o.cable(A, monte(p, haut * 0.12), monte(p, haut * 0.98), 0.006, c); }
      };
      dessin(A, o, { q, entre, angle, monte, grillage });
    });

    // Portail, piliers et haie (150358).
    ensemble('150358', 155, 8, (A, o, { q, entre, angle, monte, grillage }) => {
      const droit = q(169, 7.2), gauche = q(142, 9.9), ry = angle(gauche, droit);
      for (const p of [droit, gauche]) {
        A.box(0.42, 1.75, 0.42, p[0], p[1] + 0.87, p[2], o.mat(0xb8b1a3), ry);
        A.box(0.54, 0.1, 0.54, p[0], p[1] + 1.8, p[2], o.mat(0xd2ccc0), ry);
      }
      const vert = o.mat(0x1f4d3a);
      for (const y of [0.22, 1.05, 1.42]) o.cable(A, monte(gauche, y), monte(droit, y), 0.035, 0x1f4d3a);
      for (let i = 1; i < 30; i++) { const p = entre(gauche, droit, i / 30); A.box(0.035, 1.25, 0.035, p[0], p[1] + 0.82, p[2], vert); }
      grillage(droit, q(184, 6.6), 1.35, 0x2c4a3c);
      const debut = q(140, 11), coin = q(133, 13);
      grillage(gauche, coin, 1.25, 0x2c4a3c);
      const fin = q(122, 24);
      for (let i = 0; i < 16; i++) {
        const p = entre(coin, fin, (i + 0.5) / 16), l = Math.hypot(fin[0] - coin[0], fin[2] - coin[2]) / 16 + 0.08;
        A.box(l, 1.75 + (i % 3) * 0.05, 0.9, p[0], p[1] + 0.87, p[2], o.mat(i % 2 ? 0x2f5a27 : 0x376630), angle(coin, fin));
      }
    });

    // Clôture du parking, voitures garées, poteaux et câbles (150353).
    ensemble('150353', 65, 22, (A, o, { q, angle, monte, grillage }) => {
      const a = q(19, 20.5), b = q(58, 12.8), c = q(98, 15.7), d = q(112, 30);
      grillage(a, b, 2); grillage(b, c, 2); grillage(c, d, 2);
      const teintes = [0x2b2e33, 0xd9dadb, 0x8d9298, 0xe8e8e6, 0x34383f, 0xb9bdc2, 0x50565e];
      [34, 43, 52, 61, 69, 77, 86].forEach((cap, i) => {
        const p = q(cap, 23), ry = angle(q(cap, 21), q(cap, 25)) + 0.6, peint = o.mat(teintes[i]);
        const bloc = (l, h, w, x, y, z, m) => A.box(l, h, w, p[0] + x * Math.cos(ry) + z * Math.sin(ry), p[1] + y, p[2] - x * Math.sin(ry) + z * Math.cos(ry), m, ry);
        bloc(4, 0.6, 1.75, 0, 0.65, 0, peint); bloc(2.1, 0.55, 1.62, -0.25, 1.22, 0, o.mat(0x3f5566)); bloc(1.7, 0.08, 1.66, -0.3, 1.53, 0, peint);
        for (const x of [-1.3, 1.3]) for (const z of [-0.8, 0.8]) bloc(0.62, 0.62, 0.24, x, 0.31, z, o.mat(0x141414));
      });
      for (const [cap, dist] of [[55, 30], [71, 34]]) {
        const p = q(cap, dist);
        A.box(0.12, 6, 0.12, p[0], p[1] + 3, p[2], o.mat(0x4a4f53)); A.box(0.5, 0.14, 0.25, p[0], p[1] + 6, p[2], o.mat(0x33373a));
      }
      for (const y of [5.6, 6.1]) o.cable(A, q(84, 16, y), q(115, 34, y), 0.015);
      const poteau = q(115, 34); A.box(0.22, 6.4, 0.22, poteau[0], poteau[1] + 3.2, poteau[2], o.mat(0x6b5540));
    });

    // Hautes herbes entre le chemin et la clôture : brins en cônes à trois faces, tirage fixe.
    ensemble('150353', 70, 8, (A, o, { q }) => {
      let g = 7; const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
      const teintes = [0x6f8f34, 0x86a042, 0xa3a861];
      for (let i = 0; i < 260; i++) {
        const p = q(30 + alea() * 70, 3.5 + alea() * 8.5), h = 0.25 + alea() * 0.45;
        for (let j = 0; j < 3; j++) A.add(new o.THREE.ConeGeometry(0.025, h, 3), o.mat(teintes[(i + j) % 3]), p[0] + (j - 1) * 0.09, p[1] + h / 2, p[2] + (alea() - 0.5) * 0.15, 0, 0, (j - 1) * 0.25);
      }
    });
  },
};
