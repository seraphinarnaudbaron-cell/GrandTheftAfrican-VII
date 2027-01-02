// Bâtiments repères de la zone de Zoé (voir claude/vercors-zones/C4d.md). Seul Zoé écrit ce fichier. Aucun import : les outils arrivent en paramètre.
// Clé = numéro de l'emprise dans villard-5m.bati.json. Façades d'après les photos du propriétaire (référence seulement) ; proportions estimées à l'œil.
export default {
  // ——— 554 : pizzeria « La Taverne », enduit crème, volets bruns, store rouge, porte à volets verts, parasol replié, plaque de rue (145733, 145739)
  554: {
    arete: 1,
    plan(A, S, W, D, { mat, fenetre, corps, enseigne, VITRE, eclat, volet, lanterne, pot, cable }) {
      const creme = mat(0xe6e0d2), tuile = mat(0x55463f), bois = mat(0x6e4126), vert = mat(0x2f5a44), gris = mat(0xb9b3a6);
      corps(A, 0, W, 9.0, D, creme);
      // toit à deux pans, large débord de bois sur la rue
      A.quad([-W / 2 - 0.3, 8.95, 0.7], [W / 2 + 0.3, 8.95, 0.7], [W / 2 + 0.3, 10.6, -D / 2], [-W / 2 - 0.3, 10.6, -D / 2], tuile);
      A.quad([-W / 2 - 0.3, 10.6, -D / 2], [W / 2 + 0.3, 10.6, -D / 2], [W / 2 + 0.3, 8.95, -D - 0.3], [-W / 2 - 0.3, 8.95, -D - 0.3], tuile);
      for (const s of [-1, 1]) A.tri([[s * W / 2, 9, 0], [s * W / 2, 9, -D], [s * W / 2, 10.55, -D / 2]], creme);
      A.box(W + 0.5, 0.1, 0.6, 0, 8.9, 0.35, bois);
      // 1er étage : grands volets fermés à droite, fenêtre au milieu, fenêtre à volets ouverts à gauche
      for (const s of [-1, 1]) volet(A, 2.1 + s * 0.36, 4.75, 0.7, 1.85, 0.06, 0x6e4126);
      fenetre(A, -0.55, 4.45, 0.8, 1.45, 0);
      fenetre(A, -3.2, 4.3, 0.75, 1.45, 0); for (const s of [-1, 1]) volet(A, -3.2 + s * 0.66, 4.3, 0.42, 1.5, 0.08, 0x6e4126);
      // 2e étage
      for (const x of [-3.2, -0.55, 2.1]) { fenetre(A, x, 7.35, 0.6, 1.15, 0); for (const s of [-1, 1]) volet(A, x + s * 0.51, 7.35, 0.34, 1.2, 0.08, 0x4a2c1c); }
      // rez-de-chaussée, à droite : porte vitrée à volets verts sous l'enseigne « Pizzéria »
      A.box(1.15, 2.35, 0.1, 1.6, 1.18, 0.04, vert); A.box(0.85, 2.05, 0.08, 1.6, 1.15, 0.09, VITRE()); eclat(A, 1.6, 1.15, 0.85, 2.05, 0.135);
      A.box(0.05, 2.05, 0.04, 1.6, 1.15, 0.14, vert); A.box(0.85, 0.05, 0.04, 1.6, 1.75, 0.14, vert); A.box(0.04, 0.16, 0.08, 1.95, 1.05, 0.17, mat(0xc9c2ae));
      for (const x of [0.68, 2.55]) volet(A, x, 1.18, 0.62, 2.35, 0.08, 0x2f5a44);
      A.box(1.4, 0.1, 0.35, 1.6, 0.05, 0.17, gris);
      enseigne(S, "Pizzéria · Plats à emporter", 2.9, 0.75, 1.55, 2.95, 0.12, "#6f7a68", "#f4f1e8");
      for (const x of [0.6, 2.5]) { A.box(0.04, 0.04, 0.3, x, 3.45, 0.15, mat(0x1d1f22)); A.box(0.22, 0.1, 0.14, x, 3.42, 0.32, mat(0x1d1f22)); }
      // store roulé rayé rouge et vert
      for (let i = 0; i < 14; i += 1) A.box(0.25, 0.16, 0.18, -0.75 + i * 0.25, 3.5, 0.12, mat(i % 2 ? 0x2f6b4f : 0xa8322c));
      // entrée de gauche : bandeau rouge, porte vitrée verte, petite porte, carte affichée
      enseigne(S, "PIZZERIA LA TAVERNE", 4.2, 0.45, -2.6, 3.0, 0.14, "#b0241d", "#ffffff");
      enseigne(S, "La Taverne · restaurant", 1.6, 0.5, -3.55, 2.45, 0.1, "#4f6a52", "#f4f1e8");
      A.box(1.0, 2.15, 0.08, -3.6, 1.08, 0.04, vert); A.box(0.72, 1.85, 0.06, -3.6, 1.05, 0.09, VITRE()); A.box(0.04, 1.85, 0.03, -3.6, 1.05, 0.13, vert);
      A.box(0.82, 2.2, 0.08, -1.35, 1.1, 0.04, mat(0xf0ede4)); A.box(0.56, 1.7, 0.05, -1.35, 1.2, 0.09, mat(0x2a2622)); A.box(0.04, 0.14, 0.06, -1.12, 1.05, 0.12, mat(0x9aa0a4));
      enseigne(S, "Pizzas · Salades · Tartiflette", 0.7, 0.95, -2.45, 1.6, 0.06, "#f4f2ec", "#444444");
      // parasol replié
      A.box(0.06, 2.5, 0.06, -0.15, 1.25, 0.5, mat(0x8a8f94));
      for (const [y, l] of [[2.3, 0.18], [1.95, 0.3], [1.55, 0.38], [1.15, 0.42]]) A.box(l, 0.4, l, -0.15, y, 0.5, mat(0xf0d24a));
      // plaque de rue, câble, gouttière, pot
      enseigne(S, "AVENUE des FRANCS TIREURS", 1.15, 0.5, 3.9, 2.35, 0.05, "#e0a028", "#2a2a2a");
      cable(A, [W / 2 - 0.1, 4.1, 0.06], [3.7, 4.0, 0.06], 0.035); cable(A, [W / 2 - 0.1, 4.1, 0.06], [W / 2 - 0.1, 1.6, 0.06], 0.035);
      cable(A, [-W / 2 + 0.1, 8.9, 0.1], [-W / 2 + 0.1, 0.1, 0.1], 0.05, 0x9aa3a8);
      lanterne(A, -W / 2 + 0.5, 6.0, 0); pot(A, 3.3, 0.35, 0.35);
    },
  },
  // ——— 407 : maison blanche à auvent de tôle gris-vert et toit rouge-brun à quatre pans, volets bas fermés, rideaux (145758, 145752)
  407: {
    arete: 2,
    plan(A, S, W, D, { mat, fenetre, corps, volet, cable }) {
      const blanc = mat(0xf0eee6), tole = mat(0x9aa49a), rouge = mat(0x8a5a52), rose = mat(0xc9958a), brique = mat(0x9a5a48);
      corps(A, 0, W, 6.2, D, blanc);
      // auvent de tôle tout autour, avec nervures
      A.quad([-W / 2 - 0.6, 6.0, 0.9], [W / 2 + 0.6, 6.0, 0.9], [W / 2, 7.0, -0.5], [-W / 2, 7.0, -0.5], tole);
      for (let x = -W / 2 - 0.4; x <= W / 2 + 0.4; x += 0.5) cable(A, [x, 6.04, 0.9], [x * 0.95, 7.04, -0.5], 0.025, 0x7e887e);
      A.box(W + 1.2, 0.1, 0.1, 0, 5.98, 0.9, mat(0x6d766d));
      // toit à quatre pans
      const f = W * 0.18, z = -D / 2, b = 7.0, h = 9.6, l = -W / 2, r = W / 2;
      A.quad([l, b, -0.5], [r, b, -0.5], [f, h, z], [-f, h, z], rouge); A.quad([r, b, -D], [l, b, -D], [-f, h, z], [f, h, z], rouge);
      A.tri([[r, b, -0.5], [r, b, -D], [f, h, z]], rouge); A.tri([[l, b, -D], [l, b, -0.5], [-f, h, z]], rouge);
      A.box(W, 0.95, 0.4, 0, 6.5, -0.75, blanc);
      for (const [x, y] of [[-3.0, 8.2], [0.1, h + 0.3]]) { A.box(0.45, 1.0, 0.45, x, y, -2.2, brique); A.box(0.58, 0.14, 0.58, x, y + 0.55, -2.2, mat(0x5a5550)); }
      // étage : deux fenêtres à cadre rose et rideaux, large baie à droite
      for (const [x, w] of [[-2.9, 1.75], [0.05, 1.75], [3.2, 1.9]]) {
        A.box(w + 0.18, 1.6, 0.07, x, 3.95, 0.02, rose); fenetre(A, x, 3.95, w, 1.42, 0.03);
        for (const c of [-1, 1]) A.box(w * 0.3, 1.36, 0.02, x + c * w * 0.33, 3.95, 0.17, mat(0xdedbd2));   // rideaux tirés sur les côtés
        A.box(w + 0.35, 0.1, 0.24, x, 3.05, 0.12, rose);
      }
      // bas : volets fermés
      for (const x of [-2.9, 0.4]) { A.box(1.25, 1.55, 0.06, x, 1.15, 0.02, rose); for (const s of [-1, 1]) volet(A, x + s * 0.28, 1.15, 0.54, 1.4, 0.07, 0x8a5a34); A.box(1.45, 0.1, 0.22, x, 0.3, 0.11, rose); }
      // bandeau peint rouge au-dessus de la baie (lettrage illisible sur la photo : non recopié)
      A.box(1.9, 0.14, 0.04, 3.0, 5.3, 0.03, mat(0x9a4038));
      cable(A, [1.6, 5.9, 0.1], [1.6, 0.1, 0.1], 0.05, 0xd8d4c8);
      A.box(2.6, 0.55, 0.14, 3.2, 0.28, 0.06, mat(0xc9bfa6));
    },
  },
  // ——— 413 : annexe basse ; non identifiée avec certitude sur les photos : volume sobre
  413: {
    arete: 2,
    plan(A, S, W, D, { mat, fenetre, corps }) {
      corps(A, 0, W, 2.6, D, mat(0xe2ded2));
      A.quad([-W / 2 - 0.25, 2.55, 0.35], [W / 2 + 0.25, 2.55, 0.35], [W / 2 + 0.25, 3.2, -D - 0.2], [-W / 2 - 0.25, 3.2, -D - 0.2], mat(0x7c8286));
      fenetre(A, 0, 1.4, 0.9, 0.9, 0);
    },
  },
  // ——— 408 : grand bâtiment en contrebas, masqué sur les photos (bouleaux, pente) : enduit clair et toit gris, sans détail inventé au-delà des fenêtres
  408: {
    arete: 0,
    plan(A, S, W, D, { mat, fenetre, corps, volet }) {
      const enduit = mat(0xe4dfd0), toit = mat(0x666a6e);
      corps(A, 0, W, 9.0, D, enduit);
      A.quad([-W / 2 - 0.5, 8.9, 0.7], [W / 2 + 0.5, 8.9, 0.7], [W / 2 - 1.5, 11.6, -D / 2], [-W / 2 + 1.5, 11.6, -D / 2], toit);
      A.quad([W / 2 + 0.5, 8.9, -D - 0.7], [-W / 2 - 0.5, 8.9, -D - 0.7], [-W / 2 + 1.5, 11.6, -D / 2], [W / 2 - 1.5, 11.6, -D / 2], toit);
      for (const s of [-1, 1]) A.tri([[s * (W / 2 + 0.5), 8.9, 0.7], [s * (W / 2 + 0.5), 8.9, -D - 0.7], [s * (W / 2 - 1.5), 11.6, -D / 2]], toit);
      for (const y of [1.6, 4.4, 7.2]) for (let x = -W / 2 + 2; x < W / 2 - 1; x += 3.2) { fenetre(A, x, y, 0.95, 1.35, 0); volet(A, x - 0.78, y, 0.45, 1.38, 0.07, 0x7a4a2a); volet(A, x + 0.78, y, 0.45, 1.38, 0.07, 0x7a4a2a); }
    },
  },
};
