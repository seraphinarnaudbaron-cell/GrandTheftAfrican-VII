// Bâtiments de remi (renfort de la zone C3, #826). Emprises : 735, 26, 593, 594, 198. Seul remi écrit ce fichier. Aucun import.
// Dessinés d'après les captures de claude/vercors-zones/C3.md. 198 n'est PAS défini : sur 145902 et 145907 la maison est cachée par une
// palissade et des sapins, il n'y a rien à reproduire (le bâtiment procédural reste en place).
export default {
  // 735 : annexe basse blanche à toit plat (photos 144933, 145009), deux panneaux d'affichage. La base BD dit 6,9 m, la photo montre un seul niveau.
  735: {
    arete: 0,
    plan(A, S, W, D, { mat, enseigne }) {
      const blanc = mat(0xf2f1ec), gris = mat(0xb8b5ad), fer = mat(0x3a3d40);
      A.box(W, 5.2, D, 0, 0.8, -D / 2, blanc);                              // du sous-sol au toit plat à 3,4 m
      A.box(W + 0.7, 0.28, D + 0.5, 0, 3.52, -D / 2 + 0.15, blanc);          // dalle en débord
      A.box(W + 0.74, 0.07, D + 0.54, 0, 3.69, -D / 2 + 0.15, fer);
      A.box(0.2, 3.4, 0.2, -W / 2 + 0.6, 1.7, 0.12, blanc);                  // pilier
      for (const [x, fond] of [[0.35, "#e9e4ee"], [1.95, "#8a5a8e"]]) {      // affiches sous verre (sans logo ni marque)
        A.box(1.25, 1.65, 0.07, x, 1.45, 0.05, fer);
        enseigne(S, "AGENDA", 1.1, 1.5, x, 1.45, 0.1, fond, x > 1 ? "#f4f0f6" : "#4a3a55");
      }
      A.box(W, 0.35, 0.12, 0, 0.17, 0.06, gris);                             // soubassement
    },
  },
  // 26 : maison blanche à toit d'ardoise en croupe, volets brun-rouge (photos 145029, 145117), entrée en retrait à gauche.
  26: {
    arete: 9,
    plan(A, S, W, D, { mat, fenetre, volet, VITRE, eclat, lanterne, cable, pot }) {
      const blanc = mat(0xefece4), ardoise = mat(0x4a4c52), pierre = mat(0xb9ae9b), bois = mat(0x6e3a2a), cadre = mat(0xf5f3ee);
      const x0 = -1.9, x1 = 2.15, cx = (x0 + x1) / 2, l = x1 - x0, egout = 7.0, faite = 10.2, d = 0.35;
      A.box(l, egout + 2, D, cx, egout / 2 - 1, -D / 2, blanc);
      // toit en croupe : faîtage parallèle à la façade, quatre pans
      const a = [x0 - d, egout, d], b = [x1 + d, egout, d], c = [x1 + d, egout, -D - d], e = [x0 - d, egout, -D - d], g = [x0 + 0.5, faite, -D / 2], h = [x1 - 0.5, faite, -D / 2];
      A.quad(a, b, h, g, ardoise); A.quad(c, e, g, h, ardoise); A.tri([b, c, h], ardoise); A.tri([e, a, g], ardoise);
      A.box(l + 2 * d, 0.14, 0.12, cx, egout - 0.05, d - 0.04, cadre);       // planche de rive
      A.box(0.45, 1.3, 0.45, x1 - 0.35, 9.2, -1.6, blanc); A.box(0.56, 0.12, 0.56, x1 - 0.35, 9.9, -1.6, ardoise);   // cheminée
      A.box(0.6, 0.45, 0.1, cx + 0.3, 8.0, -0.55, VITRE());                  // fenêtre de toit
      // étage : deux fenêtres, volets fermés ; premier : fenêtres ; bas : volets ouverts
      for (const x of [cx - 0.95, cx + 0.95]) {
        fenetre(A, x, 5.35, 0.8, 1.35, 0);
        for (const s of [-1, 1]) volet(A, x + s * 0.205, 5.35, 0.4, 1.37, 0.17, 0x7b3f2c);
        fenetre(A, x, 2.1, 0.8, 1.25, 0);
        for (const s of [-1, 1]) volet(A, x + s * 0.66, 2.1, 0.4, 1.3, 0.08, 0x7b3f2c);
        for (const y of [4.6, 1.4]) A.box(1.0, 0.08, 0.2, x, y, 0.1, pierre);
      }
      A.box(l, 1.2, 0.06, cx, 0.6, 0.02, pierre);                            // soubassement
      cable(A, [x1 - 0.1, egout - 0.1, 0.12], [x1 - 0.1, 0, 0.12], 0.05, 0x9aa3a8);
      // entrée à gauche : volume bas, porte vitrée, auvent de verre, perron
      const gx = (-6.3 + x0) / 2, gl = x0 + 6.3;
      A.box(gl, 5.4, D - 0.6, gx, 0.7, -0.6 - (D - 0.6) / 2, blanc);
      A.box(gl + 0.3, 0.16, 1.0, gx, 3.45, -0.3, ardoise);
      A.box(1.6, 2.35, 0.07, x0 - 1.0, 1.35, -0.56, cadre); A.box(1.4, 2.2, 0.08, x0 - 1.0, 1.3, -0.54, VITRE()); eclat(A, x0 - 1.0, 1.3, 1.4, 2.2, -0.49);
      A.box(0.05, 2.2, 0.05, x0 - 1.0, 1.3, -0.48, bois); A.box(0.06, 0.4, 0.06, x0 - 0.85, 1.2, -0.45, mat(0xb8bcc0));
      A.box(1.9, 0.05, 0.9, x0 - 1.0, 2.75, -0.15, VITRE());
      for (const h of [0.08, 0.2]) A.box(2.2 - h, 0.12, 0.8 - h * 2, x0 - 1.0, h, -0.2, pierre);
      lanterne(A, x0 + 0.05, 3.9, 0); pot(A, x0 - 2.1, -0.2, 0.5);
    },
  },
  // 593 : aile blanche de l'immeuble (photos 144933, 145009), largement masquée par les arbres : trois rangées de fenêtres, hauteur BD 6,7 m.
  593: {
    arete: 1,
    plan(A, S, W, D, { mat, fenetre, corps }) {
      const blanc = mat(0xefeee9), bandeau = mat(0xd6d3ca);
      corps(A, 0, W, 6.7, D, blanc);
      A.box(W + 0.2, 0.18, D + 0.2, 0, 6.78, -D / 2, bandeau);
      for (const y of [1.35, 3.55, 5.55]) for (const x of [-2.7, -0.9, 0.9, 2.7]) fenetre(A, x, y, 1.0, 1.15, 0);
      A.box(1.6, 6.7, 0.25, 0, 3.35, 0.1, blanc);                            // avancée centrale
      for (const y of [1.35, 3.55, 5.55]) fenetre(A, 0, y, 1.2, 1.15, 0.2);
    },
  },
  // 594 : long immeuble blanc (photo 145009) : quatre niveaux, travées en saillie, quelques stores bruns, souches de cheminée. L'emprise
  // continue à droite de l'arête 1, jusqu'à x = +27,4 m en repère local.
  594: {
    arete: 1,
    plan(A, S, W, D, { mat, fenetre, corps, cable }) {
      const blanc = mat(0xf1f0eb), bandeau = mat(0xcfccc3), store = mat(0x8a735c), brique = mat(0xe4e1d8), fer = mat(0x55585c);
      const x0 = -W / 2, x1 = 27.4, l = x1 - x0, cx = (x0 + x1) / 2, H = 9.5;
      corps(A, cx, l, H, D, blanc);
      A.box(l + 0.3, 0.2, D + 0.3, cx, H + 0.1, -D / 2, bandeau);
      const niveaux = [1.25, 3.55, 5.85, 8.15], pas = l / 13;
      for (let i = 0; i < 13; i += 1) {
        const x = x0 + (i + 0.5) * pas, saillie = i % 3 === 1, z = saillie ? 0.35 : 0;
        if (saillie) A.box(pas * 0.85, H - 2.2, 0.35, x, 2.2 + (H - 2.2) / 2, 0.175, blanc);
        for (const [j, y] of niveaux.entries()) {
          const w = saillie ? 1.6 : 0.95, zf = j === 0 ? 0 : z;
          fenetre(A, x, y, w, 1.2, zf);
          if ((i * 7 + j * 3) % 5 === 0) A.box(w, 0.45, 0.05, x, y + 0.38, zf + 0.15, store);
        }
      }
      for (let i = 0; i < 6; i += 1) { const x = x0 + 2.5 + i * (l - 5) / 5; A.box(0.9, 1.0, 0.7, x, H + 0.65, -D / 2, brique); cable(A, [x, H + 1.15, -D / 2], [x, H + 2.1, -D / 2], 0.025, 0x55585c); }
      A.box(l, 0.5, 0.1, cx, 0.25, 0.05, fer);
    },
  },
};
