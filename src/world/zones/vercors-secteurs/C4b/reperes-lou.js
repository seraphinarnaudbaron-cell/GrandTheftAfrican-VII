// Bâtiments de lou (renfort de la zone C4b). Emprises : 690, 691, 720, 31. Seul lou écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489). Photos : 145142, 145219 (690, 691), 145153 (720), 145256, 145303 (31).
// Repère : x = droite de la personne qui regarde la façade, y = 0 au sol, z > 0 vers la rue. Cotes estimées à vue sur les photos.

// Moellons : petites pierres en relief, placées par une suite fixe (même rendu à chaque partie). `trous` : zones sans pierre [x0, x1, y0, y1].
function moellons(A, mat, x0, x1, y0, y1, z, trous = []) {
  const tons = [0xb5a78d, 0x9d907a, 0xc4b89f, 0xa89a7f].map((c) => mat(c));
  let n = 7;
  const r = () => (n = (n * 75 + 74) % 65537) / 65537;
  for (let y = y0 + 0.12; y < y1 - 0.1; y += 0.24) {
    for (let x = x0 + 0.05; x < x1 - 0.2;) {
      const w = Math.min(0.18 + r() * 0.26, x1 - 0.05 - x), ton = tons[(r() * 4) | 0];
      if (!trous.some(([a, b, c, d]) => x + w > a && x < b && y + 0.1 > c && y - 0.1 < d)) A.box(w, 0.19, 0.03, x + w / 2, y, z + 0.012, ton);
      x += w + 0.035;
    }
  }
}

// Toit à deux pans, faîtage parallèle à la façade, pignons latéraux.
function toit(A, mat, x0, x1, egout, faite, D, mur, tuile) {
  const zm = -D / 2, av = 0.45, bois = mat(0x6b4630), zinc = mat(0x55595e);
  A.tri([[x1, egout, 0], [x1, egout, -D], [x1, faite, zm]], mur);
  A.tri([[x0, egout, -D], [x0, egout, 0], [x0, faite, zm]], mur);
  const bas = egout - 0.18;
  A.quad([x0 - 0.12, bas, av], [x1 + 0.12, bas, av], [x1 + 0.12, faite + 0.08, zm], [x0 - 0.12, faite + 0.08, zm], tuile);
  A.quad([x1 + 0.12, bas, -D - 0.3], [x0 - 0.12, bas, -D - 0.3], [x0 - 0.12, faite + 0.08, zm], [x1 + 0.12, faite + 0.08, zm], tuile);
  A.box(x1 - x0 + 0.24, 0.14, 0.08, (x0 + x1) / 2, bas - 0.06, av - 0.02, bois);        // planche de rive
  A.box(x1 - x0 + 0.24, 0.08, 0.12, (x0 + x1) / 2, bas + 0.02, av + 0.05, zinc);        // gouttière
}

// Lucarne à pignon de bois.
function lucarne(A, o, x, y, z, w, tuile) {
  const { mat, fenetre } = o, bois = mat(0x8a5a32), sombre = mat(0x5a3a24);
  A.box(w, 1.15, 1.6, x, y + 0.57, z - 0.8, bois);
  fenetre(A, x, y + 0.55, w * 0.62, 0.85, z);
  A.tri([[x - w / 2, y + 1.15, z + 0.02], [x + w / 2, y + 1.15, z + 0.02], [x, y + 1.75, z + 0.02]], sombre);
  for (const s of [-1, 1]) {
    const bord = [x + s * (w / 2 + 0.25), y + 1.05], haut = [x, y + 1.85];
    const p = [[bord[0], bord[1], z + 0.35], [haut[0], haut[1], z + 0.35], [haut[0], haut[1], z - 1.7], [bord[0], bord[1], z - 1.7]];
    A.quad(...(s > 0 ? p : [p[3], p[2], p[1], p[0]]), tuile);
  }
}

export default {
  // ——— Boulangerie, étage de pierre, devanture de bois sombre (à droite de 691). Un arbre cache l'étage : aucune fenêtre inventée.
  690: {
    arete: 1,
    plan(A, S, W, D, o) {
      const { THREE, mat, corps, enseigne, VITRE, eclat, pot, cable } = o;
      const pierre = mat(0xa4967d), bois = mat(0x4a2c1d), fonce = mat(0x2e1c13), tuile = mat(0x3a3b40), noir = mat(0x23252a), zinc = mat(0x8c9398);
      const egout = 6.0, faite = 9.7;
      corps(A, 0, W, egout, D, pierre);
      toit(A, mat, -W / 2, W / 2, egout, faite, D, pierre, tuile);
      moellons(A, mat, -W / 2, W / 2, 3.65, egout - 0.25, 0);
      // devanture : soubassement, bandeau, enseigne, médaillon uni (pas de logo), auvent
      A.box(W - 0.2, 3.5, 0.1, 0, 1.75, 0.03, bois);
      A.box(W - 0.1, 0.12, 0.3, 0, 3.55, 0.12, fonce);
      enseigne(S, "BOULANGERIE", 3.4, 0.45, 0.7, 3.12, 0.1, "#2e1c13", "#f0e6d2");
      A.add(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 18), mat(0xe9e2d0), -W / 2 + 1.2, 3.12, 0.11, 0, Math.PI / 2);
      A.box(W - 1.0, 0.36, 0.55, 0, 2.55, 0.3, noir);
      enseigne(S, "SANDWICHERIE · LEVAIN NATUREL", W - 1.6, 0.26, 0, 2.55, 0.59, "#23252a", "#e8e2d6");
      for (const x of [-2.6, 1.0, 2.7]) {
        A.box(1.3, 1.75, 0.04, x, 1.35, 0.09, VITRE()); eclat(A, x, 1.35, 1.3, 1.75, 0.115);
        A.box(0.05, 1.75, 0.04, x, 1.35, 0.13, fonce); A.box(1.3, 0.05, 0.04, x, 1.75, 0.13, fonce);
        A.box(1.45, 0.09, 0.2, x, 0.43, 0.15, fonce);
        for (const dx of [-0.4, -0.05, 0.3]) A.box(0.24, 0.12, 0.12, x + dx, 0.62, 0.14, mat(0xc99a54));
      }
      A.box(1.05, 2.3, 0.06, -0.8, 1.15, 0.09, fonce); A.box(0.8, 1.65, 0.04, -0.8, 1.38, 0.13, VITRE());
      A.box(0.06, 0.3, 0.06, -0.45, 1.1, 0.17, zinc); A.box(1.2, 0.1, 0.4, -0.8, 0.05, 0.22, mat(0x8a857c));
      for (const x of [-3.7, 1.85, 3.75]) pot(A, x, 0.45, 0.5, 0x4a3a2c);
      cable(A, [W / 2 - 0.1, egout - 0.2, 0.09], [W / 2 - 0.1, 0.05, 0.09], 0.05, 0x6d737a);
      cable(A, [-W / 2, 3.75, 0.08], [W / 2, 3.82, 0.08]);
    },
  },

  // ——— Maison crème à toit sombre et lucarne de bois, deux fenêtres à volets bruns, boulangerie-café au rez-de-chaussée
  691: {
    arete: 2,
    plan(A, S, W, D, o) {
      const { mat, fenetre, corps, enseigne, VITRE, eclat, volet, pot, cable } = o;
      const creme = mat(0xe6d9c0), brun = mat(0x4a2c1d), noir = mat(0x23252a), tuile = mat(0x3a3b40), ocre = mat(0xa8643a), pierre = mat(0xbdb5a6);
      const egout = 6.0, faite = 9.2;
      corps(A, 0, W, egout, D, creme);
      toit(A, mat, -W / 2, W / 2, egout, faite, D, creme, tuile);
      A.box(W, 0.22, 0.06, 0, egout - 0.45, 0.03, ocre);
      lucarne(A, o, 0, egout + 0.55, -0.75, 1.55, tuile);
      for (const x of [1.3, 2.3]) A.box(0.6, 0.06, 0.55, x, egout + 1.55, -1.9, mat(0x7f98a8, { metalness: 0.5 }));   // fenêtres de toit
      for (const x of [-1.55, 1.65]) {
        fenetre(A, x, 4.55, 1.0, 1.5, 0);
        for (const c of [-1, 1]) volet(A, x + c * 0.86, 4.55, 0.56, 1.56, 0.08, 0x5a3424);
        A.box(1.3, 0.09, 0.22, x, 3.72, 0.12, pierre);
        for (const dy of [0.32, 0.55]) A.box(1.05, 0.03, 0.03, x, 3.8 + dy, 0.2, noir);                                  // garde-corps
        for (let i = -4; i <= 4; i += 1) A.box(0.02, 0.55, 0.02, x + i * 0.125, 4.07, 0.2, noir);
      }
      A.box(W - 0.3, 0.52, 0.1, 0, 3.12, 0.06, brun);
      enseigne(S, "BOULANGERIE · SANDWICHS", W - 1.2, 0.4, 0, 3.12, 0.12, "#4a2c1d", "#e3c07a");
      A.box(W - 1.0, 0.4, 0.55, 0, 2.6, 0.3, noir);
      enseigne(S, "PÂTISSERIE · CAFÉ · PANINIS", W - 1.6, 0.28, 0, 2.6, 0.59, "#23252a", "#e8e2d6");
      A.box(W - 0.5, 2.4, 0.08, 0, 1.2, 0.02, mat(0xd9ccb2));
      for (const x of [-2.3, 0.15, 2.3]) {
        A.box(1.5, 1.9, 0.04, x, 1.3, 0.08, VITRE()); eclat(A, x, 1.3, 1.5, 1.9, 0.105);
        for (const dx of [-0.76, 0, 0.76]) A.box(0.06, 1.95, 0.05, x + dx, 1.3, 0.11, brun);
        A.box(1.6, 0.3, 0.14, x, 0.18, 0.09, brun);
      }
      A.box(0.05, 0.3, 0.05, 0.28, 1.1, 0.16, mat(0x9ea3a6));
      pot(A, -W / 2 + 0.35, 0.4, 0.5); pot(A, W / 2 - 0.35, 0.4, 0.5);
      cable(A, [-W / 2 + 0.1, egout - 0.2, 0.09], [-W / 2 + 0.1, 0.05, 0.09], 0.05, 0x6d737a);
      cable(A, [-W / 2, 3.5, 0.08], [W / 2, 3.45, 0.08]);
    },
  },

  // ——— Étroite maison de pierre : restaurant bardé de bois, auvent rouge, loggia à toit de zinc bombé, pignon de bois en toiture
  720: {
    arete: 0,
    plan(A, S, W, D, o) {
      const { THREE, mat, fenetre, corps, enseigne, VITRE, eclat, volet, lanterne, pot, cable } = o;
      const pierre = mat(0xb3a58a), tuile = mat(0x33353b), bois = mat(0x9a6a3a), fonce = mat(0x4a3020), creme = mat(0xd9ceb6);
      const zinc = mat(0x6f767d, { metalness: 0.5, roughness: 0.45 }), rouge = mat(0xa3262c), noir = mat(0x1d1f22);
      const egout = 9.3, faite = 11.8;
      // emprise en L : façade étroite, puis volumes arrière (non visibles sur les photos : enduit uni)
      corps(A, 0, W, egout, 2.8, pierre);
      corps(A, -0.55, 5.5, egout, D - 2.8, pierre, -2.8);
      corps(A, -6.45, 6.3, 7.0, 8.4, creme, -6.8);
      toit(A, mat, -W / 2, W / 2, egout, faite, 6.8, pierre, tuile);
      moellons(A, mat, -W / 2, W / 2, 3.4, egout - 0.2, 0, [[-2.2, 2.2, 3.4, 6.2], [-0.8, 0.8, 6.7, 8.5]]);
      lucarne(A, o, -0.25, egout - 0.1, 0.12, 1.5, tuile);
      // fenêtre du 2e étage et ses volets de bois
      fenetre(A, 0, 7.55, 0.7, 1.25, 0.02);
      for (const c of [-1, 1]) volet(A, c * 0.62, 7.55, 0.4, 1.35, 0.1, 0xa8763f);
      A.box(1.1, 0.14, 0.2, 0, 8.36, 0.1, mat(0xc9c2b2));
      // loggia : plancher, piliers crème, garde-corps à lames, fond sombre, toit de zinc bombé à nervures
      A.box(W + 0.5, 0.24, 1.1, -0.2, 3.5, 0.55, creme);
      A.box(W, 1.8, 0.04, 0, 4.5, 0.05, noir);
      for (const x of [-W / 2 - 0.3, -0.85, W / 2]) A.box(0.28, 1.95, 0.28, x, 4.58, 0.92, creme);
      for (let y = 3.75; y < 4.55; y += 0.2) A.box(W + 0.3, 0.14, 0.06, -0.15, y, 1.04, bois);
      A.box(W + 0.4, 0.09, 0.12, -0.15, 4.62, 1.04, fonce);
      enseigne(S, "À VENDRE", 1.1, 0.5, 0.25, 5.05, 0.12, "#1f2f55", "#ffffff");
      A.box(W + 0.7, 0.12, 1.35, -0.2, 5.6, 0.62, zinc);
      for (const [dy, k] of [[0.17, 0.84], [0.33, 0.62], [0.47, 0.36]]) A.box((W + 0.7) * k, 0.18, 1.3 - dy, -0.2, 5.56 + dy, 0.62 - dy / 2, zinc);
      for (let i = -4; i <= 4; i += 1) A.box(0.035, 0.05, 1.36, -0.2 + i * 0.52, 5.68, 0.63, fonce);
      // rez-de-chaussée : bardage à lames, enseigne, porte vitrée, auvent rouge à gauche, ardoise de menu
      A.box(W, 3.38, 0.1, 0, 1.69, 0.04, bois);
      for (let x = -W / 2 + 0.2; x < W / 2; x += 0.24) A.box(0.015, 3.3, 0.012, x, 1.67, 0.095, fonce);
      enseigne(S, "RESTAURANT", 1.9, 0.34, 1.0, 2.98, 0.11, "#23252a", "#f2efe6");
      enseigne(S, "Grande salle intérieure", 1.9, 0.24, 1.0, 2.66, 0.11, "#23252a", "#d9d4c8");
      A.box(1.05, 2.15, 0.06, 0.95, 1.08, 0.11, fonce); A.box(0.8, 1.35, 0.04, 0.95, 1.4, 0.15, VITRE()); eclat(A, 0.95, 1.4, 0.8, 1.35, 0.175);
      A.box(0.06, 0.22, 0.06, 0.55, 1.05, 0.18, zinc);
      fenetre(A, -0.55, 1.6, 0.8, 1.05, 0.06);
      A.quad([-W / 2 - 0.5, 2.5, 1.35], [0.15, 2.5, 1.35], [0.15, 3.05, 0.1], [-W / 2 - 0.5, 3.05, 0.1], rouge);
      A.box(W / 2 + 0.65, 0.2, 0.04, (-W / 2 - 0.35) / 2, 2.42, 1.36, rouge);
      A.box(0.75, 1.0, 0.06, -1.55, 1.25, 0.14, fonce); A.box(0.6, 0.82, 0.04, -1.55, 1.25, 0.18, noir);
      A.add(new THREE.CylinderGeometry(0.375, 0.375, 0.05, 16, 1, false, Math.PI / 2, Math.PI), fonce, -1.55, 1.75, 0.14, 0, Math.PI / 2);
      for (const y of [1.0, 1.2, 1.4, 1.55]) A.box(0.42, 0.025, 0.02, -1.55, y, 0.21, creme);
      lanterne(A, -0.05, 2.0, 0.08);
      pot(A, W / 2 - 0.2, 0.5, 0.45);
      cable(A, [W / 2 - 0.08, egout - 0.15, 0.08], [W / 2 - 0.08, 0.05, 0.08], 0.055, 0x555b62);
      cable(A, [-W / 2, 6.45, 0.07], [W / 2, 6.6, 0.07]);
    },
  },

  // ——— Extrémité droite de l'immeuble blanc voisin de l'agence : 2,7 m de façade (le reste est l'emprise 29, à gauche)
  31: {
    arete: 23,
    plan(A, S, W, D, o) {
      const { mat, corps, cable } = o;
      const blanc = mat(0xeceae4), pierre = mat(0x9b978d), vert = mat(0x2f4f3a), ocre = mat(0x9a5a34), tuile = mat(0x5d5f63), zinc = mat(0x9aa3a8), croix = mat(0x4f8a5a);
      const x0 = -1.1, x1 = 1.6, xm = 0.25, L = x1 - x0, egout = 8.4, faite = 11.7;
      corps(A, xm, L, egout, 3.9, blanc);
      corps(A, 1.3, 3.0, egout, D - 3.9, blanc, -3.9);                 // volume arrière, non visible sur les photos
      toit(A, mat, x0, x1, egout, faite, 7.8, blanc, tuile);
      // corniche ouvragée sous le toit
      A.box(L, 0.16, 0.22, xm, egout - 0.55, 0.11, ocre);
      for (let x = x0 + 0.12; x < x1; x += 0.2) A.box(0.08, 0.2, 0.18, x, egout - 0.37, 0.1, mat(0xc9b48a));
      A.box(0.55, 0.05, 0.5, xm, egout + 0.9, -1.0, mat(0x6f93b0, { metalness: 0.5 }));                                  // fenêtre de toit
      // croix verte (boîtier métallique à auvent), sans inscription
      const cx = 0.35, cy = 5.05;
      A.box(0.85, 0.85, 0.12, cx, cy, 0.08, mat(0x8d938f));
      A.box(0.72, 0.24, 0.06, cx, cy, 0.17, croix); A.box(0.24, 0.72, 0.06, cx, cy, 0.17, croix);
      A.box(1.02, 0.07, 0.36, cx, cy + 0.5, 0.17, vert);
      // bandeau vert de la boutique voisine (son texte est sur l'emprise 29), lampe, pilier de pierre à joints
      A.box(L - 0.2, 0.75, 0.1, xm - 0.08, 2.95, 0.06, vert);
      A.box(L - 0.2, 0.05, 0.14, xm - 0.08, 3.35, 0.08, pierre);
      A.box(0.04, 0.04, 0.34, xm, 3.5, 0.17, zinc); A.box(0.22, 0.09, 0.12, xm, 3.47, 0.36, zinc);
      A.box(L - 0.15, 2.55, 0.14, xm - 0.08, 1.275, 0.06, pierre);
      for (let y = 0.42; y < 2.5; y += 0.42) A.box(L - 0.15, 0.018, 0.01, xm - 0.08, y, 0.137, mat(0x7d7a72));
      // descente de gouttière à droite et fils
      cable(A, [x1 - 0.08, egout - 0.1, 0.1], [x1 - 0.08, 0.05, 0.1], 0.055, 0x9aa3a8);
      cable(A, [x0, 3.95, 0.07], [x1 - 0.1, 3.85, 0.07]); cable(A, [x1 - 0.35, 3.85, 0.07], [x1 - 0.2, 4.35, 0.07]);
    },
  },
};
