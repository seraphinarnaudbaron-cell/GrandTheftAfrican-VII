// Bâtiments de wi (renfort de la zone E5). Emprises : 1772, 1702, 1769. Seul wi écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489). Repère local : x le long de la façade, y vers le haut, z vers la rue (façade à z = 0).
// Photos : 1702 -> 151213, 151218 ; 1769 -> 151224 (les deux maisons y sont LOINTAINES et en partie cachées). 1772 : non reconnue sur les photos.

export default {
  // ——— maison crème à pignon, toit sombre débordant, volets bruns, véranda de bois à petit pignon vert (151213, 151218)
  1702: {
    arete: 2,
    plan(A, S, W, D, { mat, fenetre, corps, volet, cable }) {
      const creme = mat(0xd9cfb4), toit = mat(0x4a4744), bois = mat(0x6e4426), vert = mat(0x3f5a48), zinc = mat(0x8f979b);
      const egout = 5.8, faite = 8.9, deb = 0.8, pente = (faite - egout) / (W / 2);
      corps(A, 0, W, egout, D, creme);
      A.tri([[-W / 2, egout, 0], [W / 2, egout, 0], [0, faite, 0]], creme);
      A.tri([[W / 2, egout, -D], [-W / 2, egout, -D], [0, faite, -D]], creme);
      for (const s of [-1, 1]) {
        const bx = s * (W / 2 + deb), by = egout - deb * pente;
        const a = [bx, by + 0.14, 0.9], b = [0, faite + 0.14, 0.9], c = [0, faite + 0.14, -D - 0.5], d = [bx, by + 0.14, -D - 0.5];
        if (s < 0) A.quad(a, b, c, d, toit); else A.quad(d, c, b, a, toit);
        cable(A, [bx, by + 0.1, 0.9], [0, faite + 0.1, 0.9], 0.09, 0x3b3330);   // planche de rive
        cable(A, [bx, by + 0.05, 0.9], [bx, by + 0.05, -D - 0.5], 0.07, 0x8f979b);   // gouttière
      }
      for (const x of [-2.5, -0.7, 1.6]) { fenetre(A, x, 4.7, 0.8, 0.95, 0); volet(A, x + 0.66, 4.7, 0.42, 1.0, 0.08, 0x9a5a34); }
      fenetre(A, 0, 7.0, 0.6, 0.6, 0);
      // véranda : poteaux, parois de bois, menuiseries vertes, petit pignon en avant
      const vx = -0.3, vw = 3.8, vz = 1.5, he = 2.6, hf = 3.5;
      A.box(vw, 1.0, vz, vx, 0.5, vz / 2, bois);
      for (const x of [-vw / 2, -vw / 6, vw / 6, vw / 2]) A.box(0.12, he, 0.12, vx + x, he / 2, vz, bois);
      A.box(vw, 0.1, 0.12, vx, 1.75, vz, vert); A.box(vw, 0.14, 0.14, vx, he, vz, vert);
      for (const x of [-vw / 3, 0, vw / 3]) fenetre(A, vx + x, 1.75, 0.9, 1.2, vz - 0.12);
      A.tri([[vx - vw / 2, he, vz], [vx + vw / 2, he, vz], [vx, hf, vz]], bois);
      for (const s of [-1, 1]) {
        const a = [vx + s * (vw / 2 + 0.3), he - 0.05, vz + 0.3], b = [vx, hf + 0.1, vz + 0.3], c = [vx, hf + 0.1, 0], d = [vx + s * (vw / 2 + 0.3), he - 0.05, 0];
        if (s < 0) A.quad(a, b, c, d, toit); else A.quad(d, c, b, a, toit);
        cable(A, a, b, 0.06, 0x3f5a48);
      }
      cable(A, [W / 2 - 0.15, egout - 0.1, 0.1], [W / 2 - 0.15, 0.1, 0.1], 0.05, 0x8f979b);   // descente
      A.box(0.5, 1.0, 0.5, -W / 4, faite - 0.6, -D / 2, zinc);   // souche de cheminée
    },
  },

  // ——— maison blanche, toit ardoise à quatre pans, cheminée, volet bleu sombre, balcon de bois à droite, clôture sombre (151224)
  1769: {
    arete: 2,
    plan(A, S, W, D, { mat, fenetre, balcon, corps, cable }) {
      const blanc = mat(0xe6e2d6), ardoise = mat(0x4f5663), bleu = mat(0x27364f), bois = mat(0x4f3a2c), fer = mat(0x33363a);
      const egout = 5.2, faite = 6.9, deb = 0.6, demi = Math.max(0.3, W / 2 - D / 2);
      corps(A, 0, W, egout, D, blanc);
      const x0 = -W / 2 - deb, x1 = W / 2 + deb, z0 = deb, z1 = -D - deb, f0 = [-demi, faite, -D / 2], f1 = [demi, faite, -D / 2];
      A.quad([x0, egout, z0], [x1, egout, z0], f1, f0, ardoise);   // pan avant
      A.quad([x1, egout, z1], [x0, egout, z1], f0, f1, ardoise);   // pan arrière
      A.tri([[x0, egout, z1], [x0, egout, z0], f0], ardoise);
      A.tri([[x1, egout, z0], [x1, egout, z1], f1], ardoise);
      for (const [a, b] of [[[x0, egout, z0], f0], [[x1, egout, z0], f1], [f0, f1]]) cable(A, a, b, 0.07, 0x6a7280);   // arêtiers et faîtage
      A.box(x1 - x0, 0.14, 0.14, 0, egout - 0.04, z0, fer);   // gouttière
      A.box(0.45, 1.3, 0.45, -W / 6, faite, -D / 2, blanc); A.box(0.6, 0.1, 0.6, -W / 6, faite + 0.72, -D / 2, fer);
      // étage : volet bleu fermé et une fenêtre ; rez-de-chaussée : deux ouvertures sombres
      A.box(1.0, 1.15, 0.08, 0.4, 3.9, 0.05, mat(0xf2efe8)); A.box(0.86, 1.02, 0.08, 0.4, 3.9, 0.09, bleu);
      A.box(0.03, 1.02, 0.02, 0.4, 3.9, 0.14, fer);
      fenetre(A, -2.4, 3.9, 0.9, 1.1, 0);
      for (const x of [-2.4, 0.4]) { fenetre(A, x, 1.35, 1.2, 1.1, 0); A.box(1.4, 0.09, 0.22, x, 0.68, 0.12, mat(0xbdb5a6)); }
      balcon(A, W / 2 - 1.1, 2.55, 2.2, 0, 0x4f3a2c);
      A.box(2.4, 0.14, 1.1, W / 2 - 1.1, 2.45, 0.55, bois);
      for (let x = -W / 2; x <= W / 2; x += 0.22) A.box(0.05, 1.0, 0.05, x, 0.5, 2.2, fer);
      A.box(W, 0.07, 0.07, 0, 1.0, 2.2, fer);
    },
  },

  // ——— petite annexe 4 x 4 m, hauteur inconnue, NON reconnue sur les photos : volontairement sobre (rien d'inventé)
  1772: {
    arete: 0,
    plan(A, S, W, D, { mat, corps, cable }) {
      const mur = mat(0x8a8276), toit = mat(0x4a4744), bois = mat(0x5a4332);
      corps(A, 0, W, 2.2, D, mur);
      A.quad([-W / 2 - 0.2, 2.25, 0.25], [W / 2 + 0.2, 2.25, 0.25], [W / 2 + 0.2, 2.6, -D - 0.2], [-W / 2 - 0.2, 2.6, -D - 0.2], toit);
      A.box(0.95, 1.9, 0.06, 0, 0.95, 0.04, bois);
      cable(A, [-W / 2 - 0.2, 2.22, 0.27], [W / 2 + 0.2, 2.22, 0.27], 0.05, 0x3b3330);
    },
  },
};
