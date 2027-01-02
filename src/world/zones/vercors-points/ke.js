// Points de vue de ke : captures 151925, 151931. Seul ke écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Muret blanc, clôture en bois et haie : points [cap, distance] mesurés depuis 151925 et 151931 (même point de prise de vue).
const LIMITE = [[266, 12.8], [290, 9], [316, 7.4], [342, 7.2], [0, 9], [11, 11.2], [17, 14]];
const xz = ([cap, d]) => [Math.sin(cap * Math.PI / 180) * d, -Math.cos(cap * Math.PI / 180) * d];

export default {
  captures: ['151925', '151931'],
  construire(P) {
    const H = '151931';
    for (let i = 1; i < LIMITE.length; i += 1) {
      const [ax, az] = xz(LIMITE[i - 1]), [bx, bz] = xz(LIMITE[i]);
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, long = Math.hypot(bx - ax, bz - az);
      const cap = Math.atan2(mx, -mz) * 180 / Math.PI;
      const ry = Math.atan2(-(bz - az), bx - ax);
      // côté de la haie : à l’opposé de la prise de vue
      const s = Math.sin(ry) * mx + Math.cos(ry) * mz > 0 ? 1 : -1;
      P.objet(H, cap, Math.hypot(mx, mz), (A, S, { mat }) => {
        const bois = mat(0x6b5a45);
        A.box(long + 0.05, 0.7, 0.22, 0, 0.02, 0, mat(0xdcd8cc));
        for (let x = -long / 2; x < long / 2; x += 1.3) A.box(0.11, 0.6, 0.11, x, 0.62, 0, bois);
        A.box(long, 0.09, 0.05, 0, 0.82, 0, bois);
        A.box(long, 0.09, 0.05, 0, 0.56, 0, bois);
        A.box(long + 0.35, 2.05, 0.7, 0, 1.02, s * 0.55, mat(0x4f6b2a));
      }, ry + cap * Math.PI / 180);
    }
    // pilier blanc et boîte aux lettres au bout ouest
    P.objet('151925', 266, 12.9, (A, S, { mat }) => {
      A.box(0.55, 2.2, 0.4, 0, 1.1, 0, mat(0xdcd8cc));
    });
    P.objet('151925', 270, 11.6, (A, S, { mat }) => {
      A.box(0.42, 0.32, 0.22, 0, 1.28, 0, mat(0x4a5058));
      A.box(0.09, 1.15, 0.09, 0, 0.56, 0, mat(0x55504a));
    });
    // lampadaire au coin
    P.objet(H, 10.7, 10.9, (A, S, { mat }) => {
      const gris = mat(0x8a8f94);
      A.box(0.13, 5.5, 0.13, 0, 2.75, 0, gris);
      A.box(0.9, 0.07, 0.07, 0.45, 5.5, 0, gris);
      A.box(0.45, 0.14, 0.24, 1.0, 5.46, 0, mat(0x44484c));
    });
    // grille d’eau pluviale et plaque au sol
    P.objet(H, 5, 5.5, (A, S, { mat }) => {
      A.box(0.55, 0.02, 0.35, 0, 0.04, 0, mat(0x2b2b2b));
      for (let x = -0.2; x <= 0.2; x += 0.1) A.box(0.03, 0.02, 0.32, x, 0.055, 0, mat(0x6a6a6a));
    });
    P.objet(H, 0.5, 7.2, (A, S, { mat }) => {
      A.box(0.6, 0.02, 0.6, 0, 0.04, 0, mat(0x55524e));
    });
    // panneau bleu de l’îlot
    P.objet(H, 35, 12.5, (A, S, { mat }) => {
      A.box(0.07, 1.3, 0.07, 0, 0.65, 0, mat(0x777777));
      A.box(0.55, 0.65, 0.04, 0, 1.3, 0, mat(0x1f5fa8));
    });
    // mât de panneaux de direction, au centre du carrefour
    P.objet(H, 31, 23, (A, S, { mat }) => {
      A.box(0.09, 3.7, 0.09, 0, 1.85, 0, mat(0x777777));
      for (let i = 0; i < 4; i += 1) A.box(0.95, 0.24, 0.04, i % 2 ? 0.12 : -0.12, 3.55 - i * 0.3, 0.06, mat(0xf0efe8));
    });
  },
};
