// Points de vue de mo : captures 152255, 152259. Seul mo écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Sol gravillonné, suite de la clôture, herbes au pied, voitures derrière, deux bornes noires, grille.
// Positions estimées à l'œil sur les photos (quelques mètres près), calées sur la clôture de Ty (reels.json).
const A0 = [246.8, -461.5], B0 = [237, -447.2], C0 = [230.2, -437.3]; // portail, fin posée par Ty, fin vue sur 152259
const GRAVIER = [[229, -469], [246, -462.5], [236.7, -447.4], [230, -437.6], [222, -431], [214.5, -439], [219, -455], [222, -466]];
const dedans = (x, z) => GRAVIER.reduce((d, [xi, zi], i) => {
  const [xj, zj] = GRAVIER[(i + GRAVIER.length - 1) % GRAVIER.length];
  return (zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi ? !d : d;
}, false);

export default {
  captures: ['152255', '152259'],
  construire(P) {
    const v = P.vue('152255');
    const sol = (x, z) => P.pos('152255', Math.atan2(x - v.x, v.z - z) * 180 / Math.PI, Math.hypot(x - v.x, z - v.z))[1];
    // Origine au pied de la prise de vue, sans rotation : x = Est, z = Sud.
    P.objet('152255', 0, 0, (A, S, { mat }) => {
      const y0 = sol(v.x, v.z), L = (x, z, h = 0) => [x - v.x, sol(x, z) + h - y0, z - v.z];
      const gris = [mat(0x8b857b), mat(0x8a847a), mat(0x8d877d)];
      let n = 0;
      for (let x = 214; x < 247; x++) for (let z = -469; z < -431; z++) {
        if (!dedans(x + 0.5, z + 0.5)) continue;
        A.quad(L(x, z, 0.02), L(x, z + 1, 0.02), L(x + 1, z + 1, 0.02), L(x + 1, z, 0.02), gris[(n++ * 7) % 3]);
      }
      // Axe de la clôture : u le long, e vers l'arrière (côté parking).
      const axe = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
        return { l, ry: -Math.atan2(uz, ux), at: (u, e = 0) => [a[0] + ux * u + uz * e, a[1] + uz * u - ux * e] }; };
      const beton = mat(0x8f918e), couvre = mat(0xa3a5a1), noir = mat(0x1f2022);
      const suite = axe(B0, C0);
      for (let u = 0; u < suite.l; u += 1) {
        const [x, z] = suite.at(u + 0.5), p = L(x, z);
        A.box(1.02, 1.9, 0.18, p[0], p[1] + 0.95, p[2], beton, suite.ry);
        A.box(1.02, 0.07, 0.24, p[0], p[1] + 1.93, p[2], couvre, suite.ry);
      }
      const tout = axe(A0, C0);
      // Herbes hautes et jeunes pousses, devant la clôture.
      const verts = [mat(0x4d6b2f), mat(0x5f7d36), mat(0x3f5c2a)];
      for (let i = 0, u = 0.4; u < tout.l; i++, u += 0.3) {
        const [x, z] = tout.at(u, -0.5 - (i % 3) * 0.3), p = L(x, z), h = 0.5 + ((i * 7) % 5) * 0.2 + (i % 11 === 0 ? 0.6 : 0);
        for (let k = 0; k < 5; k++) {
          const a = k * 1.26 + i, dx = Math.cos(a) * 0.45, dz = Math.sin(a) * 0.45, c = verts[(i + k) % 3];
          A.tri([[p[0] - 0.22, p[1], p[2]], [p[0] + 0.22, p[1], p[2]], [p[0] + dx, p[1] + h, p[2] + dz]], c);
          A.tri([[p[0] + 0.22, p[1], p[2]], [p[0] - 0.22, p[1], p[2]], [p[0] + dx, p[1] + h, p[2] + dz]], c);
          A.tri([[p[0], p[1], p[2] - 0.22], [p[0], p[1], p[2] + 0.22], [p[0] - dz, p[1] + h * 0.8, p[2] + dx]], c);
          A.tri([[p[0], p[1], p[2] + 0.22], [p[0], p[1], p[2] - 0.22], [p[0] - dz, p[1] + h * 0.8, p[2] + dx]], c);
        }
      }
      // Deux bornes noires dépassant de la clôture.
      for (const u of [13.5, 17]) { const [x, z] = tout.at(u, -0.2), p = L(x, z);
        A.box(0.1, 2.3, 0.1, p[0], p[1] + 1.15, p[2], noir); A.box(0.28, 0.6, 0.22, p[0], p[1] + 2.5, p[2], noir, tout.ry); }
      // Voitures blanches garées derrière, seuls les toits dépassent.
      const blanc = mat(0xdfe2e4), vitre = mat(0x33404a);
      for (const u of [6, 9, 14.5, 20]) {
        const [x, z] = tout.at(u, 3.2), p = L(x, z), [wx, wz] = tout.at(u); p[1] = Math.max(p[1], sol(wx, wz) - y0) + 0.35; // toits visibles comme sur la photo
        const ry = tout.ry + Math.PI / 2;
        A.box(4.2, 0.8, 1.8, p[0], p[1] + 0.75, p[2], blanc, ry);
        A.box(2.4, 0.55, 1.72, p[0], p[1] + 1.42, p[2], vitre, ry);
        A.box(2.2, 0.14, 1.76, p[0], p[1] + 1.76, p[2], blanc, ry);
      }
    });
    // Grille d'évacuation dans le gravier.
    P.objet('152255', 114, 7, (A, S, { mat }) => {
      A.box(1.1, 0.02, 0.7, 0, 0.06, 0, mat(0x4a3b30));
      for (let i = 0; i < 7; i++) A.box(0.06, 0.02, 0.62, -0.42 + i * 0.14, 0.08, 0, mat(0x1c1a18));
    });
  },
};
