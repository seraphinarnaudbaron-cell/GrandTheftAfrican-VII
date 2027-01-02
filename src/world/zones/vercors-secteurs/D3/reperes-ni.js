// Bâtiments de ni (renfort de la zone D3). Emprises : 1857, 995, 1017, 1020. Seul ni écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489). Proportions estimées à l'œil sur images/travail_indien/ (NON mesurées).

// Pignon et toit à deux pans : egout/faite en mètres, deb = débord.
function toit(A, W, D, egout, faite, deb, pignon, couverture, rive) {
  A.tri([[-W / 2, egout, 0], [W / 2, egout, 0], [0, faite, 0]], pignon);
  A.tri([[W / 2, egout, -D], [-W / 2, egout, -D], [0, faite, -D]], pignon);
  const bas = egout - deb * (faite - egout) / (W / 2);
  for (const s of [-1, 1]) {
    const bx = s * (W / 2 + deb);
    A.quad([bx, bas + 0.14, 0.8], [0, faite + 0.22, 0.8], [0, faite + 0.22, -D - 0.3], [bx, bas + 0.14, -D - 0.3], couverture);
    A.quad([bx, bas - 0.04, 0.82], [0, faite + 0.04, 0.82], [0, faite + 0.22, 0.82], [bx, bas + 0.14, 0.82], rive);
    for (const t of [0.15, 0.55]) A.box(0.16, 0.3, 0.75, s * W / 2 * (1 - t), egout + t * (faite - egout) - 0.2, 0.38, rive); // pannes
  }
}

export default {
  // ——— Grand immeuble blanc à pignon de tuiles rouges (photos 151914, 151908)
  1857: {
    arete: 3,
    plan(A, S, W, D, { mat, fenetre, corps, VITRE, cable }) {
      const blanc = mat(0xe9e6de), rouge = mat(0x9c4a36), brun = mat(0x4a2f24), zinc = mat(0x8f979c), egout = 9.2, faite = 15.4;
      corps(A, 0, W, egout, D, blanc);
      toit(A, W, D, egout, faite, 0.6, rouge, mat(0x55413a), brun);
      // trois niveaux : petites fenêtres par paires, portes-balcons à gauche
      for (const y of [1.6, 4.5, 7.4]) {
        for (const x of [-0.9, 0.1, 1.9, 2.9]) { fenetre(A, x, y, 0.62, 0.95, 0); A.box(0.2, 0.85, 0.01, x - 0.18, y, 0.108, mat(0xf1ede2)); }
        for (const x of [4.3, 4.9]) fenetre(A, x, y + 0.2, 0.4, 0.45, 0);
        fenetre(A, -3.6, y, 1.3, 1.9, 0);
        A.box(2.6, 0.14, 0.9, -3.6, y - 1.05, 0.45, mat(0xcfcac0));
        A.box(2.6, 0.07, 0.07, -3.6, y - 0.05, 0.88, brun);
        for (let x = -4.85; x <= -2.3; x += 0.18) A.box(0.04, 0.95, 0.04, x, y - 0.55, 0.88, brun);
      }
      // bandeau d'encadrement, fenêtres du pignon et deux œils-de-bœuf
      A.box(W, 0.16, 0.12, 0, egout, 0.04, mat(0xd8d3c8));
      for (const [x, y] of [[-2.4, 10.3], [0, 10.3], [2.4, 10.3], [-1.1, 12.2], [1.3, 12.2]]) {
        A.box(0.9, 1.0, 0.06, x, y, 0.03, blanc); A.box(0.72, 0.82, 0.04, x, y, 0.07, VITRE()); A.box(0.04, 0.82, 0.02, x, y, 0.1, blanc);
      }
      A.box(0.45, 0.45, 0.04, 0, 13.9, 0.05, VITRE());
      for (const x of [-2.6, 3.0]) { A.box(0.6, 1.5, 0.6, x, 14.2 - Math.abs(x) * 0.35, -2.5, mat(0x6e6a64)); A.box(0.75, 0.14, 0.75, x, 15.0 - Math.abs(x) * 0.35, -2.5, zinc); }
      cable(A, [W / 2 - 0.15, egout, 0.12], [W / 2 - 0.15, 0.1, 0.12], 0.05, 0x8f979c);
    },
  },

  // ——— Chalet du 152036 : rez en pierre et enduit, deux balcons filants, volets orange, pignon bois
  995: {
    arete: 7,
    plan(A, S, W, D, { mat, fenetre, corps, volet, balcon, lanterne, VITRE, cable }) {
      const enduit = mat(0xe8e2d0), bois = mat(0xc47a35), fonce = mat(0x8a4f22), pierre = mat(0xb59c74), egout = 5.4, faite = 8.9;
      corps(A, 0, W, egout, D, enduit);
      toit(A, W, D, egout, faite, 0.9, bois, mat(0x4c4a4c), mat(0xf1ede4));
      // soubassement en pierres et porte de garage en bois à lames
      A.box(W, 0.9, 0.08, 0, 0.45, 0.03, pierre);
      A.box(3.0, 2.2, 0.1, -2.9, 1.1, 0.08, bois);
      for (let x = -4.3; x <= -1.45; x += 0.28) A.box(0.03, 2.2, 0.02, x, 1.1, 0.14, fonce);
      A.box(0.05, 2.2, 0.03, -2.9, 1.1, 0.15, fonce);
      for (const x of [1.0, 3.6]) { fenetre(A, x, 1.45, 0.9, 1.0, 0); for (const c of [-1, 1]) volet(A, x + c * 0.75, 1.45, 0.5, 1.06, 0.09); }
      // rideaux clairs derrière les vitres de l'étage
      for (const x of [-3.2, 0.2, 3.5]) for (const c of [-1, 1]) A.box(0.26, 1.55, 0.01, x + c * 0.36, 3.75, 0.108, mat(0xeee9dc));
      // étage : trois portes-fenêtres à volets ouverts
      for (const x of [-3.2, 0.2, 3.5]) { fenetre(A, x, 3.75, 1.05, 1.7, 0); for (const c of [-1, 1]) volet(A, x + c * 0.85, 3.75, 0.52, 1.76, 0.09); }
      balcon(A, 0, 2.75, W * 0.98, 0, 0x5a3420, 0.9);
      // pignon : bardage à lames, deux portes-fenêtres, balcon
      for (let x = -4.8; x <= 4.8; x += 0.4) A.box(0.03, Math.max(0.2, (faite - egout) * (1 - Math.abs(x) / (W / 2))), 0.02, x, egout + (faite - egout) * (1 - Math.abs(x) / (W / 2)) / 2, 0.02, fonce);
      for (const x of [-0.8, 1.3]) { fenetre(A, x, 6.25, 0.85, 1.5, 0); volet(A, x + (x < 0 ? -0.72 : 0.72), 6.25, 0.45, 1.55, 0.09); }
      balcon(A, 0, 5.25, W * 0.6, 0, 0x5a3420, 0.8);
      // porche d'entrée à gauche : auvent, porte vitrée, marches, lanterne
      A.box(1.9, 2.7, 1.2, -W / 2 - 0.95, 1.95, -0.9, enduit);
      A.quad([-W / 2 - 2.1, 3.25, 0.1], [-W / 2, 3.9, 0.1], [-W / 2, 3.9, -1.8], [-W / 2 - 2.1, 3.25, -1.8], mat(0x4c4a4c));
      A.box(0.95, 2.1, 0.06, -W / 2 - 1.0, 1.65, -0.27, mat(0xf4f1ea)); A.box(0.7, 1.7, 0.04, -W / 2 - 1.0, 1.7, -0.22, VITRE());
      A.box(0.06, 0.18, 0.06, -W / 2 - 0.7, 1.55, -0.18, mat(0x3c3c3c));
      for (let i = 0; i < 3; i += 1) A.box(1.5, 0.2, 0.3, -W / 2 - 1.0, 0.1 + i * 0.2, 0.6 - i * 0.3, mat(0x9a958c));
      lanterne(A, -W / 2 - 0.25, 2.5, -0.25);
      cable(A, [W / 2 - 0.1, egout, 0.1], [W / 2 - 0.1, 0.1, 0.1], 0.05, 0x8f979c);
    },
  },

  // ——— Chalet à bardage vertical et toit en tôle sombre (photos 152143, 152149)
  1017: {
    arete: 2,
    plan(A, S, W, D, { mat, fenetre, corps, VITRE, cable }) {
      const bois = mat(0xb0764a), joint = mat(0x7a4c30), tole = mat(0x33363a), brun = mat(0x3d2a1e), egout = 7.4, faite = 10.2, prof = Math.max(D, 2.7);
      corps(A, 0, W, egout, prof, bois);
      toit(A, W, prof, egout, faite, 0.95, bois, tole, tole);
      for (let x = -W / 2 + 0.22; x < W / 2; x += 0.24) {
        const haut = egout + (faite - egout) * (1 - Math.abs(x) / (W / 2));
        A.box(0.025, haut - 0.1, 0.02, x, haut / 2, 0.015, joint);
      }
      for (const y of [2.6, 5.15]) A.box(W, 0.09, 0.06, 0, y, 0.05, joint);
      // trois fenêtres superposées à cadre sombre, appui et garde-corps
      for (const y of [1.45, 4.05, 6.75]) {
        A.box(1.05, 1.55, 0.08, 0.35, y, 0.05, brun); A.box(0.86, 1.36, 0.04, 0.35, y, 0.1, VITRE()); A.box(0.05, 1.36, 0.03, 0.35, y, 0.13, brun);
        A.box(1.2, 0.08, 0.2, 0.35, y - 0.82, 0.12, brun); A.box(1.05, 0.05, 0.05, 0.35, y - 0.2, 0.2, tole);
      }
      // auvent bas à gauche et descente d'eau
      A.quad([-W / 2 - 1.6, 2.1, 1.0], [-W / 2 + 0.6, 2.75, 1.0], [-W / 2 + 0.6, 2.75, -0.2], [-W / 2 - 1.6, 2.1, -0.2], mat(0x6a4a36));
      A.box(0.14, 2.1, 0.14, -W / 2 - 1.45, 1.05, 0.85, joint);
      cable(A, [W / 2 - 0.08, egout, 0.1], [W / 2 - 0.08, 0.1, 0.1], 0.05, 0x33363a);
    },
  },

  // ——— Garage bas « Mécanique · Carrosserie » (photo 152131) : auvent en tôle, bandeau jaune, vitrage à carreaux
  1020: {
    arete: 0,
    plan(A, S, W, D, { mat, corps, enseigne, VITRE, eclat, cable }) {
      const creme = mat(0xd9cfae), tole = mat(0xc9c6bb), sombre = mat(0x55585a), cadre = mat(0x8a7f6a), h = 3.7;
      corps(A, 0, W, h, D, creme);
      for (let x = -W / 2 + 0.12; x < W / 2; x += 0.22) A.box(0.05, h - 0.1, 0.03, x, h / 2, 0.01, mat(0xcabf9c));
      // auvent débordant, bandeau nervuré et gouttière
      A.box(W + 0.5, 0.1, 1.3, 0, 3.05, 0.65, tole);
      A.box(W + 0.5, 0.55, 0.06, 0, 3.4, 1.3, tole);
      for (let x = -W / 2 - 0.2; x <= W / 2 + 0.2; x += 0.2) A.box(0.04, 0.55, 0.03, x, 3.4, 1.34, mat(0xaaa79d));
      A.box(W + 0.6, 0.12, 0.14, 0, 3.72, 1.32, sombre);
      A.box(W + 0.2, 0.14, D + 0.2, 0, h + 0.08, -D / 2, sombre);
      enseigne(S, "MÉCANIQUE · CARROSSERIE", W * 0.8, 0.36, 0, 2.68, 0.08, "#d9a41c", "#2b2418");
      // grande baie à carreaux et porte de service
      const bx = -0.45, bw = W - 1.5;
      A.box(bw + 0.12, 1.62, 0.06, bx, 1.55, 0.04, cadre); A.box(bw, 1.5, 0.04, bx, 1.55, 0.08, VITRE()); eclat(A, bx, 1.55, bw, 1.5, 0.11);
      for (let i = 0; i <= 4; i += 1) A.box(0.05, 1.5, 0.03, bx - bw / 2 + (i * bw) / 4, 1.55, 0.12, cadre);
      A.box(bw, 0.05, 0.03, bx, 1.8, 0.12, cadre);
      A.box(0.82, 2.25, 0.06, W / 2 - 0.55, 1.12, 0.05, mat(0xbfb59a)); A.box(0.6, 0.8, 0.02, W / 2 - 0.55, 1.6, 0.09, VITRE()); A.box(0.04, 0.16, 0.05, W / 2 - 0.85, 1.05, 0.11, sombre);
      cable(A, [-W / 2, 3.15, 1.3], [-W / 2, 0.1, 0.1], 0.06, 0x8f979c);
    },
  },
};
