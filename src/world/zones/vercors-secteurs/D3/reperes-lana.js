// Bâtiments de lana (renfort de la zone D3). Emprises : 1023, 1099, 964, 1035. Seul lana écrit ce fichier. Aucun import.
// Proportions estimées à l'œil sur les captures (NON mesurées). Enseigne en texte simple, aucune image reprise.
export default {
  // Petite annexe basse (152143) : enduit beige, porte, petite fenêtre, terrasse à garde-corps bois. Peu visible sur les photos.
  1023: {
    arete: 5,
    plan(A, S, W, D, { mat, corps, fenetre, cable }) {
      const beige = mat(0xc9b896), bois = mat(0x6b4a2f), pierre = mat(0x9b9489);
      corps(A, 0, W, 3.1, D, beige);
      A.box(W + 0.2, 0.2, D + 0.2, 0, 3.2, -D / 2, pierre);
      for (let x = -W / 2; x <= W / 2; x += 0.3) A.box(0.07, 0.95, 0.05, x, 3.77, 0.05, bois);
      A.box(W + 0.1, 0.1, 0.1, 0, 4.28, 0.05, bois);
      A.box(1.0, 2.15, 0.08, -W * 0.25, 1.07, 0.04, bois);
      A.box(0.06, 0.06, 0.08, -W * 0.25 + 0.34, 1.05, 0.1, mat(0xb0b4b8));
      A.box(1.2, 0.1, 0.35, -W * 0.25, 0.05, 0.18, pierre);
      fenetre(A, W * 0.22, 1.7, 0.9, 0.8, 0);
      A.box(1.1, 0.08, 0.2, W * 0.22, 1.24, 0.1, pierre);
      cable(A, [W / 2 - 0.1, 3.1, 0.08], [W / 2 - 0.1, 0.05, 0.08], 0.045, 0x8d9499);
    },
  },
  // Grand immeuble blanc à toit rouge, chemin de la Croix Margot (151914, 151919), vu au-dessus des arbres.
  1099: {
    arete: 6,
    plan(A, S, W, D, { mat, corps, pignon, fenetre, cable }) {
      const blanc = mat(0xeeebe4), rouge = mat(0x8e3f2f), pierre = mat(0xc9c2b4);
      corps(A, 0, W, 14.4, D, blanc);
      pignon(A, 0, W, 14.4, 18.4, D, blanc, rouge, 0, 0.6);
      A.box(W + 0.06, 2.0, 0.06, 0, 13.4, 0.02, rouge); // bandeau rouge sous le toit
      for (const y of [1.7, 4.4, 7.1, 9.8, 12.5]) for (const k of [-0.33, -0.11, 0.11, 0.33]) {
        fenetre(A, k * W, y, 0.95, 1.2, 0);
        A.box(1.15, 0.08, 0.18, k * W, y - 0.66, 0.1, pierre);
      }
      for (const x of [-0.9, 0.9]) fenetre(A, x, 15.6, 0.7, 0.8, 0);
      A.box(0.7, 1.4, 0.7, W * 0.22, 17.3, -2, pierre);
      cable(A, [W / 2 - 0.12, 14.3, 0.1], [W / 2 - 0.12, 0.1, 0.1], 0.06, 0x8d9499);
    },
  },
  // « Le Ranch » (144817) : pignon de pierre à redans, volets gris bleu, grande véranda vitrée à cadres noirs sur soubassement de pierre.
  964: {
    arete: 0,
    plan(A, S, W, D, { mat, corps, pignon, fenetre, volet, enseigne, VITRE, eclat, lanterne, pot, cable }) {
      const pierre = mat(0xb9ab8f), clair = mat(0xd6ccb6), noir = mat(0x23252a), blanc = mat(0xece9e1), ardoise = mat(0x4d5058);
      const xg = -W * 0.08, wg = W * 0.55;
      corps(A, 0, W, 5.2, D, pierre);
      corps(A, xg, wg, 7.0, D, pierre);
      pignon(A, xg, wg, 7.0, 9.3, D, pierre, ardoise, 4);
      corps(A, W * 0.34, W * 0.3, 6.0, D, clair);
      pignon(A, W * 0.34, W * 0.3, 6.0, 8.2, D, clair, ardoise);
      for (const x of [-2.6, 0, 2.6]) {
        fenetre(A, xg + x, 5.6, 0.85, 1.2, 0);
        for (const c of [-1, 1]) volet(A, xg + x + c * 0.7, 5.6, 0.45, 1.25, 0.08, 0x8b96a3);
        A.box(1.1, 0.08, 0.2, xg + x, 4.94, 0.1, clair);
      }
      fenetre(A, xg, 7.6, 0.6, 0.8, 0);
      enseigne(S, 'LE RANCH', 4.2, 0.8, xg - 0.6, 4.35, 0.14, '#b9ab8f', '#1f3a5f');
      // véranda avancée : soubassement, baies, montants, toit plat et guirlande
      const av = 1.8, wv = W - 0.6;
      A.box(wv, 1.15, av, 0, 0.57, av / 2, pierre);
      A.box(wv + 0.1, 0.1, av + 0.1, 0, 1.2, av / 2, clair);
      A.box(wv - 0.2, 2.1, 0.06, 0, 2.3, av - 0.05, VITRE());
      for (let i = 0; i <= 10; i += 1) A.box(0.09, 2.15, 0.1, -wv / 2 + 0.1 + i * (wv - 0.2) / 10, 2.3, av, noir);
      for (const y of [1.3, 2.9, 3.35]) A.box(wv - 0.1, 0.09, 0.1, 0, y, av, noir);
      for (const x of [-0.3, 0.02, 0.32]) eclat(A, x * wv, 2.3, 2.2, 1.9, av + 0.02);
      A.box(wv + 0.3, 0.2, av + 0.3, 0, 3.5, av / 2, blanc);
      cable(A, [-wv / 2, 3.33, av + 0.18], [wv / 2, 3.33, av + 0.18], 0.015);
      for (let x = -wv / 2 + 0.5; x < wv / 2; x += 0.9) A.box(0.07, 0.1, 0.07, x, 3.25, av + 0.18, mat(0xf2e3a0));
      // cadres de menus, lanternes, pots
      for (const x of [W * 0.3, W * 0.39]) { A.box(1.2, 0.85, 0.06, x, 0.75, av + 0.05, noir); A.box(1.05, 0.7, 0.02, x, 0.75, av + 0.09, blanc); }
      lanterne(A, -wv / 2 + 0.3, 2.9, av + 0.06);
      pot(A, -W * 0.46, av + 0.35, 0.5); pot(A, -W * 0.4, av + 0.35, 0.4);
      cable(A, [W / 2 - 0.1, 5.2, 0.08], [W / 2 - 0.1, 0.05, 0.08], 0.05, 0x8d9499);
    },
  },
  // Maison claire à toit brun-rouge, rue du Dr Lefrançois (152027, 152031). En grande partie masquée : détails prudents.
  1035: {
    arete: 2,
    plan(A, S, W, D, { mat, corps, pignon, fenetre, volet, balcon, pot, cable }) {
      const creme = mat(0xe9e4d8), toit = mat(0x7b4536), bois = mat(0x6b4a2f);
      corps(A, 0, W, 5.6, D, creme);
      pignon(A, 0, W, 5.6, 7.9, D, creme, toit, 0, 0.6);
      for (const y of [1.6, 4.3]) for (const x of [-W * 0.28, W * 0.28]) {
        fenetre(A, x, y, 0.85, 1.15, 0);
        for (const c of [-1, 1]) volet(A, x + c * 0.68, y, 0.42, 1.2, 0.08, 0x6b4a2f);
        A.box(1.05, 0.08, 0.18, x, y - 0.63, 0.1, mat(0xc9c2b4));
      }
      balcon(A, 0, 2.95, W * 0.9, 0, 0x6b4a2f, 0.8);
      A.box(1.0, 2.2, 0.08, 0, 1.1, 0.04, bois);
      A.box(1.2, 0.1, 0.4, 0, 0.05, 0.2, mat(0x9b9489));
      pot(A, 0.85, 0.35, 0.4);
      cable(A, [W / 2 - 0.1, 5.6, 0.08], [W / 2 - 0.1, 0.05, 0.08], 0.045, 0x8d9499);
    },
  },
};
