// Bâtiments de liam (renfort de la zone C3). Emprises : 23, 742, 745, 748. Seul liam écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489). Photos : 145117/145109 (23), 144933 (742), 144957/144947 (745), 144957 (748).

// Toit à deux pans, faîtage parallèle à la façade, avec pignons.
function toit(A, W, D, egout, faite, mur, couverture, deb = 0.35) {
  A.quad([-W / 2 - 0.1, egout, deb], [W / 2 + 0.1, egout, deb], [W / 2 + 0.1, faite, -D / 2], [-W / 2 - 0.1, faite, -D / 2], couverture);
  A.quad([W / 2 + 0.1, egout, -D - deb], [-W / 2 - 0.1, egout, -D - deb], [-W / 2 - 0.1, faite, -D / 2], [W / 2 + 0.1, faite, -D / 2], couverture);
  for (const x of [-W / 2, W / 2]) A.tri(x > 0 ? [[x, egout, 0], [x, egout, -D], [x, faite, -D / 2]] : [[x, egout, -D], [x, egout, 0], [x, faite, -D / 2]], mur);
}
// Balcon : dalle, garde-corps en fer (lisse et barreaux).
function balcon(A, x, y, w, dalle, fer, p = 0.6) {
  A.box(w, 0.14, p, x, y, p / 2, dalle);
  A.box(w, 0.06, 0.05, x, y + 1.0, p, fer);
  for (let i = 0; i <= Math.round(w / 0.16); i += 1) A.box(0.025, 0.95, 0.025, x - w / 2 + i * (w / Math.round(w / 0.16)), y + 0.5, p, fer);
  for (const c of [-1, 1]) A.box(0.05, 0.06, p, x + c * w / 2, y + 1.0, p / 2, fer);
}
// Rideau métallique ou persienne fermée : panneau à lames.
function lames(A, x, y, w, h, z, fond, ombre, pas = 0.12) {
  A.box(w, h, 0.05, x, y, z, fond);
  for (let l = y - h / 2 + pas; l < y + h / 2; l += pas) A.box(w, 0.015, 0.01, x, l, z + 0.03, ombre);
}

export default {
  // ——— Maison blanche à long balcon, au fond du carrefour (vue de loin : détail en conséquence)
  23: {
    arete: 0,
    plan(A, S, W, D, { mat, fenetre, corps, cable }) {
      const blanc = mat(0xefece4), gris = mat(0x9aa0a6), bois = mat(0x4a3428), fer = mat(0x3c3f42), pierre = mat(0xcfc9bb);
      const egout = 6.3, faite = 8.9;
      corps(A, 0, W, egout, D, blanc);
      toit(A, W, D, egout, faite, blanc, gris, 0.5);
      for (const x of [-W * 0.27, W * 0.22]) { fenetre(A, x, 4.55, 0.95, 1.35, 0); A.box(1.15, 0.08, 0.14, x, 3.82, 0.07, pierre); }
      balcon(A, 0, 3.15, W - 0.3, pierre, fer, 0.7);
      A.box(1.0, 2.2, 0.08, -W * 0.25, 1.1, 0.05, bois);
      A.box(1.3, 0.12, 0.3, -W * 0.25, 0.06, 0.15, pierre);
      fenetre(A, W * 0.2, 1.55, 1.5, 1.2, 0);
      cable(A, [W / 2 - 0.1, egout, 0.1], [W / 2 - 0.1, 0.1, 0.1], 0.05, 0x8d949a);
      A.box(0.45, 1.0, 0.45, W * 0.3, faite - 0.3, -D * 0.4, blanc);
    },
  },

  // ——— Immeuble crème à corniche brune : « Landry Sports », enseigne verticale « Location skis », volets bruns
  742: {
    arete: 6,
    plan(A, S, W, D, { mat, fenetre, corps, enseigne, VITRE, eclat, volet, pot, cable }) {
      const creme = mat(0xe9e3d3), brun = mat(0x5a3f2c), tuile = mat(0x5c4638), pierre = mat(0xcfc7b4), noir = mat(0x17181a), alu = mat(0x3f4448), zinc = mat(0x8f979d);
      const egout = 9.6, faite = 12.2;
      corps(A, 0, W, egout, D, creme);
      toit(A, W, D, egout, faite, creme, tuile, 0.6);
      A.box(W + 0.2, 0.22, 0.5, 0, egout - 0.11, 0.25, brun);
      for (let x = -W / 2 + 0.25; x < W / 2; x += 0.45) A.box(0.12, 0.2, 0.32, x, egout - 0.32, 0.16, brun);   // modillons
      for (const x of [-W * 0.22, W * 0.24]) {
        fenetre(A, x, 8.1, 0.75, 0.9, 0);
        fenetre(A, x, 5.3, 0.9, 1.55, 0);
        for (const c of [-1, 1]) volet(A, x + c * 0.76, 5.3, 0.48, 1.6, 0.08);
        A.box(1.15, 0.08, 0.18, x, 4.47, 0.1, pierre);
        A.box(1.1, 0.07, 0.16, x, 7.6, 0.09, pierre);
      }
      // boutique : bandeau, store blanc, vitrine, porte vitrée, seuil
      A.box(W * 0.72, 0.62, 0.12, W * 0.08, 3.25, 0.07, mat(0x76777a));
      enseigne(S, "LANDRY ▲ SPORTS", W * 0.66, 0.42, W * 0.08, 3.28, 0.14, "#76777a", "#ffffff");
      A.box(W * 0.56, 0.1, 0.7, W * 0.0, 2.72, 0.35, mat(0xeeeeea));
      A.box(W * 0.54, 2.35, 0.08, -W * 0.01, 1.35, 0.05, alu);
      A.box(W * 0.34, 2.1, 0.06, -W * 0.09, 1.3, 0.1, VITRE()); eclat(A, -W * 0.09, 1.3, W * 0.34, 2.1, 0.135);
      A.box(W * 0.15, 2.2, 0.06, W * 0.17, 1.15, 0.1, VITRE()); eclat(A, W * 0.17, 1.15, W * 0.15, 2.2, 0.135);
      A.box(0.04, 0.45, 0.05, W * 0.12, 1.1, 0.16, zinc);
      A.box(W * 0.56, 0.14, 0.28, -W * 0.01, 0.07, 0.14, pierre);
      // panneau vert et noir des services, à droite
      A.box(0.75, 2.1, 0.07, W * 0.39, 1.35, 0.06, noir);
      ["LOCATION", "SKIS", "RAQUETTES", "VENTE", "VÊTEMENTS", "CHAUSSURES"].forEach((t, i) => enseigne(S, t, 0.66, 0.2, W * 0.39, 2.22 - i * 0.33, 0.11, i === 0 || i === 3 ? "#5aa832" : "#17181a", "#ffffff"));
      // enseigne verticale « LOCATION » et pastille « SKIS », une lettre par ligne
      A.box(0.5, 3.0, 0.12, -W * 0.42, 4.75, 0.12, noir);
      [..."LOCATION"].forEach((l, i) => enseigne(S, l, 0.34, 0.27, -W * 0.42, 6.05 - i * 0.3, 0.19, "#17181a", "#ffffff"));
      enseigne(S, "SKIS", 0.44, 0.24, -W * 0.42, 3.5, 0.19, "#5aa832", "#17181a");
      cable(A, [-W / 2 + 0.08, egout, 0.12], [-W / 2 + 0.08, 0.1, 0.12], 0.06, 0x8f979d);
      cable(A, [-W / 2, 6.8, 0.1], [W / 2, 6.55, 0.1]);
      pot(A, -W * 0.4, 0, 0.35);
    },
  },

  // ——— Travée étroite à deux balcons en fer noir, persiennes claires fermées, porte et boîte aux lettres
  745: {
    arete: 4,
    plan(A, S, W, D, { mat, fenetre, corps, enseigne, cable }) {
      const blanc = mat(0xecebe6), pierre = mat(0xd3cfc3), fer = mat(0x202224), clair = mat(0xd9d2c2), ombre = mat(0xa89f8c), bois = mat(0x4a2f22), ardoise = mat(0x50555b), noir = mat(0x151617);
      const egout = 10.6, faite = 12.7;
      corps(A, 0, W, egout, D, blanc);
      toit(A, W, D, egout, faite, blanc, ardoise, 0.45);
      A.box(W, 0.18, 0.3, 0, egout - 0.09, 0.15, pierre);
      for (const y of [3.45, 6.75]) {
        lames(A, 0, y + 1.3, Math.min(1.5, W * 0.4), 2.35, 0.05, clair, ombre);
        A.box(Math.min(1.75, W * 0.46), 0.14, 0.1, 0, y + 2.55, 0.06, pierre);
        balcon(A, 0, y, W * 0.78, pierre, fer, 0.75);
      }
      fenetre(A, 0, 9.85, 0.8, 0.85, 0);
      A.box(1.35, 2.75, 0.08, -W * 0.08, 1.38, 0.03, pierre);
      A.box(1.05, 2.45, 0.08, -W * 0.08, 1.23, 0.08, bois);
      for (const y of [0.55, 1.65]) A.box(0.7, 0.75, 0.03, -W * 0.08, y, 0.13, mat(0x3a2319));
      A.box(0.05, 0.16, 0.06, -W * 0.08 + 0.36, 1.15, 0.15, mat(0xb9a46a));
      A.box(1.35, 0.12, 0.35, -W * 0.08, 0.06, 0.17, pierre);
      enseigne(S, "n°", 0.3, 0.2, -W * 0.08, 2.9, 0.09, "#e9e2cf", "#333333");
      A.box(0.5, 0.36, 0.12, W * 0.22, 1.5, 0.08, noir);
      cable(A, [W / 2 - 0.06, egout, 0.1], [W / 2 - 0.06, 0.1, 0.1], 0.05, 0x3c3f42);
    },
  },

  // ——— Long immeuble blanc à lucarnes, petits balcons noirs, volets blancs ; restaurant au soubassement de bois rouge
  748: {
    arete: 6,
    plan(A, S, W, D, { mat, fenetre, corps, enseigne, volet, lanterne, pot, cable }) {
      const blanc = mat(0xeeece6), ardoise = mat(0x565c63), brique = mat(0x6e3b2e), sombre = mat(0x4b261d), fer = mat(0x1e2022), pierre = mat(0xd0ccc0), rideau = mat(0xb9bcbf), pli = mat(0x84878b);
      const egout = 10.1, faite = 12.1, n = 5, pas = W / n;
      corps(A, 0, W, egout, D, blanc);
      toit(A, W, D, egout, faite, blanc, ardoise, 0.5);
      A.box(W, 0.2, 0.4, 0, egout - 0.1, 0.2, ardoise);
      for (let i = 0; i < n; i += 1) {
        const x = -W / 2 + pas * (i + 0.5);
        // lucarne : joues, fenêtre, petit toit
        A.box(1.3, 1.25, 1.0, x, egout + 0.75, -0.45, blanc);
        fenetre(A, x, egout + 0.75, 0.75, 0.85, 0.06);
        A.box(1.55, 0.14, 1.25, x, egout + 1.45, -0.42, ardoise);
        // 2e étage : porte-fenêtre et balcon ; 1er étage : fenêtre à volets blancs
        fenetre(A, x, 7.75, 0.85, 1.85, 0);
        balcon(A, x, 6.75, 1.55, pierre, fer, 0.45);
        fenetre(A, x, 5.0, 0.85, 1.5, 0);
        for (const c of [-1, 1]) volet(A, x + c * 0.66, 5.0, 0.4, 1.55, 0.08, mat(0xf4f3ee));
        A.box(1.1, 0.08, 0.16, x, 4.2, 0.09, pierre);
      }
      // soubassement en bois rouge à joints, baies à rideaux métalliques, stores enroulés, lanternes
      A.box(W, 3.7, 0.12, 0, 1.85, 0.04, brique);
      for (let y = 0.3; y < 3.6; y += 0.3) A.box(W, 0.02, 0.01, 0, y, 0.105, sombre);
      for (let i = 0; i < n; i += 1) {
        const x = -W / 2 + pas * (i + 0.5);
        A.box(1.55, 2.6, 0.08, x, 1.3, 0.12, sombre);
        lames(A, x, 1.25, 1.3, 2.45, 0.17, rideau, pli);
        A.box(1.7, 0.1, 0.35, x, 0.05, 0.2, pierre);
        if (i > 0 && i < 4) A.box(1.9, 0.16, 0.45, x, 2.78, 0.33, mat(0xc9c9c4));
        lanterne(A, x + pas / 2 - 0.12, 2.3, 0.1);
        if (i % 2 === 0) pot(A, x + pas / 2 - 0.15, 0, 0.45);
      }
      A.box(4.2, 0.62, 0.08, 0, 3.3, 0.14, sombre);
      enseigne(S, "RESTAURANT", 3.6, 0.45, 0, 3.3, 0.2, "#4b261d", "#e8dcc0");
      for (const x of [-W / 2 + 0.08, W / 2 - 0.08]) cable(A, [x, egout, 0.14], [x, 0.1, 0.14], 0.055, 0x8d949a);
      cable(A, [-W / 2, 3.95, 0.12], [W / 2, 4.05, 0.12]);
    },
  },
};
