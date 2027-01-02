// Points de vue de ky : captures 151817, 151822. Seul ky écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Caps et distances estimés sur les photos (non mesurés).
const H = '151817';
// Bords de l'îlot vus sur 151817 : [cap, distance], de l'avant vers la pointe.
const BORD_G = [[339, 6.3], [351.5, 10], [4, 15], [14, 21]];
const BORD_D = [[40.7, 6], [28, 12.3], [19, 21], [14, 21]];

// Bordure de pierre et herbe de l'îlot, en petits morceaux qui suivent chacun le sol.
function ilot(P) {
  P.objet(H, 9, 10, (A, S, { mat }) => {
    const o = P.pos(H, 9, 10), pierre = mat(0xa9a59c), herbe = mat(0x55702f), fonte = mat(0x5b5d5e);
    const loc = (x, z, h) => [x - o[0], P.pos(H, Math.atan2(x - P.vue(H).x, P.vue(H).z - z) * 180 / Math.PI, Math.hypot(x - P.vue(H).x, z - P.vue(H).z))[1] + h - o[1], z - o[2]];
    const xz = ([c, d]) => { const p = P.pos(H, c, d); return [p[0], p[2]]; };
    const melange = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    // point d'un bord à la fraction u (0 à 1) de sa longueur en segments
    const le = (bord, u) => { const k = Math.min(bord.length - 2, Math.floor(u * (bord.length - 1))); return melange(xz(bord[k]), xz(bord[k + 1]), u * (bord.length - 1) - k); };
    const morceau = (a, b, l, h, y, m) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], p = loc((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y);
      A.box(Math.hypot(dx, dz) + 0.04, h, l, p[0], p[1], p[2], m, Math.atan2(-dz, dx));
    };
    const N = 24, K = 6;
    for (let i = 0; i < N; i += 1) {
      for (const bord of [BORD_G, BORD_D]) morceau(le(bord, i / N), le(bord, (i + 1) / N), 0.18, 0.18, 0.08, pierre);
      const g = le(BORD_G, (i + 0.5) / N), d = le(BORD_D, (i + 0.5) / N), L = Math.hypot(d[0] - g[0], d[1] - g[1]);
      for (let j = 0; j < K; j += 1) {
        const a = melange(g, d, j / K), b = melange(g, d, (j + 1) / K);
        if (L > 0.3) morceau(a, b, 1, 0.08, 0.05, herbe);
      }
    }
    morceau(le(BORD_G, 0), le(BORD_D, 0), 0.18, 0.18, 0.08, pierre);
    const [rx, rz] = xz([356, 6]), r = loc(rx, rz, 0.11);
    A.add(new P.THREE.CylinderGeometry(0.42, 0.42, 0.04, 14), fonte, r[0], r[1], r[2]);
  }, 9 * Math.PI / 180); // annule la rotation : repère du groupe aligné sur le monde
}

export default {
  captures: ['151817', '151822'],
  construire(P) {
    ilot(P);
    // Panneau directionnel en flèche « Croix Margot » (parking gratuit)
    P.objet(H, 17, 5, (A, S, { mat, enseigne }) => {
      A.box(0.09, 3.4, 0.09, 0, 1.7, 0, mat(0x8a8d90));
      enseigne(S, 'Croix Margot  P', 1.2, 0.26, -0.45, 3.08, 0.07, '#f4f4f0', '#1c2a5a');
      enseigne(S, 'GRATUIT', 1.2, 0.14, -0.45, 2.88, 0.07, '#f4f4f0', '#1c2a5a');
    });
    // Lampadaire à deux lanternes, avec son motif métallique
    P.objet(H, 24.5, 12.6, (A, S, { mat }) => {
      const fer = mat(0x2f3438), verre = mat(0xe8e4d0);
      A.box(0.14, 6.4, 0.14, 0, 3.2, 0, fer);
      A.box(1.5, 0.07, 0.07, 0, 6.2, 0, fer);
      for (const x of [-0.75, 0.75]) {
        A.add(new P.THREE.CylinderGeometry(0.22, 0.12, 0.3, 8), verre, x, 5.98, 0);
        A.add(new P.THREE.ConeGeometry(0.3, 0.18, 8), fer, x, 6.22, 0);
      }
      for (let i = 0; i < 6; i += 1) A.box(0.45 - 0.04 * i, 0.04, 0.03, 0.28, 4.4 + 0.2 * i, 0, mat(0x9aa0a6));
    });
    // Panneau triangulaire de danger, à droite de la rue
    P.objet(H, 47, 16, (A, S, { mat }) => {
      A.box(0.07, 2.2, 0.07, 0, 1.1, 0, mat(0x8a8d90));
      A.add(new P.THREE.CylinderGeometry(0.48, 0.48, 0.04, 3), mat(0xc0262b), 0, 2.3, 0.05, 0, -Math.PI / 2);
      A.add(new P.THREE.CylinderGeometry(0.33, 0.33, 0.04, 3), mat(0xf4f4f0), 0, 2.3, 0.07, 0, -Math.PI / 2);
    });
    // Panneau d'information en bois avec petit toit, au bord du parking d'en face (151822)
    P.objet('151822', 63, 20, (A, S, { mat }) => {
      const bois = mat(0x6e4a2c);
      for (const x of [-1, 1]) A.box(0.12, 2.3, 0.12, x, 1.15, 0, bois);
      A.box(1.9, 1.1, 0.06, 0, 1.45, 0, bois);
      A.box(1.65, 0.9, 0.02, 0, 1.45, 0.045, mat(0xe9e2c8));
      A.box(2.5, 0.12, 0.6, 0, 2.38, 0, mat(0x7c3f2a));
    });
  },
};
