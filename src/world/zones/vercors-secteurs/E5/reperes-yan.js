// Bâtiments de yan (renfort de la zone E5). Emprises : 1218, 1703, 1762, 1692. Seul yan écrit ce fichier. Aucun import.
// Couleurs et dimensions estimées à l'œil sur images/travail_indien/ (référence seulement). Faces arrière et côtés : non visibles, restés unis.

// Pignon face à la rue (faîtage d'avant en arrière) ; xf décale le faîte.
function pignon(A, x, w, egout, faite, prof, mur, toit, bois, xf = x, z0 = 0) {
  const g = x - w / 2, d = x + w / 2, a = z0, r = z0 - prof, deb = 0.5;
  A.tri([[g, egout, a], [d, egout, a], [xf, faite, a]], mur);
  A.tri([[d, egout, r], [g, egout, r], [xf, faite, r]], mur);
  for (const [bord, s] of [[g, -1], [d, 1]]) {
    const bx = bord + s * deb, by = egout - deb * (faite - egout) / Math.abs(xf - bord);
    A.quad([bx, by + 0.1, a + 0.6], [xf, faite + 0.15, a + 0.6], [xf, faite + 0.15, r - 0.3], [bx, by + 0.1, r - 0.3], toit);
    A.quad([bx, by, a + 0.6], [xf, faite + 0.05, a + 0.6], [xf, faite + 0.05, a], [bx, by, a], bois);
  }
}
// Long pan face à la rue (faîtage parallèle à la façade).
function longPan(A, w, egout, faite, prof, mur, toit) {
  const g = -w / 2 - 0.4, d = w / 2 + 0.4, m = -prof / 2, bas = egout - 0.2;
  A.quad([g, bas, 0.55], [d, bas, 0.55], [d, faite, m], [g, faite, m], toit);
  A.quad([d, bas, -prof - 0.55], [g, bas, -prof - 0.55], [g, faite, m], [d, faite, m], toit);
  for (const x of [-w / 2, w / 2]) A.tri([[x, egout, 0], [x, egout, -prof], [x, faite - 0.1, m]], mur);
}
// Fenêtre à volets ouverts : lames, renforts, appui.
function baie(A, x, y, w, h, z, couleur, { fenetre, volet }) {
  fenetre(A, x, y, w, h, z);
  for (const s of [-1, 1]) volet(A, x + s * (w * 0.75 + 0.1), y, w * 0.48, h + 0.04, z + 0.08, couleur);
}

export default {
  // Maison basse à toit d'ardoise, derrière la clôture et les arbres (151258) : deux petites fenêtres hautes, cheminée.
  1218: {
    arete: 5,
    plan(A, S, W, D, { mat, fenetre, corps, cable }) {
      const creme = mat(0xd9d2bf), ardoise = mat(0x3f444b), pierre = mat(0xa9a293);
      corps(A, 0, W, 3.2, D, creme);
      longPan(A, W, 3.2, 5.6, D, creme, ardoise);
      for (const x of [-0.12 * W, 0.2 * W]) fenetre(A, x, 2.35, 0.45, 0.8, 0);
      A.box(0.9, 2.0, 0.08, -0.34 * W, 1.0, 0.03, mat(0x4a3426));
      A.box(0.55, 1.5, 0.55, 0.12 * W, 5.7, -D * 0.4, pierre); A.box(0.75, 0.1, 0.75, 0.12 * W, 6.5, -D * 0.4, mat(0x55514a));
      cable(A, [-W / 2, 3.05, 0.55], [W / 2, 3.05, 0.55], 0.06, 0x6f757a);
    },
  },
  // Chalet sur la butte (151246) : rez blanc, étage en bois rouge-brun, volets bois, balcon à droite, deux cheminées.
  1703: {
    arete: 5,
    plan(A, S, W, D, outils) {
      const { mat, fenetre, corps, cable, pot } = outils;
      const blanc = mat(0xeeeae2), bois = mat(0x6a352b), brun = mat(0x3a2c24), zinc = mat(0x9aa3a8);
      const rez = 2.9, egout = 5.2, faite = 7.6, xf = 0.22 * W;
      corps(A, 0, W, rez, D, blanc);
      A.box(W, egout - rez, D, 0, (rez + egout) / 2, -D / 2, bois);
      for (let x = -W / 2 + 0.3; x < W / 2; x += 0.45) A.box(0.025, egout - rez, 0.02, x, (rez + egout) / 2, 0.01, brun);
      pignon(A, 0, W, egout, faite, D, bois, brun, brun, xf);
      baie(A, -0.28 * W, 1.55, 0.8, 1.05, 0, 0x8a4a2c, outils);
      baie(A, 0.04 * W, 1.6, 0.55, 0.8, 0, 0x8a4a2c, outils);
      fenetre(A, 0.22 * W, 5.55, 0.55, 0.6, 0.02); fenetre(A, 0.34 * W, 4.05, 0.5, 0.9, 0.02);
      // balcon à garde-corps métal, porte-fenêtre
      const bx = 0.33 * W, bl = 0.32 * W;
      fenetre(A, bx, 2.0, 0.85, 1.7, 0);
      A.box(bl, 0.14, 1.0, bx, 1.05, 0.5, zinc);
      A.box(bl, 0.05, 0.05, bx, 2.05, 0.98, zinc);
      for (let i = 0; i <= 8; i += 1) A.box(0.03, 0.95, 0.03, bx - bl / 2 + i * bl / 8, 1.58, 0.98, zinc);
      for (const x of [-0.08 * W, 0.12 * W]) { A.box(0.45, 1.3, 0.45, x, faite - 0.2, -D * 0.45, mat(0xcfc8ba)); A.box(0.6, 0.08, 0.6, x, faite + 0.5, -D * 0.45, brun); }
      cable(A, [-W / 2 + 0.1, egout - 0.1, 0.08], [-W / 2 + 0.1, 0.1, 0.08], 0.06, 0x9aa3a8);
      pot(A, bx, 1.3, 0.4, 0x55585c);
    },
  },
  // Maison blanche à toit métal gris (151044, 151050) : corps à gauche, pignon avancé à droite, volets bruns sombres.
  1762: {
    arete: 8,
    plan(A, S, W, D, outils) {
      const { mat, fenetre, corps, cable } = outils;
      const blanc = mat(0xe9e6dc), toit = mat(0x6d747d, { metalness: 0.4, roughness: 0.5 }), rive = mat(0x55514c), volets = 0x3b2f28;
      const egout = 5.0, l1 = W * 0.46, l2 = W * 0.54, x1 = -W / 2 + l1 / 2, x2 = W / 2 - l2 / 2;
      corps(A, x1, l1, egout, D, blanc);
      corps(A, x2, l2, egout, D + 0.5, blanc, 0.5);
      pignon(A, x1, l1, egout, 6.6, D, blanc, toit, rive);
      pignon(A, x2, l2, egout, 6.5, D + 0.5, blanc, toit, rive, x2, 0.5);
      for (const x of [x2 - l2 * 0.23, x2 + l2 * 0.23]) baie(A, x, 3.75, 0.62, 1.0, 0.5, volets, outils);
      baie(A, x2, 1.45, 1.3, 1.05, 0.5, volets, outils);
      A.box(2.9, 0.08, 0.25, x2, 2.15, 0.62, mat(0xcfcac0));
      baie(A, x1, 3.75, 0.55, 1.0, 0, volets, outils);
      baie(A, x1, 1.45, 0.6, 1.05, 0, volets, outils);
      fenetre(A, x1, 5.4, 0.32, 0.65, 0);
      A.box(0.45, 1.3, 0.45, x1 + l1 * 0.45, 6.6, -D * 0.4, mat(0xb9b4a8)); A.box(0.58, 0.08, 0.58, x1 + l1 * 0.45, 7.3, -D * 0.4, rive);
      for (const x of [-W / 2 + 0.08, x2 - l2 / 2 + 0.08]) cable(A, [x, egout - 0.05, 0.1], [x, 0.1, 0.1], 0.05, 0x9aa3a8);
    },
  },
  // Maison au grand toit d'ardoise, derrière la haie (151148) : enduit crème ; façade très masquée sur la photo.
  1692: {
    arete: 1,
    plan(A, S, W, D, outils) {
      const { mat, corps, cable } = outils;
      const creme = mat(0xd6cfbc), ardoise = mat(0x3d4147), pierre = mat(0xa9a293);
      corps(A, 0, W, 3.6, D, creme);
      longPan(A, W, 3.6, 6.4, D, creme, ardoise);
      for (const x of [-0.33, -0.11, 0.11, 0.33]) baie(A, x * W, 2.0, 0.6, 1.0, 0, 0x4a3b30, outils);
      A.box(0.55, 1.5, 0.55, -0.2 * W, 6.3, -D * 0.45, pierre); A.box(0.72, 0.1, 0.72, -0.2 * W, 7.1, -D * 0.45, mat(0x55514a));
      cable(A, [-W / 2, 3.45, 0.55], [W / 2, 3.45, 0.55], 0.06, 0x6f757a);
    },
  },
};
