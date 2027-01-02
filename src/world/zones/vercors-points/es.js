// Points de vue de es : captures 151142, 151138. Seul es écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
const H = '151138';

export default {
  captures: ['151142', '151138'],
  construire(P) {
    // Un seul groupe aligné sur les axes du monde (peu d'appels de rendu) ; loc() donne une position relative à son origine.
    const c0 = 160, d0 = 10;
    P.objet(H, c0, d0, (A, S, { mat }) => {
      const O = P.pos(H, c0, d0);
      const loc = (cap, d, haut = 0) => { const p = P.pos(H, cap, d, haut); return [p[0] - O[0], p[1] - O[1], p[2] - O[2]]; };
      const boule = (cap, d, haut, r, coul, ey = 1) => {
        const g = new P.THREE.IcosahedronGeometry(r, 0); g.scale(1, ey, 1);
        A.add(g, mat(coul), ...loc(cap, d, haut));
      };
      // Tas de bûches contre la maison (deux photos) : rondins en pyramide, bouts visibles.
      for (let rang = 0; rang < 4; rang++) for (let i = 0; i < 9 - rang * 2; i++) {
        const [x, y, z] = loc(152, 12.6, 0.13 + rang * 0.22), t = (i - (8 - rang * 2) / 2) * 0.25;
        A.add(new P.THREE.CylinderGeometry(0.12, 0.12, 0.8, 7), mat((i + rang) % 2 ? 0x9a7044 : 0xb08455), x + t * 0.45, y, z + t * 0.89, -2.04, 0, Math.PI / 2);
      }
      // Chemin de gravier qui descend de la route vers le jardin (151138).
      const trace = [[226, 4.5], [214, 6], [204, 8.5], [197, 11], [192, 14], [188, 17]].map(([c, d]) => loc(c, d, 0.05));
      for (let i = 1; i < trace.length; i++) {
        const a = trace[i - 1], b = trace[i];
        for (let k = 0; k < 6; k++) {
          const f = k / 6, p = [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * f);
          A.add(new P.THREE.CylinderGeometry(1.1, 1.1, 0.04, 9), mat(0xb3a993), p[0], p[1] + (k % 2) * 0.004, p[2]);
        }
      }
      // Petit coffre vert au bord du chemin (151138).
      const [bx, by, bz] = loc(211, 6);
      A.box(0.07, 0.6, 0.07, bx, by + 0.3, bz, mat(0x55524c));
      A.box(0.34, 0.4, 0.24, bx, by + 0.75, bz, mat(0x2f6b4f), -0.5);
      // Coquelicots dans le talus.
      for (const [c, d] of [[165, 7], [168, 7.3], [172, 6.8], [200, 6.2], [203, 6.6]]) {
        for (let i = 0; i < 4; i++) boule(c + i * 0.8, d + (i % 2) * 0.3, 0.3 + (i % 3) * 0.05, 0.07, 0xcc3322);
        boule(c + 1, d, 0.1, 0.25, 0x4f7a35);
      }
      // Poteau électrique, lampadaire sur son bras et fils (151142).
      const [px, py, pz] = loc(130.5, 14);
      A.add(new P.THREE.CylinderGeometry(0.11, 0.16, 8.5, 8), mat(0x6e5842), px, py + 4.25, pz);
      const [lx, , lz] = loc(118, 13.6);
      const long = Math.hypot(lx - px, lz - pz), ry = Math.atan2(-(lz - pz), lx - px);
      A.box(long, 0.07, 0.07, (px + lx) / 2, py + 6.9, (pz + lz) / 2, mat(0x8a8d90), ry);
      A.box(0.6, 0.18, 0.3, lx, py + 6.82, lz, mat(0x9a9da0), ry);
      for (const [cap, d, haut] of [[75, 16, 6.8], [128.4, 40, 7.2], [175, 18, 6.2]]) {
        const [x, y, z] = loc(cap, d, haut), a = [px, py + 8.2, pz], v = [x - a[0], y - a[1], z - a[2]];
        const g = new P.THREE.BoxGeometry(0.025, 0.025, Math.hypot(...v));
        g.lookAt(new P.THREE.Vector3(...v));
        A.add(g, mat(0x222222), a[0] + v[0] / 2, a[1] + v[1] / 2, a[2] + v[2] / 2);
      }
      // Haie et massifs le long du côté gauche de la route (151142).
      for (let i = 0; i < 16; i++) {
        const cap = 72 + i * 2.2, d = 13 - i * 0.45;
        boule(cap, d, 0.6, 0.75 + (i % 3) * 0.1, i % 3 ? 0x3f6b2e : 0x56803a, 1.2);
      }
    }, c0 * Math.PI / 180);
  },
};
