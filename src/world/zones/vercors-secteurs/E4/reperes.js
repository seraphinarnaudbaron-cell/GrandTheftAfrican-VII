// Bâtiments repères de la zone de Jo (voir claude/vercors-zones/E4.md). Seul Jo écrit ce fichier. Aucun import : les outils arrivent en paramètre.
// Clé = numéro de l'emprise dans villard-5m.bati.json : { arete, largeur?, profMax?, plan(A, S, W, D, O) { … } }
// D'après les captures 151324 à 151433 (#722). Aucun logo, nom d'agence ni numéro de téléphone n'est recopié.
export default {
  // ——— maison crème à toit de métal gris, deux lucarnes, escalier et balcon en fer à gauche (151330, 151336)
  1733: {
    arete: 9,
    plan(A, S, W, D, { mat, fenetre, corps, volet, cable, VITRE }) {
      const creme = mat(0xd9d2c0), zinc = mat(0x8d949a), sombre = 0x3b3d3c, fer = mat(0x33363a), bois = mat(0x7a4a2a), blanc = mat(0xece9e2), pierre = mat(0xbdb5a6);
      corps(A, 0, W, 6.4, D, creme);
      // toit : long pan sur rue, débord, joints debout, gouttière
      const e = 6.35, f = 8.6, z = -D / 2, x = W / 2 + 0.35;
      A.quad([-x, e, 0.55], [x, e, 0.55], [x - 0.4, f, z], [-x + 0.4, f, z], zinc);
      A.quad([x, e, -D - 0.4], [-x, e, -D - 0.4], [-x + 0.4, f, z], [x - 0.4, f, z], zinc);
      for (const s of [-1, 1]) A.tri([[s * W / 2, 6.3, 0], [s * W / 2, 6.3, -D], [s * (W / 2 - 0.2), f, z]], creme);
      for (let u = -x + 0.6; u < x; u += 0.75) cable(A, [u, e + 0.03, 0.55], [u * 0.97, f, z], 0.025, 0x6f767c);
      cable(A, [-x, e, 0.58], [x, e, 0.58], 0.07, 0x9aa3a8);
      for (const u of [-W * 0.08, W * 0.16]) {
        A.box(1.7, 1.1, 1.4, u, 7.35, -0.9, mat(0x55585c)); fenetre(A, u, 7.35, 1.15, 0.6, -0.22);
        A.quad([u - 1.05, 7.95, 0.05], [u + 1.05, 7.95, 0.05], [u + 1.05, 8.3, -1.9], [u - 1.05, 8.3, -1.9], zinc);
      }
      for (const u of [-0.02, 0.36]) fenetre(A, u * W, 5.0, 0.95, 1.45, 0, sombre, false);
      for (const u of [-0.38, -0.27]) { A.box(1.0, 2.2, 0.08, u * W, 4.25, 0.04, blanc); A.box(0.82, 2.05, 0.1, u * W, 4.18, 0.07, bois); A.box(0.5, 1.2, 0.04, u * W, 4.5, 0.14, VITRE()); }
      fenetre(A, -0.14 * W, 4.9, 0.95, 1.4, 0, sombre, false);
      fenetre(A, 0.36 * W, 2.1, 1.9, 1.35, 0); A.box(0.07, 1.35, 0.05, 0.36 * W - 0.45, 2.1, 0.13, blanc); A.box(0.07, 1.35, 0.05, 0.36 * W + 0.45, 2.1, 0.13, blanc);
      fenetre(A, -0.02 * W, 1.75, 0.8, 1.15, 0);
      // porte en bois à imposte cintrée
      A.box(1.35, 2.5, 0.08, 0.15 * W, 1.25, 0.03, pierre); A.box(1.05, 2.15, 0.1, 0.15 * W, 1.08, 0.06, bois); A.box(0.6, 0.8, 0.04, 0.15 * W, 1.55, 0.13, VITRE());
      for (let i = 0; i < 9; i += 1) { const a = Math.PI * i / 8; A.box(0.18, 0.14, 0.08, 0.15 * W + Math.cos(a) * 0.55, 2.35 + Math.sin(a) * 0.4, 0.07, pierre); }
      A.box(0.95, 0.35, 0.05, 0.15 * W, 2.35, 0.05, VITRE());
      // balcon à gauche, escalier qui descend vers la droite, porte et fenêtre basses
      const x0 = -W / 2 + 0.1, x1 = -W * 0.2, y = 3.0;
      A.box(x1 - x0, 0.16, 1.3, (x0 + x1) / 2, y, 0.65, pierre);
      for (let u = x0; u <= x1; u += 0.16) A.box(0.035, 0.95, 0.035, u, y + 0.55, 1.28, fer);
      cable(A, [x0, y + 1.05, 1.28], [x1, y + 1.05, 1.28], 0.04, 0x33363a);
      const n = 15, pas = 0.3;
      for (let i = 0; i < n; i += 1) { const u = x1 + 0.15 + i * pas, h = y - (i + 1) * y / n; A.box(pas + 0.02, 0.14, 1.1, u, h, 0.65, pierre); A.box(0.035, 0.9, 0.035, u, h + 0.5, 1.2, fer); }
      cable(A, [x1, y + 1.05, 1.2], [x1 + n * pas, 1.0, 1.2], 0.04, 0x33363a);
      A.box(1.0, 2.1, 0.08, -0.42 * W, 1.05, 0.04, blanc); fenetre(A, -0.3 * W, 1.5, 1.1, 1.2, 0);
      for (const u of [-0.2, 0.25]) cable(A, [u * W, 6.3, 0.1], [u * W, 0.1, 0.1], 0.05, 0x9aa3a8);
    },
  },
  // ——— long bâtiment bas : grand toit de métal qui descend côté rue, arrêts de neige, lucarne de bois, pile de pierre (151407, 151402)
  1737: {
    arete: 0,
    plan(A, S, W, D, { mat, fenetre, corps, cable }) {
      const enduit = mat(0xc9c1ac), tache = mat(0x9d9786), zinc = mat(0x7d8587), bois = mat(0x3f2c20), pierre = mat(0xbfb7a5), lauze = mat(0x6e6a62);
      corps(A, 0, W, 3.1, D, enduit);
      A.box(W, 0.55, 0.04, 0, 0.27, 0.02, tache);
      const e = 3.0, f = 6.2, z = -D / 2, l = -W / 2, r = W / 2 + 0.2;
      A.quad([l, e, 0.65], [r, e, 0.65], [r, f, z], [l, f, z], zinc);
      A.quad([r, e, -D - 0.3], [l, e, -D - 0.3], [l, f, z], [r, f, z], zinc);
      for (const x of [-W / 2, W / 2]) A.tri([[x, 3.0, 0], [x, 3.0, -D], [x, f - 0.1, z]], enduit);
      const sur = (t) => [e + (f - e) * t + 0.04, 0.65 + (z - 0.65) * t];
      for (let x = l + 0.2; x < r; x += 0.55) cable(A, [x, ...sur(0)], [x, ...sur(1)], 0.022, 0x646c6f);
      for (const t of [0.12, 0.42, 0.72]) for (let x = l + 0.5; x < r; x += 0.8) { const [y, zz] = sur(t); A.box(0.22, 0.09, 0.09, x, y + 0.03, zz, bois); }
      A.box(W + 0.2, 0.16, 0.1, 0.1, e - 0.04, 0.62, bois);
      // lucarne en bois sombre, au tiers droit
      const u = W * 0.18;
      A.box(2.6, 1.3, 1.9, u, 4.25, -0.75, mat(0xb9b09c)); A.box(1.5, 0.95, 0.08, u, 4.2, 0.24, bois);
      A.quad([u - 1.55, 4.8, 0.7], [u + 1.55, 4.8, 0.7], [u + 1.55, 5.6, -2.1], [u - 1.55, 5.6, -2.1], zinc);
      for (const x of [-W * 0.32, W * 0.05, W * 0.33]) { A.box(0.62, 0.72, 0.06, x, 0.95, 0.04, mat(0x55585a)); for (let i = -1; i <= 1; i += 1) A.box(0.04, 0.7, 0.04, x + i * 0.18, 0.95, 0.09, lauze); }
      fenetre(A, W * 0.4, 1.9, 0.6, 0.75, 0);
      // pile de pierre coiffée de lauzes à l'extrémité gauche
      for (let i = 0; i < 9; i += 1) A.box(0.85 + (i % 2) * 0.1, 0.46, 0.8, -W / 2 - 0.3, 0.23 + i * 0.48, 0.3, pierre);
      for (let i = 0; i < 3; i += 1) A.box(1.3 - i * 0.22, 0.12, 1.2 - i * 0.2, -W / 2 - 0.3, 4.45 + i * 0.18, 0.3, lauze);
    },
  },
  // ——— résidence de quatre niveaux : longues coursives de bois à gauche, aile à pignon à droite (151428, 151423)
  1746: {
    arete: 5,
    plan(A, S, W, D, { mat, corps, pignon, VITRE, cable }) {
      const creme = mat(0xd8cfb6), toit = mat(0x6f777c), bois = mat(0x4a2f22), dalle = mat(0xb9b1a0), store = mat(0xc7a878);
      const wd = W * 0.28, wg = W - wd, xg = -W / 2 + wg / 2, xd = W / 2 - wd / 2;
      corps(A, xg, wg, 11.2, D, creme);
      A.quad([-W / 2 - 0.4, 11.0, 1.6], [xg + wg / 2, 11.0, 1.6], [xg + wg / 2, 13.4, -D / 2], [-W / 2 - 0.4, 13.4, -D / 2], toit);
      A.quad([xg + wg / 2, 11.0, -D - 0.3], [-W / 2 - 0.4, 11.0, -D - 0.3], [-W / 2 - 0.4, 13.4, -D / 2], [xg + wg / 2, 13.4, -D / 2], toit);
      A.tri([[-W / 2, 11.2, 0], [-W / 2, 11.2, -D], [-W / 2, 13.3, -D / 2]], creme);
      for (let n = 0; n < 4; n += 1) {
        const y = n * 2.8;
        for (let x = -W / 2 + 1.2; x < -W / 2 + wg - 0.6; x += 2.3) { A.box(1.3, 2.1, 0.06, x, y + 1.15, 0.03, VITRE()); A.box(0.06, 2.1, 0.03, x, y + 1.15, 0.08, bois); if ((n + Math.round(x)) % 3 === 0) A.box(1.45, 0.5, 0.1, x, y + 2.1, 0.12, store); }
        if (n === 0) continue;
        A.box(wg, 0.16, 1.25, xg, y, 0.62, dalle);
        for (let x = -W / 2 + 0.1; x <= -W / 2 + wg; x += 0.22) A.box(0.09, 0.85, 0.04, x, y + 0.52, 1.22, bois);
        A.box(wg, 0.1, 0.1, xg, y + 1.0, 1.22, bois);
        for (let x = -W / 2 + 0.1; x <= -W / 2 + wg; x += wg / 5) A.box(0.12, 2.65, 0.12, x, y + 1.4, 1.18, bois);
      }
      A.box(wg + 0.2, 0.35, 0.5, xg, 8.3, 1.35, toit);
      corps(A, xd, wd, 12.0, D, creme, 1.5);
      pignon(A, xd, wd, 12.0, 13.5, D + 1.5, creme, toit, 0, 0.5);
      for (let n = 0; n < 4; n += 1) {
        const y = n * 2.8;
        for (const s of [-1, 1]) A.box(wd * 0.28, 1.5, 0.06, xd + s * wd * 0.24, y + 1.45, 1.53, VITRE());
        if (n === 0) continue;
        A.box(wd * 0.7, 0.14, 0.9, xd + wd * 0.1, y, 1.95, dalle);
        for (let x = xd - wd * 0.25; x <= xd + wd * 0.45; x += 0.18) A.box(0.05, 0.85, 0.04, x, y + 0.5, 2.38, bois);
        cable(A, [xd - wd * 0.25, y + 0.98, 2.38], [xd + wd * 0.45, y + 0.98, 2.38], 0.045, 0x4a2f22);
      }
    },
  },
  // ——— dépendance basse en planches sombres : portail, piles de pierre, auvent de tôle (151412)
  1736: {
    arete: 1,
    plan(A, S, W, D, { mat, corps, enseigne }) {
      const bois = mat(0x4a2e24), joint = mat(0x2b1a14), pierre = mat(0xbdb4a0), lauze = mat(0x6e6a62), tole = mat(0x8a9092);
      corps(A, 0, W, 3.0, D, bois);
      for (let x = -W / 2 + 0.2; x < W / 2; x += 0.24) A.box(0.025, 2.95, 0.02, x, 1.48, 0.015, joint);
      A.box(W + 0.1, 0.14, 0.16, 0, 3.05, 0.05, joint);
      const u = W * 0.12;
      A.box(3.4, 2.4, 0.08, u, 1.2, 0.05, mat(0x3c241c));
      for (const x of [u - 1.7, u, u + 1.7]) A.box(0.09, 2.45, 0.05, x, 1.22, 0.11, joint);
      for (const y of [0.35, 2.05]) A.box(3.4, 0.11, 0.04, u, y, 0.12, joint);
      for (const s of [-1, 1]) { A.box(0.62, 3.1, 0.6, s * (W / 2 - 0.3), 1.55, 0.2, pierre); A.box(0.85, 0.16, 0.82, s * (W / 2 - 0.3), 3.18, 0.2, lauze); }
      A.quad([-W / 2, 3.1, 0.35], [W / 2, 3.1, 0.35], [W / 2, 5.4, -D / 2], [-W / 2, 5.4, -D / 2], tole);
      A.quad([W / 2, 3.1, -D], [-W / 2, 3.1, -D], [-W / 2, 5.4, -D / 2], [W / 2, 5.4, -D / 2], tole);
      for (const x of [-W / 2, W / 2]) A.tri([[x, 3.0, 0], [x, 3.0, -D], [x, 5.35, -D / 2]], bois);
      enseigne(S, 'VENDU', 1.5, 1.0, -W * 0.27, 1.75, 0.08, '#b5242c', '#ffffff');
    },
  },
};
