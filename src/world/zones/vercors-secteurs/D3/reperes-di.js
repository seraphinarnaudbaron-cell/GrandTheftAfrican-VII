// Bâtiments de di (renfort de la zone D3). Emprises : 984, 759, 966, 734, 765. Seul di écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489). Repère local : x le long de la façade, y en haut, z vers la rue (façade à z = 0).

/** Toit à deux pans, faîtage parallèle à la façade, avec pignons. */
function toit(A, W, D, egout, faite, tuile, mur, deb = 0.45) {
  const x = W / 2, xd = x + 0.3, m = -D / 2, bas = egout - deb * (faite - egout) / (D / 2);
  A.quad([-xd, bas, deb], [xd, bas, deb], [xd, faite, m], [-xd, faite, m], tuile);
  A.quad([xd, bas, -D - deb], [-xd, bas, -D - deb], [-xd, faite, m], [xd, faite, m], tuile);
  A.tri([[x, egout, 0], [x, egout, -D], [x, faite, m]], mur);
  A.tri([[-x, egout, -D], [-x, egout, 0], [-x, faite, m]], mur);
  return { pan: (t) => [bas + t * (faite - bas), deb + t * (m - deb)], pente: Math.atan2(faite - bas, deb - m) };
}

export default {
  // Longue maison au toit d'ardoise très bas, fenêtres de toit et souche (photos 152047, 152052). Le bas de la façade est caché
  // par la haie et le jardin : mur nu, aucune porte ni fenêtre inventée.
  984: {
    arete: 7,
    plan(A, S, W, D, { mat, corps, VITRE, cable }) {
      const mur = mat(0xcfc9bd), ardoise = mat(0x2c2d31), zinc = mat(0x8e969c), cadre = mat(0xb9bcbf), egout = 2.6, faite = 7.3;
      corps(A, 0, W, egout, D, mur);
      const t = toit(A, W, D, egout, faite, ardoise, mur);
      for (const [u, h] of [[-0.3, 0.62], [0.02, 0.62], [-0.12, 0.3], [0.14, 0.3]]) {
        const [y, z] = t.pan(h);
        A.box(1.05, 0.08, 1.25, u * W, y + 0.07, z, cadre, 0, t.pente);
        A.box(0.85, 0.1, 1.05, u * W, y + 0.09, z, VITRE(), 0, t.pente);
      }
      const [yc, zc] = t.pan(0.85);
      A.box(0.6, 1.3, 0.6, -0.18 * W, yc + 0.4, zc, mat(0x9b9288)); A.box(0.75, 0.12, 0.75, -0.18 * W, yc + 1.1, zc, zinc);
      cable(A, [-W / 2, egout - 0.1, 0.45], [W / 2, egout - 0.1, 0.45], 0.06, 0x8e969c);
    },
  },
  // Petite maison derrière la gare routière : toit sombre, pignon clair à bois apparents, grand panneau blanc au pied (photos 144757, 144915).
  759: {
    arete: 0,
    plan(A, S, W, D, { mat, corps, cable }) {
      const creme = mat(0xe4ddcc), bois = mat(0x4a3426), ardoise = mat(0x4a4139), pierre = mat(0x8f887c), egout = 3.6, faite = 6.9;
      corps(A, 0, W, egout, D, creme);
      toit(A, W, D, egout, faite, ardoise, creme);
      for (const s of [-1, 1]) {   // bois des pignons : poinçon et deux contrefiches
        const x = s * (W / 2 + 0.04);
        A.box(0.08, faite - egout - 0.2, 0.14, x, (egout + faite) / 2 - 0.1, -D / 2, bois);
        A.box(0.08, 0.14, D * 0.8, x, egout + 0.12, -D / 2, bois);
        for (const c of [-1, 1]) cable(A, [x, egout + 0.15, -D / 2 + c * D * 0.25], [x, egout + 1.7, -D / 2], 0.06, 0x4a3426);
      }
      A.box(W, 1.0, 0.18, 0, 0.5, 0.06, pierre);
      A.box(W * 0.68, 1.35, 0.05, W * 0.08, 1.75, 0.05, mat(0xf4f3ee));
      for (let i = 0; i < 3; i += 1) A.box(W * 0.5, 0.05, 0.02, W * 0.08, 1.45 + i * 0.3, 0.09, mat(0x8a8f96));
      cable(A, [-W / 2, egout - 0.08, 0.3], [W / 2, egout - 0.08, 0.3], 0.05, 0x6b6f73);
      cable(A, [-W / 2 + 0.12, egout - 0.1, 0.12], [-W / 2 + 0.12, 0.1, 0.12], 0.05, 0x6b6f73);
    },
  },
  // Entrée « L'Agence » : perron, auvent bleu nuit sur deux poteaux, bardage sombre et piliers clairs à l'étage (photos 144817, 144827).
  966: {
    arete: 1,
    plan(A, S, W, D, { mat, corps, enseigne, VITRE, eclat, cable }) {
      const sombre = mat(0x3a3534), joint = mat(0x24201f), nuit = mat(0x252840), beton = mat(0xcbc8c0), marche = mat(0x8d8a84), fer = mat(0x2b2d33);
      corps(A, 0, W, 6.6, D, mat(0x55504c));
      for (const [y, h] of [[4.15, 1.05], [6.25, 0.7]]) {   // deux bandeaux de bardage à lames verticales
        A.box(W, h, 0.14, 0, y, 0.05, sombre);
        for (let x = -W / 2 + 0.12; x < W / 2; x += 0.16) A.box(0.015, h, 0.012, x, y, 0.126, joint);
      }
      A.box(W, 1.22, 0.04, 0, 5.29, 0.02, VITRE()); eclat(A, 0, 5.29, W, 1.22, 0.045);
      for (const x of [-W / 2 + 0.14, 0.05, W / 2 - 0.14]) A.box(0.24, 1.22, 0.14, x, 5.29, 0.08, beton);
      A.box(W, 0.28, 0.2, 0, 3.45, 0.1, mat(0xd8d9d4));   // bande claire au-dessus de l'entrée
      // auvent et enseigne
      A.box(W - 0.1, 0.5, 1.1, 0, 3.05, 0.55, nuit);
      enseigne(S, "L'Agence", W * 0.72, 0.4, 0.1, 3.05, 1.11, "#252840", "#f4f4f4");
      for (const x of [-W / 2 + 0.2, W / 2 - 0.2]) A.box(0.09, 2.8, 0.09, x, 1.4, 1.02, nuit);
      // porte vitrée en retrait et perron
      A.box(1.5, 1.95, 0.08, 0.35, 1.9, 0.03, fer); A.box(1.3, 1.82, 0.05, 0.35, 1.86, 0.08, VITRE()); eclat(A, 0.35, 1.86, 1.3, 1.82, 0.11);
      A.box(0.06, 1.82, 0.04, 0.35, 1.86, 0.12, fer); A.box(0.05, 0.3, 0.05, 0.5, 1.8, 0.15, beton);
      for (let i = 0; i < 6; i += 1) A.box(1.7, 0.15 * (i + 1), 0.28, 0.2, 0.075 * (i + 1), 1.9 - i * 0.28, marche);
      A.box(0.6, 1.0, 0.5, -W / 2 + 0.32, 0.5, 0.25, mat(0x9d9484));
      for (const x of [-0.65, 1.05]) {
        cable(A, [x, 1.0, 2.0], [x, 1.9, 0.45], 0.025, 0x2b2d33);
        for (const [z, y] of [[2.0, 0.1], [1.2, 0.6], [0.45, 0.9]]) cable(A, [x, y, z], [x, y + 0.95, z], 0.02, 0x2b2d33);
      }
    },
  },
  // Long chalet bas à gauche du parking : bardage brun, grand toit d'ardoise à fenêtres de toit, souche blanche à gradins, bandeau sombre
  // (photos 144842, 144857, vues de loin et en partie masquées : positions des baies approchées).
  734: {
    arete: 10,
    plan(A, S, W, D, { mat, corps, fenetre, enseigne, VITRE, cable }) {
      const bois = mat(0x8a4b2a), lame = mat(0x5e311b), ardoise = mat(0x3a3b40), blanc = mat(0xe9e6de), egout = 3.3, faite = 8.0;
      corps(A, 0, W, egout, D, bois);
      const t = toit(A, W, D, egout, faite, ardoise, bois, 0.6);
      for (let y = 0.25; y < egout; y += 0.24) A.box(W, 0.02, 0.02, 0, y, 0.01, lame);
      for (const u of [-0.1, 0.18, 0.34]) {
        const [y, z] = t.pan(0.45);
        A.box(0.8, 0.1, 0.9, u * W, y + 0.08, z, VITRE(), 0, t.pente);
      }
      const [yc, zc] = t.pan(0.7);
      A.box(0.9, 1.6, 0.8, -0.36 * W, yc + 0.5, zc, blanc);
      for (const [l, y] of [[1.15, 1.34], [0.85, 1.5], [0.55, 1.66]]) A.box(l, 0.16, 1.0, -0.36 * W, yc + y, zc, blanc);
      A.box(W * 0.62, 0.42, 0.06, -0.14 * W, 2.75, 0.06, mat(0x23252b));
      enseigne(S, "SPÉCIALITÉS MONTAGNARDES", W * 0.55, 0.3, -0.14 * W, 2.75, 0.1, "#23252b", "#eeeeea");
      for (const u of [-0.36, -0.14, 0.14]) fenetre(A, u * W, 1.5, 1.2, 1.2, 0);
      A.box(1.1, 2.2, 0.1, 0.34 * W, 1.1, 0.04, lame); A.box(0.7, 0.9, 0.04, 0.34 * W, 1.55, 0.11, VITRE());
      cable(A, [-W / 2, egout - 0.15, 0.6], [W / 2, egout - 0.15, 0.6], 0.06, 0x55585e);
      for (const x of [-W / 2 + 0.15, W / 2 - 0.15]) cable(A, [x, egout - 0.2, 0.12], [x, 0.1, 0.12], 0.05, 0x55585e);
    },
  },
  // Immeuble crème étroit : passage couvert au rez-de-chaussée, deux balcons filants à garde-corps noirs, volets roulants blancs,
  // dernier étage sous corniche et toit d'ardoise (photo 144907).
  765: {
    arete: 15,
    plan(A, S, W, D, { mat, corps, enseigne, VITRE, eclat, pot, cable }) {
      const creme = mat(0xe6d2a6), corniche = mat(0xd9c9a4), blanc = mat(0xeeeae0), fer = mat(0x1c1d20), ombre = mat(0x6e604a), noir = mat(0x2a251e), ardoise = mat(0x34373d);
      corps(A, 0, W, 13.2, D, creme);
      // passage : ouverture sombre, joues et linteau en béton
      const px = -W * 0.09, pl = W * 0.72;
      A.box(pl, 3.0, 0.04, px, 1.5, 0.02, ombre); A.box(pl * 0.3, 2.3, 0.02, px + pl * 0.3, 1.15, 0.05, noir);
      for (const c of [-1, 1]) A.box(0.22, 3.0, 0.5, px + c * (pl / 2 + 0.11), 1.5, 0.25, corniche);
      A.box(pl + 0.5, 0.7, 0.9, px, 3.35, 0.45, corniche);
      // étages : baies à volets roulants, balcons filants
      for (const [i, sol] of [3.75, 6.85].entries()) {
        for (const [j, u] of [-0.22, 0.24].entries()) {
          const x = u * W, ouverte = i === 1 && j === 1;
          A.box(1.1, 2.2, 0.07, x, sol + 1.2, 0.03, corniche);
          if (ouverte) { A.box(0.92, 2.05, 0.04, x, sol + 1.15, 0.07, noir); }
          else { A.box(0.92, 2.05, 0.05, x, sol + 1.15, 0.07, blanc); for (let y = 0.3; y < 2.1; y += 0.18) A.box(0.92, 0.012, 0.01, x, sol + y, 0.1, corniche); }
        }
        A.box(W - 0.3, 0.18, 1.0, -0.1, sol, 0.5, corniche);
        for (let x = -W / 2 + 0.1; x <= W / 2 - 0.3; x += 0.17) A.box(0.025, 0.95, 0.025, x, sol + 0.57, 0.97, fer);
        A.box(W - 0.3, 0.06, 0.07, -0.1, sol + 1.07, 0.97, fer); A.box(W - 0.3, 0.04, 0.04, -0.1, sol + 0.18, 0.97, fer);
      }
      A.box(0.6, 0.05, 0.5, 0, 7.6, 0.55, blanc); A.box(0.05, 0.7, 0.05, 0, 7.2, 0.55, fer);   // petite table
      pot(A, W * 0.36, 0.6, 0.35, 0x3a3c40);
      // corniche, dernier étage, toit
      A.box(W + 0.4, 0.3, 0.7, 0, 10.2, 0.2, corniche);
      for (const u of [-0.16, 0.2]) { A.box(1.0, 1.25, 0.07, u * W, 11.7, 0.03, corniche); A.box(0.85, 1.1, 0.04, u * W, 11.7, 0.07, VITRE()); eclat(A, u * W, 11.7, 0.85, 1.1, 0.095); A.box(0.85, 0.7, 0.03, u * W, 11.9, 0.11, blanc); }
      A.box(W + 0.3, 0.22, 0.6, 0, 13.15, 0.15, corniche);
      const x = W / 2 + 0.2, m = -D / 2;
      A.quad([-x, 13.25, 0.45], [x, 13.25, 0.45], [x - 1.2, 15.7, m], [-x + 1.2, 15.7, m], ardoise);
      A.quad([x, 13.25, -D - 0.3], [-x, 13.25, -D - 0.3], [-x + 1.2, 15.7, m], [x - 1.2, 15.7, m], ardoise);
      A.tri([[x, 13.25, 0.45], [x, 13.25, -D - 0.3], [x - 1.2, 15.7, m]], ardoise);
      A.tri([[-x, 13.25, -D - 0.3], [-x, 13.25, 0.45], [-x + 1.2, 15.7, m]], ardoise);
      cable(A, [W * 0.4, 13.0, 0.12], [W * 0.4, 0.1, 0.12], 0.07, 0x8e8a80);
      A.box(0.9, 0.5, 0.06, W * 0.36, 2.35, 0.12, mat(0x24499a));
      enseigne(S, "ENTRÉE →", 0.75, 0.3, W * 0.36, 1.85, 0.16, "#8b929c", "#ffffff");
    },
  },
};
