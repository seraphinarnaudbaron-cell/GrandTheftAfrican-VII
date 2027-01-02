// Bâtiments de cy (renfort de la zone C4a). Emprises : 502, 461, 466, 465, 463. Seul cy écrit ce fichier. Aucun import.
// Repère de façade : x vers la droite du passant qui la regarde, y vers le haut, z vers la rue. Cotes relevées sur les photos.

// Toit à deux pans, faîtage perpendiculaire à la façade, avec pignons.
function toit(A, W, egout, faite, D, mur, tuile) {
  A.tri([[-W / 2, egout, 0], [W / 2, egout, 0], [0, faite, 0]], mur);
  A.tri([[W / 2, egout, -D], [-W / 2, egout, -D], [0, faite, -D]], mur);
  for (const s of [-1, 1]) A.quad([s * (W / 2 + 0.25), egout - 0.1, 0.3], [0, faite + 0.12, 0.3], [0, faite + 0.12, -D - 0.2], [s * (W / 2 + 0.25), egout - 0.1, -D - 0.2], tuile);
}
// Rideau métallique à mailles en losange devant une vitrine sombre.
function grille(A, x, w, h, mat, cable) {
  A.box(w, h, 0.05, x, h / 2, 0.03, mat(0x34363a));
  for (let u = -w / 2 - h; u < w / 2; u += 0.19) for (const c of [-1, 1]) {
    const x0 = c > 0 ? u : u + h, t0 = Math.max(0, (-w / 2 - x0) * c / h), t1 = Math.min(1, (w / 2 - x0) * c / h);
    if (t1 > t0) cable(A, [x + x0 + c * h * t0, h * t0, 0.09], [x + x0 + c * h * t1, h * t1, 0.09], 0.007, 0xa9adb0);
  }
  for (const c of [-1, 1]) A.box(0.08, h + 0.05, 0.1, x + c * w / 2, h / 2, 0.08, mat(0x77797c));
}

export default {
  // Maison blanche : deux rideaux à mailles, bandeau d'enseigne rouille, volets bois fermés
  502: {
    arete: 8,
    plan(A, S, W, D, { mat, fenetre, corps, volet, cable }) {
      const blanc = mat(0xeeece4), rouille = mat(0x7d4630), pierre = mat(0xcbc5b8), tuile = mat(0x59423a), zinc = mat(0x9aa3a8);
      corps(A, 0, W, 8.8, D, blanc); toit(A, W, 8.8, 10.7, D, blanc, tuile);
      A.box(W, 0.3, 0.12, 0, 0.1, 0.04, pierre);
      grille(A, -0.15, 1.9, 2.25, mat, cable); grille(A, 2.3, 1.95, 2.25, mat, cable);
      A.box(4.9, 0.45, 0.14, 0.85, 2.48, 0.07, rouille); A.box(5.0, 0.07, 0.24, 0.85, 2.75, 0.12, zinc);
      for (const [x, y, w, h] of [[-0.1, 3.75, 0.85, 1.45], [2.4, 3.75, 0.9, 1.65], [-0.1, 7.0, 0.85, 1.3], [2.4, 7.0, 0.9, 1.3]]) {
        fenetre(A, x, y, w, h, 0);
        for (const c of [-1, 1]) volet(A, x + c * w / 4, y, w / 2 - 0.02, h + 0.04, 0.17, 0x8a5434);
        A.box(w + 0.24, 0.09, 0.2, x, y - h / 2 - 0.08, 0.1, pierre);
      }
      cable(A, [-W / 2 + 0.12, 8.7, 0.1], [-W / 2 + 0.12, 0.1, 0.1], 0.05, 0x9aa3a8);
      cable(A, [-W / 2, 5.5, 0.08], [W / 2, 5.8, 0.08]);
    },
  },
  // Pignon à redans en pierre claire, volets bleus, auvent bleu nuit, porte blanche à cadres bleus
  461: {
    arete: 2,
    plan(A, S, W, D, { mat, fenetre, corps, enseigne, VITRE, eclat, volet, lanterne, cable }) {
      const pierre = mat(0xd8d2c2), taille = mat(0xbab3a2), ardoise = mat(0x54585f), bleu = mat(0x1f2f55), blanc = mat(0xf2f0ea), egout = 7.4, faite = 10.3;
      corps(A, 0, W, egout, D, pierre);
      A.tri([[-W / 2, egout, 0], [W / 2, egout, 0], [0, faite, 0]], pierre);
      A.tri([[W / 2, egout, -D], [-W / 2, egout, -D], [0, faite, -D]], pierre);
      for (const s of [-1, 1]) {
        A.quad([s * W / 2, egout - 0.1, -0.3], [0, faite - 0.1, -0.3], [0, faite - 0.1, -D], [s * W / 2, egout - 0.1, -D], ardoise);
        for (let i = 0; i < 9; i += 1) { // redans : marches de pierre coiffées d'une lauze
          const x = s * (W / 2 - (i + 0.5) * W / 18), y = egout + (i + 0.5) * (faite - egout) / 9;
          A.box(W / 18 + 0.02, 0.34, 0.36, x, y + 0.14, -0.14, pierre); A.box(W / 18 + 0.14, 0.07, 0.5, x, y + 0.34, -0.1, ardoise);
        }
      }
      for (let y = 0.2; y < 3.2; y += 0.36) A.box(y % 0.72 < 0.36 ? 0.62 : 0.46, 0.3, 0.12, -W / 2 + 0.32, y, 0.05, taille);
      for (const x of [-1.8, 0, 1.8]) for (const y of [4.6, 6.6]) {
        fenetre(A, x, y, 0.75, 1.2, 0);
        for (const c of [-1, 1]) volet(A, x + c * 0.58, y, 0.34, 1.24, 0.08, 0x3d5a8a);
        A.box(0.95, 0.08, 0.18, x, y - 0.68, 0.09, taille);
      }
      fenetre(A, 0, 8.6, 0.55, 0.75, 0);
      // rez-de-chaussée : vitrine, porte, auvent sur équerres
      A.box(2.0, 2.3, 0.08, -0.5, 1.2, 0.04, mat(0x2b2b30)); A.box(1.7, 1.8, 0.05, -0.5, 1.35, 0.1, VITRE()); eclat(A, -0.5, 1.35, 1.7, 1.8, 0.14);
      for (const x of [1.55, 2.4]) {
        A.box(0.8, 2.35, 0.08, x, 1.18, 0.05, blanc);
        A.box(0.56, 1.2, 0.03, x, 1.55, 0.1, bleu); A.box(0.46, 1.1, 0.04, x, 1.55, 0.11, VITRE());
        A.box(0.56, 0.62, 0.03, x, 0.5, 0.1, bleu); A.box(0.46, 0.52, 0.04, x, 0.5, 0.11, blanc);
      }
      A.box(0.06, 0.16, 0.06, 2.05, 1.1, 0.14, mat(0xc9a43a, { metalness: 0.6 }));
      A.quad([-1.6, 3.45, 0.06], [2.9, 3.45, 0.06], [2.9, 2.95, 1.0], [-1.6, 2.95, 1.0], bleu);
      A.box(4.5, 0.34, 0.05, 0.65, 2.78, 1.0, bleu);
      for (const x of [-1.5, 0.6, 2.8]) cable(A, [x, 2.5, 0.05], [x, 2.95, 0.9], 0.02, 0x222222);
      enseigne(S, "LE MAZAGRAN", 1.0, 0.3, -W / 2 + 0.6, 2.55, 0.14, "#24478c", "#ffffff");
      cable(A, [W / 2 - 0.1, egout, 0.1], [W / 2 - 0.1, 0.1, 0.1], 0.05, 0x9aa3a8);
      cable(A, [-W / 2, 3.9, 0.1], [W / 2, 3.95, 0.1]); lanterne(A, -W / 2 + 0.5, 3.85, 0);
    },
  },
  // Fond de ruelle : remise ocre à grande porte verte, terrasse plantée, étage en retrait à toit plat
  466: {
    arete: 0,
    plan(A, S, W, D, { mat, fenetre, VITRE, eclat, pot, cable, THREE }) {
      const creme = mat(0xdccfae), clair = mat(0xe8dfc6), sombre = mat(0x3d3f42), vert = mat(0x1f3a30), pierre = mat(0xbfb6a4), W2 = W / 2;
      A.box(W, 5.4, D, 0, 0.7, -D / 2, creme);
      A.box(W + 0.1, 0.18, 0.3, 0, 3.4, 0.06, pierre);
      A.box(W * 0.72, 2.1, D * 0.6, -W * 0.14, 4.45, -1.4 - D * 0.3, clair);
      A.box(W * 0.76, 0.16, D * 0.6 + 0.4, -W * 0.14, 5.55, -1.3 - D * 0.3, sombre);
      A.box(2.2, 0.55, 0.05, -0.9, 4.7, -1.36, VITRE()); A.box(0.55, 1.5, 0.05, -W * 0.44, 4.25, -1.36, sombre);
      cable(A, [-W2, 4.25, 0.05], [W2, 4.25, 0.05], 0.025, 0x55585c);
      for (let x = -W2 + 0.5; x < W2; x += 1.05) pot(A, x, -0.35, 0.3, 0x8a7a68);
      for (let x = -W2 + 1.0; x < W2 - 0.5; x += 1.5) A.add(new THREE.IcosahedronGeometry(0.22, 1), mat(0x4a7a3a), x, 3.78, -0.3);
      // grande porte à deux vantaux : soubassement vert, haut vitré
      A.box(3.0, 2.85, 0.1, -1.8, 1.43, 0.03, vert);
      A.box(2.75, 1.45, 0.05, -1.8, 2.0, 0.09, VITRE()); eclat(A, -1.8, 2.0, 2.75, 1.45, 0.12);
      for (const x of [-2.55, -1.8, -1.05]) A.box(0.08, 1.5, 0.08, x, 2.0, 0.11, vert);
      A.box(0.07, 2.8, 0.08, -1.8, 1.42, 0.12, pierre);
      fenetre(A, 1.9, 1.95, 1.7, 1.35, 0); A.box(1.95, 0.1, 0.2, 1.9, 1.2, 0.09, pierre);
      A.add(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16), sombre, 3.5, 2.55, 0.04, 0, Math.PI / 2);
      for (const y of [1.45, 2.05]) A.box(0.65, 0.42, 0.04, -3.75, y, 0.04, mat(0x6f6a60));
    },
  },
  // La Maison de la Polaire : devanture en planches, auvent blanc, toit d'ardoise en appentis, étage enduit
  465: {
    arete: 5,
    plan(A, S, W, D, { mat, fenetre, corps, enseigne, VITRE, volet, cable }) {
      const enduit = mat(0xe6dfd2), bois = mat(0x8a4e26), fonce = mat(0x5c321a), ardoise = mat(0x4b4d52), W2 = W / 2;
      corps(A, 0, W, 8.0, D, enduit); toit(A, W, 8.0, 9.6, D, enduit, mat(0x55585f));
      A.box(W, 3.1, 0.1, 0, 1.55, 0.04, bois);
      for (let x = -W2 + 0.22; x < W2; x += 0.24) A.box(0.025, 3.0, 0.02, x, 1.55, 0.1, fonce);
      // toit d'ardoise en appentis, rang par rang
      for (let i = 0; i < 6; i += 1) {
        const y = 4.25 - i * 0.17, z = 0.05 + i * 0.2;
        A.quad([-W2 - 0.1, y, z], [W2 + 0.1, y, z], [W2 + 0.1, y - 0.14, z + 0.22], [-W2 - 0.1, y - 0.14, z + 0.22], i % 2 ? ardoise : mat(0x42444a));
      }
      A.box(W + 0.2, 0.14, 0.12, 0, 3.2, 1.25, fonce); A.box(W + 0.1, 0.12, 0.12, 0, 4.32, 0.06, enduit);
      // auvent blanc enroulable et son texte
      A.box(8.4, 0.12, 0.18, 1.6, 3.14, 1.38, mat(0xd9d6cc));
      A.box(8.2, 0.48, 0.03, 1.6, 2.84, 1.42, mat(0xf0ede2));
      enseigne(S, "LA MAISON DE LA POLAIRE", 5.6, 0.4, 2.0, 2.84, 1.45, "#f0ede2", "#24443a");
      // entrée en retrait : porte vitrée, affichettes, marches et paillasson
      A.box(2.3, 2.5, 0.06, -1.2, 1.25, 0.11, mat(0x2e1b10));
      A.box(1.0, 2.0, 0.05, -1.4, 1.15, 0.15, VITRE());
      for (const [x, y] of [[-0.55, 1.6], [-0.55, 1.15], [-0.55, 0.7], [-1.35, 1.7]]) A.box(0.34, 0.36, 0.02, x, y, 0.19, mat(0xe9e6dc));
      for (let i = 0; i < 3; i += 1) A.box(W * 0.7, 0.14, 0.35, 0.9, 0.35 - i * 0.14, 0.2 + i * 0.3, mat(0xb9b4aa));
      A.box(1.2, 0.02, 0.45, -1.2, 0.43, 0.25, mat(0x6b4a2a));
      // tablettes de bois inclinées sur consoles
      for (const [x, y] of [[-3.6, 1.35], [-2.8, 1.9], [2.4, 1.9], [2.4, 1.45], [3.6, 1.55]]) {
        A.quad([x - 0.35, y + 0.14, 0.11], [x + 0.35, y + 0.14, 0.11], [x + 0.35, y, 0.55], [x - 0.35, y, 0.55], fonce);
        cable(A, [x, y - 0.3, 0.1], [x, y, 0.45], 0.025, 0x5c321a);
      }
      // étage : fenêtre à volets rouges, pancarte, appuis, descente
      for (const x of [-3.6, 0.8, 4.2]) {
        fenetre(A, x, 6.6, 1.0, 1.4, 0); A.box(1.2, 0.09, 0.2, x, 5.82, 0.1, mat(0xcbc5b8));
        for (const c of [-1, 1]) volet(A, x + c * (x === 0.8 ? 0.25 : 0.76), 6.6, 0.48, 1.44, x === 0.8 ? 0.17 : 0.08, 0x8e1f24);
      }
      A.box(0.9, 0.4, 0.05, 1.3, 7.1, 0.24, mat(0xf4f2ec));
      cable(A, [-W2 + 0.1, 8.0, 0.1], [-W2 + 0.1, 0.1, 0.1], 0.05, 0x9aa3a8);
    },
  },
  // Maison étroite de la ruelle : enduit beige, volets bruns, climatiseur, porte sombre peinte, balcon de bois sous le toit
  463: {
    arete: 0,
    plan(A, S, W, D, { mat, fenetre, balcon, corps, volet, cable }) {
      const beige = mat(0xd9c49a), bois = mat(0x4a3022), pierre = mat(0xd5cfc2), W2 = W / 2;
      corps(A, 0, W, 11.0, D, beige); toit(A, W, 11.0, 11.8, D, beige, mat(0x4b4f55));
      for (const [x, y] of [[-0.85, 4.5], [0.85, 4.5], [-0.85, 7.1], [0.85, 7.1]]) {
        fenetre(A, x, y, 0.7, 1.25, 0); A.box(0.9, 0.09, 0.18, x, y - 0.7, 0.09, pierre);
        for (const c of [-1, 1]) volet(A, x + c * 0.18, y, 0.34, 1.28, 0.17, 0x6e4128);
      }
      balcon(A, 0, 8.9, W, 0, 0x4a3022, 0.75);
      for (const x of [-0.8, 0.8]) fenetre(A, x, 9.95, 0.8, 1.3, 0);
      A.box(W + 0.5, 0.14, 1.1, 0, 11.0, 0.4, bois);
      A.box(0.85, 0.6, 0.3, 0.2, 3.1, 0.15, mat(0xdcdcd6)); A.box(0.55, 0.4, 0.02, 0.1, 3.1, 0.31, mat(0x9a9c98));
      // porte et vantail peint (motif libre, aucun texte recopié)
      A.box(0.95, 2.25, 0.08, -1.1, 1.13, 0.04, mat(0x553625)); A.box(1.1, 0.14, 0.2, -1.1, 2.33, 0.08, pierre);
      A.box(1.2, 2.15, 0.1, 0.85, 1.08, 0.05, mat(0x2f201c));
      for (const [a, b] of [[[0.55, 0.7], [0.8, 1.6]], [[0.8, 1.6], [0.95, 0.9]], [[0.95, 0.9], [1.2, 1.35]]]) cable(A, [...a, 0.11], [...b, 0.11], 0.025, 0xd8d4cc);
      A.box(W, 0.16, 0.3, 0, 0.08, 0.12, pierre);
      cable(A, [-W2 + 0.08, 11.0, 0.1], [-W2 + 0.08, 0.1, 0.1], 0.05, 0x9aa3a8);
    },
  },
};
