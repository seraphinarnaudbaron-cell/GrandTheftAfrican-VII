// Bâtiments de max (renfort de la zone D3). Emprises : 754, 963, 989, 992. Seul max écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489). Proportions estimées à l'œil sur les captures du propriétaire (non mesurées).

// Pan de toit à deux faces entre deux points du profil (x, y), de z0 vers l'arrière.
const pan = (A, [x0, y0], [x1, y1], z0, z1, m) => A.quad([x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1], m);

export default {
  // ——— Pharmacie : immeuble crème, bandeau sombre, passage à gauche, vitrines, porte à droite, volets bruns, balcons noirs (144907, 144857)
  754: {
    arete: 0, profMax: 32,
    plan(A, S, W, D, { mat, fenetre, balcon, corps, enseigne, VITRE, eclat, volet, pot, cable }) {
      const creme = mat(0xe6d9b4), sombre = mat(0x2b3440), fer = mat(0x26272a), blanc = mat(0xefece4), brun = 0x5a3426;
      const k = W / 12.1, haut = 14.6;
      corps(A, 0, W, haut, D, creme);
      A.box(W + 0.5, 0.25, D + 0.5, 0, haut + 0.1, -D / 2, mat(0x55585e));
      // rez-de-chaussée : passage ouvert à gauche, panneau, vitrine à affiche, porte vitrée, plaques
      A.box(1.5 * k, 2.75, 0.04, -4.5 * k, 1.38, 0.02, mat(0x6e6656));
      A.box(0.5, 0.9, 0.05, -4.3 * k, 1.5, 0.05, VITRE());
      for (const x of [-5.35, -3.65]) A.box(0.22, 2.8, 0.3, x * k, 1.4, 0.1, creme);
      A.box(1.9 * k, 2.6, 0.12, -2.45 * k, 1.3, 0.08, sombre);
      enseigne(S, "Micro nutrition", 1.6 * k, 0.26, -2.55 * k, 2.3, 0.15, "#2b3440", "#e8f0f2");
      A.box(0.3, 2.3, 0.02, -1.65 * k, 1.25, 0.15, mat(0x2b8d98));
      for (const [dx, dy, c] of [[0, 0, 0x3d9aa3], [0.35, 0.2, 0xd8e4e2], [-0.35, 0.15, 0x6fb0a8], [0.2, -0.3, 0xc9d8c0], [-0.25, -0.28, 0x3d9aa3], [0, 0.42, 0xd8e4e2]]) A.box(0.22, 0.22, 0.02, -2.6 * k + dx, 1.2 + dy, 0.155, mat(c));
      A.box(2.7 * k, 2.55, 0.06, 0.9 * k, 1.32, 0.06, mat(0x9fc0dc)); eclat(A, 0.9 * k, 1.32, 2.7 * k, 2.55, 0.093);
      A.box(1.3, 0.95, 0.02, 0.95 * k, 0.85, 0.1, mat(0xc69572)); A.box(0.7, 0.45, 0.022, 0.8 * k, 0.55, 0.11, mat(0xe4c65a));
      enseigne(S, "LA ROSÉE · STICK SOLAIRE", 2.2, 0.24, 0.9 * k, 2.3, 0.12, "#9fc0dc", "#1f3550");
      A.box(0.55, 1.7, 0.1, 3.05 * k, 1.35, 0.06, sombre);
      for (let i = 0; i < 5; i += 1) A.box(0.4, 0.14, 0.02, 3.05 * k, 0.75 + i * 0.28, 0.12, blanc);
      A.box(1.75 * k, 2.6, 0.05, 4.3 * k, 1.3, 0.02, mat(0x3a3128));
      for (let e = 0; e < 5; e += 1) for (let i = 0; i < 4; i += 1) A.box(0.14, 0.2, 0.03, (3.75 + i * 0.2) * k, 0.55 + e * 0.4, 0.06, mat([0xd9d3c4, 0x8fb0a0, 0xc88a6a, 0x9aa7c4][(e + i) % 4]));
      A.box(0.75 * k, 2.45, 0.04, 4.72 * k, 1.25, 0.09, VITRE()); eclat(A, 4.72 * k, 1.25, 0.75 * k, 2.45, 0.115);
      for (const x of [3.45, 4.33, 5.12]) A.box(0.07, 2.6, 0.08, x * k, 1.3, 0.1, blanc);
      A.box(0.05, 0.4, 0.05, 4.45 * k, 1.15, 0.15, fer); A.box(1.9, 0.08, 0.5, 4.3 * k, 0.04, 0.25, mat(0xb5afa2));
      A.box(0.5, 2.0, 0.08, 5.65 * k, 1.45, 0.06, sombre);
      // bandeau et enseigne, croix verte perpendiculaire à la façade
      A.box(W, 0.8, 0.2, 0, 3.25, 0.08, sombre);
      enseigne(S, "PHARMACIE", 5.6 * k, 0.78, -1.9 * k, 3.25, 0.19, "#2b3440", "#f4f6f8");
      enseigne(S, "DE VILLARD DE LANS", 3.9 * k, 0.42, 3.6 * k, 3.22, 0.19, "#2b3440", "#5fc4d4");
      const vert = mat(0x1fa05a, { emissive: 0x0a3a20 });
      A.box(0.12, 1.1, 0.34, -5.1 * k, 4.6, 0.55, vert); A.box(0.12, 0.36, 0.9, -5.1 * k, 4.6, 0.55, vert);
      A.box(0.05, 0.05, 0.55, -5.1 * k, 4.6, 0.2, fer);
      // 1er étage : trois portes-fenêtres à volets ouverts et garde-corps noir
      for (const x of [-1.6, 2.2, 4.55]) {
        fenetre(A, x * k, 5.0, 1.05, 1.95, 0);
        for (const c of [-1, 1]) volet(A, x * k + c * 0.86, 5.0, 0.58, 2.05, 0.1, brun);
        cable(A, [x * k - 0.6, 5.05, 0.24], [x * k + 0.6, 5.05, 0.24], 0.03, 0x1c1d20);
        for (let i = 0; i <= 8; i += 1) A.box(0.03, 0.95, 0.03, x * k - 0.56 + i * 0.14, 4.55, 0.24, fer);
      }
      // étages supérieurs : grands balcons (hauteurs au-delà du 2e non visibles sur les captures)
      for (let e = 0; e < 3; e += 1) {
        const y = 6.45 + e * 2.75;
        balcon(A, 2.0 * k, y, 8.0 * k, 0, 0x26272a, 1.0, 0.14);
        for (const x of [-4.4, -1.3, 2.2, 4.55]) { fenetre(A, x * k, y + 1.2, 1.0, 1.7, 0); if (e < 2) for (const c of [-1, 1]) volet(A, x * k + c * 0.8, y + 1.2, 0.52, 1.8, 0.08, brun); }
      }
      cable(A, [-6.0 * k, 0.1, 0.12], [-6.0 * k, haut - 0.3, 0.12], 0.06, 0x9a9c9e);
      pot(A, -5.7 * k, 0.6, 0.4);
    },
  },

  // ——— Le Ranch : extension basse en pierre à grandes baies, pignon à redans en retrait, volets gris-vert (144817, 144757)
  963: {
    arete: 4,
    plan(A, S, W, D, { mat, fenetre, corps, enseigne, VITRE, eclat, volet, lanterne, cable }) {
      const pierre = mat(0xc4b596), mur = mat(0xb9ab8e), toit = mat(0x565a60), cadre = mat(0x2a2b2e), blanc = mat(0xe8e6e0);
      const recul = 2.4;
      // extension : soubassement et piliers en pierre, toit plat bordé de blanc
      corps(A, 0, W, 1.15, recul, pierre);
      A.box(W + 0.2, 0.18, recul + 0.3, 0, 3.4, -recul / 2 + 0.1, blanc);
      A.box(W, 0.3, 0.12, 0, 3.15, -0.02, mat(0x8f8c86));
      const tons = [0xd3c3a0, 0xb8a887, 0xcbb794, 0xa99b7e];
      for (let r = 0; r < 4; r += 1) for (let i = 0; i < 22; i += 1) A.box(W / 22 - 0.05, 0.22, 0.04, -W / 2 + (i + 0.5) * W / 22 + (r % 2) * 0.1, 0.16 + r * 0.27, 0.02, mat(tons[(i * 3 + r) % 4]));
      for (const x of [-6.1, -2.2, 0.2, 2.6, 6.1]) A.box(0.34, 2.0, 0.14, x * W / 12.6, 2.1, 0, pierre);
      for (const [x, w] of [[-4.15, 3.5], [-1.0, 2.0], [1.4, 2.0], [4.35, 3.1]]) {
        const cx = x * W / 12.6, l = w * W / 12.6;
        A.box(l, 1.8, 0.05, cx, 2.1, 0.01, cadre);
        A.box(l - 0.16, 1.64, 0.04, cx, 2.1, 0.04, VITRE()); eclat(A, cx, 2.1, l - 0.16, 1.64, 0.065);
        for (let i = 1; i < Math.round(l / 0.8); i += 1) A.box(0.06, 1.66, 0.04, cx - l / 2 + i * l / Math.round(l / 0.8), 2.1, 0.08, cadre);
        A.box(l + 0.1, 0.09, 0.18, cx, 1.17, 0.08, mat(0xd8d2c4));
      }
      // guirlande sous le bord du toit
      cable(A, [-W / 2, 3.25, 0.16], [W / 2, 3.25, 0.16], 0.015, 0x333333);
      for (let i = 0; i < 40; i += 1) A.box(0.02, 0.1 + (i % 3) * 0.07, 0.02, -W / 2 + 0.15 + i * (W - 0.3) / 39, 3.18 - (i % 3) * 0.035, 0.17, mat(0xf4f1dc, { emissive: 0x302c18 }));
      // deux panneaux d'affichage à droite et lanterne
      for (const x of [4.6, 5.55]) { A.box(0.8, 1.0, 0.08, x * W / 12.6, 0.72, 0.1, blanc); A.box(0.66, 0.84, 0.02, x * W / 12.6, 0.72, 0.15, mat(0x9a958a)); for (const dx of [-0.16, 0.16]) A.box(0.24, 0.6, 0.02, x * W / 12.6 + dx, 0.7, 0.165, mat(0xf1eee4)); }
      lanterne(A, -6.1 * W / 12.6, 2.5, 0.08);
      // corps principal en retrait et pignon à redans (« pas de moineau »)
      const prof = Math.max(4, D - recul), l = W * 0.82, egout = 6.4, faite = 10.6, z = -recul;
      corps(A, 0, l, egout, prof, mur, z);
      A.tri([[-l / 2, egout, z], [l / 2, egout, z], [0, faite, z]], mur);
      A.tri([[l / 2, egout, z - prof], [-l / 2, egout, z - prof], [0, faite, z - prof]], mur);
      for (const c of [-1, 1]) {
        pan(A, [c * (l / 2 + 0.3), egout - 0.2], [0, faite], z - 0.25, z - prof - 0.3, toit);
        for (let i = 0; i < 7; i += 1) { const x = c * (l / 2) * (1 - (i + 0.5) / 7.2), y = egout + (faite - egout) * (i + 0.5) / 7.2; A.box(l / 14.4, 0.45, 0.4, x, y + 0.12, z - 0.05, mur); A.box(l / 14.4 + 0.1, 0.1, 0.46, x, y + 0.39, z - 0.05, mat(0x8f877a)); }
      }
      A.box(0.6, 0.8, 0.45, 0, faite + 0.25, z - 0.1, mur);
      for (const [x, y] of [[-3.1, 4.5], [-0.6, 4.5], [1.9, 4.5], [-2.0, 6.7], [0.4, 6.7], [2.6, 6.7], [0.9, 8.5]]) {
        fenetre(A, x * W / 12.6, y, 0.7, 1.05, z);
        for (const c of [-1, 1]) volet(A, x * W / 12.6 + c * 0.56, y, 0.34, 1.1, z + 0.09, 0x8f9a8c);
      }
      enseigne(S, "LE RANCH", 3.6, 0.8, -0.4, 5.55, z + 0.18, "#b9ab8e", "#24466e");
    },
  },

  // ——— Chalet blanc : pignon dissymétrique, deux balcons en bois, volets brun-orange, cheminées (151925, 151919)
  989: {
    arete: 4,
    plan(A, S, W, D, { mat, fenetre, corps, volet, lanterne, pot, cable }) {
      const blanc = mat(0xece8dc), bois = mat(0x8a5a32), clair = mat(0xa9713f), toit = mat(0x4f5257), rive = mat(0x8f8b84);
      const G = -W / 2, R = W / 2, hg = 5.0, hd = 3.0, ax = -1.3, faite = 9.0, deb = 0.6;
      corps(A, 0, W, hd, D, blanc);
      for (const z of [0, -D]) {
        A.tri([[G, hd, z], [R, hd, z], [G, hg, z]], blanc);
        A.tri([[G, hg, z], [R, hd, z], [ax, faite, z]], blanc);
      }
      A.quad([G, hd, 0], [G, hg, 0], [G, hg, -D], [G, hd, -D], blanc);
      const g0 = [G - deb, hg - deb * (faite - hg) / (ax - G)], d0 = [R + deb, hd - deb * (faite - hd) / (R - ax)];
      for (const [p0, p1] of [[g0, [ax, faite + 0.15]], [d0, [ax, faite + 0.15]]]) {
        pan(A, p0, p1, 0.9, -D - 0.4, toit);
        cable(A, [p0[0], p0[1], 0.9], [p1[0], p1[1], 0.9], 0.09, 0x8f8b84);
        cable(A, [p0[0], p0[1] - 0.14, 0.86], [p1[0], p1[1] - 0.14, 0.86], 0.05, 0x5b3a22);
      }
      for (const x of [-4.4, 3.4]) { const y = x < ax ? hg + (faite - hg) * (x - G) / (ax - G) : hd + (faite - hd) * (R - x) / (R - ax); A.box(0.6, 2.2, 0.6, x, y + 0.95, -1.2, blanc); A.box(0.75, 0.12, 0.75, x, y + 2.1, -1.2, rive); }
      // étage : fenêtres à volets à traverses, porte du balcon
      for (const x of [-5.3, 3.4]) { fenetre(A, x, 3.85, 1.25, 1.05, 0); for (const c of [-1, 1]) volet(A, x + c * 0.98, 3.85, 0.62, 1.15, 0.08, 0xa9602c); }
      for (const x of [-2.55, -1.65]) fenetre(A, x, 3.85, 0.75, 1.05, 0);
      A.box(0.95, 2.05, 0.1, -0.25, 3.8, 0.04, clair); A.box(0.07, 0.07, 0.07, 0.07, 3.75, 0.12, mat(0xc9a43a));
      // balcons à lames verticales
      for (const [x, y, w] of [[-1.4, 5.65, 4.3], [-2.0, 2.65, 7.6]]) {
        A.box(w, 0.14, 1.0, x, y, 0.5, bois);
        for (let i = 0; i <= Math.round(w / 0.24); i += 1) A.box(0.17, 0.82, 0.05, x - w / 2 + i * w / Math.round(w / 0.24), y + 0.48, 1.0, i % 3 ? bois : clair);
        A.box(w + 0.12, 0.1, 0.14, x, y + 0.95, 1.0, clair);
        for (const c of [-1, 1]) A.box(0.08, 0.95, 1.0, x + c * w / 2, y + 0.47, 0.5, bois);
      }
      A.box(1.5, 1.0, 0.08, -1.3, 6.55, 0.05, clair);
      for (let i = 0; i < 6; i += 1) A.box(0.02, 0.98, 0.02, -1.93 + i * 0.25, 6.55, 0.1, bois);
      // rez-de-chaussée en partie caché par la haie sur les captures : deux portes en bois cintrées
      for (const x of [-4.3, 0.6]) { A.box(1.5, 2.1, 0.1, x, 1.05, 0.04, clair); for (let i = 1; i < 6; i += 1) A.box(0.02, 2.0, 0.02, x - 0.75 + i * 0.25, 1.05, 0.1, bois); A.box(1.0, 0.25, 0.1, x, 2.2, 0.04, clair); }
      lanterne(A, -3.0, 1.8, 0); lanterne(A, 2.0, 1.8, 0);
      cable(A, [R - 0.15, 0.1, 0.1], [R - 0.15, hd, 0.1], 0.05, 0x8f8b84);
      pot(A, 5.6, 0.5, 0.45, 0x7a5a48);
    },
  },

  // ——— Maison à grand toit d'ardoise sombre, petit pignon en avancée, haute cheminée (151958, 151925) ; le bas est caché par la haie
  992: {
    arete: 4,
    plan(A, S, W, D, { mat, fenetre, corps, volet, cable }) {
      const mur = mat(0xd8c7a2), toit = mat(0x46423f), bois = mat(0x4a3426);
      const egout = 2.7, faite = 7.5, deb = 0.55, G = -W / 2, R = W / 2;
      corps(A, 0, W, egout, D, mur);
      for (const z of [0, -D]) A.tri([[G, egout, z], [R, egout, z], [0, faite, z]], mur);
      for (const c of [-1, 1]) {
        const bas = [c * (R + deb), egout - deb * (faite - egout) / R];
        pan(A, bas, [0, faite + 0.14], 0.7, -D - 0.4, toit);
        cable(A, [bas[0], bas[1], 0.7], [0, faite + 0.14, 0.7], 0.09, 0x4a3426);
      }
      // petit pignon en avancée à droite
      const x = W * 0.24, w = 3.4, h = 2.4, f = 4.4;
      A.box(w, h + 2, 1.4, x, h / 2 - 1, 0.7, mur);
      A.tri([[x - w / 2, h, 1.4], [x + w / 2, h, 1.4], [x, f, 1.4]], mur);
      for (const c of [-1, 1]) { pan(A, [x + c * (w / 2 + 0.3), h - 0.3], [x, f + 0.1], 1.75, -0.6, toit); cable(A, [x + c * (w / 2 + 0.3), h - 0.3, 1.75], [x, f + 0.1, 1.75], 0.07, 0x4a3426); }
      fenetre(A, x, 1.5, 1.1, 1.1, 1.4);
      for (const c of [-1, 1]) volet(A, x + c * 0.86, 1.5, 0.52, 1.18, 1.49, 0x4a3426);
      fenetre(A, -2.2, 1.45, 1.2, 1.15, 0); fenetre(A, -1.0, 4.2, 0.9, 1.0, 0);
      A.box(2.4, 0.12, 0.7, -1.0, 3.45, 0.35, bois);
      for (let i = 0; i <= 8; i += 1) A.box(0.06, 0.7, 0.06, -2.2 + i * 0.3, 3.82, 0.68, bois);
      A.box(2.5, 0.08, 0.1, -1.0, 4.18, 0.68, bois);
      A.box(0.55, 3.4, 0.55, 1.2, 6.3, -2.6, mat(0xb9a98c)); A.box(0.7, 0.14, 0.7, 1.2, 8.05, -2.6, mat(0x6a645c));
    },
  },
};
