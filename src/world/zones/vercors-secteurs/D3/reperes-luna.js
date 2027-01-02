// Bâtiments de luna (renfort de la zone D3). Emprises : 981, 987, 761. Seul luna écrit ce fichier. Aucun import.
// 1137 n'est PAS modélisé : masqué par la végétation sur ses deux photos (151943, 152007) ; rien n'est inventé, le bâtiment générique reste.
// Modèle : ../C4a/reperes.js (emprise 489). Proportions relevées à l'œil sur images/travail_indien/ (heures citées) : ordre de grandeur, pas un relevé.
export default {
  // ——— grand chalet blanc à trois niveaux, balcons en bois ajourés, toit ardoise gris, lucarne (152027, 152052)
  981: {
    arete: 6,
    plan(A, S, W, D, { mat, fenetre, corps, volet, balcon }) {
      const blanc = mat(0xe9e6dc), bardage = mat(0x6e3f2a), ardoise = mat(0x50555e), rive = mat(0x3a2a22);
      const egout = 7.6, faite = 10.6, deb = 0.7, x0 = W / 2 + 0.35, zf = -D / 2;
      corps(A, 0, W, egout, D, blanc);
      // toit à deux pans, faîte parallèle à la façade ; pignons latéraux bardés de bois
      A.quad([-x0, egout, deb], [x0, egout, deb], [x0, faite, zf], [-x0, faite, zf], ardoise);
      A.quad([x0, egout, -D - deb], [-x0, egout, -D - deb], [-x0, faite, zf], [x0, faite, zf], ardoise);
      A.box(2 * x0, 0.14, 0.1, 0, egout - 0.02, deb, rive);
      A.tri([[W / 2, egout, 0], [W / 2, egout, -D], [W / 2, faite - 0.15, zf]], bardage);
      A.tri([[-W / 2, egout, -D], [-W / 2, egout, 0], [-W / 2, faite - 0.15, zf]], bardage);
      A.box(0.08, 1.7, D * 0.7, W / 2 + 0.02, 6.75, zf, bardage);
      // lucarne centrale à deux pans et sa petite fenêtre
      const lz = deb - 1.3, ly = egout + (faite - egout) * (1.3 / (deb - zf));
      A.box(2.1, 1.25, 1.6, -0.3, ly + 0.45, lz - 0.8, blanc);
      A.tri([[-1.35, ly + 1.07, lz], [0.75, ly + 1.07, lz], [-0.3, ly + 1.65, lz]], blanc);
      for (const s of [-1, 1]) A.quad([-0.3 + s * 1.4, ly + 1.04, lz + 0.3], [-0.3, ly + 1.75, lz + 0.3], [-0.3, ly + 1.75, lz - 2.2], [-0.3 + s * 1.4, ly + 1.04, lz - 2.2], ardoise);
      fenetre(A, -0.3, ly + 0.5, 0.6, 0.6, lz);
      A.box(0.5, 1.1, 0.5, W * 0.18, faite + 0.2, zf, mat(0x8d7f72));
      // trois niveaux de fenêtres à volets bruns fermés ; porte-fenêtre et balcons sur la moitié droite
      const brun = 0x6a4030;
      for (const y of [1.25, 3.85, 6.35]) for (const u of [-0.32, -0.04]) { fenetre(A, u * W, y, 1.25, 1.15, 0); volet(A, u * W, y, 1.25, 1.17, 0.17, brun); }
      for (const y of [1.25, 3.85, 6.35]) { const h = y < 2 ? 1.15 : 1.9, cy = y < 2 ? y : y - 0.3; fenetre(A, 0.27 * W, cy, 1.25, h, 0); volet(A, 0.27 * W, cy, 1.25, h + 0.02, 0.17, brun); }
      for (const y of [2.65, 5.15]) {
        balcon(A, W * 0.28, y, W * 0.46, 0, 0x4a2c20, 1.0, 0.22);
        A.box(1.0, 0.16, D * 0.55, W / 2 + 0.5, y, -D * 0.27, mat(0x8c8478));
        A.box(0.09, 0.09, D * 0.55, W / 2 + 0.98, y + 1.02, -D * 0.27, mat(0x4a2c20));
        for (let z = 0; z > -D * 0.55; z -= 0.22) A.box(0.045, 0.95, 0.045, W / 2 + 0.98, y + 0.55, z, mat(0x4a2c20));
      }
    },
  },
  // ——— maison à pignon asymétrique, crépi clair, volets brun foncé, auvent sur la porte, garage (152047, 152052)
  987: {
    arete: 4,
    plan(A, S, W, D, { mat, fenetre, corps, volet, pot }) {
      const crepi = mat(0xd9d5cc), tuile = mat(0x4b3b36), bois = mat(0x3a241c), sombre = mat(0x201c1a);
      const g = 3.9, d = 3.0, faite = 6.0, ax = -0.08 * W;   // égout gauche, égout droit (plus bas), faîte, abscisse du faîte
      corps(A, 0, W, d, D, crepi);
      A.quad([-W / 2, d, 0], [W / 2, d, 0], [ax, faite, 0], [-W / 2, g, 0], crepi);
      A.quad([W / 2, d, -D], [-W / 2, d, -D], [-W / 2, g, -D], [ax, faite, -D], crepi);
      A.box(0.1, g - d, D, -W / 2 + 0.05, (g + d) / 2, -D / 2, crepi);
      const pan = (x, y) => {
        A.quad([ax, faite + 0.14, 0.55], [x, y, 0.55], [x, y, -D - 0.3], [ax, faite + 0.14, -D - 0.3], tuile);
        A.quad([ax, faite - 0.04, 0.56], [x, y - 0.18, 0.56], [x, y, 0.56], [ax, faite + 0.14, 0.56], bois);
      };
      pan(-W / 2 - 0.5, g - 0.15); pan(W / 2 + 0.8, d - 0.2);
      const u = (f) => (f - 0.5) * W, brun = 0x2f201b;
      for (const f of [0.40, 0.49]) fenetre(A, u(f), 3.95, 0.55, 0.6, 0);
      for (const f of [0.22, 0.70]) { fenetre(A, u(f), 2.85, 0.75, 1.35, 0); volet(A, u(f), 2.85, 0.77, 1.37, 0.17, brun); }
      for (const f of [0.20, 0.285]) { fenetre(A, u(f), 1.15, 0.68, 0.72, 0); if (f < 0.25) volet(A, u(f), 1.15, 0.7, 0.74, 0.17, brun); }
      // porte, auvent et ses deux jambes de force, garage, jardinière
      A.box(0.9, 1.95, 0.1, u(0.385), 0.98, 0.04, bois);
      A.quad([u(0.27), 2.02, 0.85], [u(0.55), 2.02, 0.85], [u(0.55), 2.35, 0.02], [u(0.27), 2.35, 0.02], mat(0x55585e));
      A.box(u(0.55) - u(0.27), 0.08, 0.06, u(0.41), 2.0, 0.84, bois);
      for (const f of [0.30, 0.52]) A.box(0.08, 0.6, 0.08, u(f), 1.85, 0.1, bois);
      A.box(2.2, 1.75, 0.06, u(0.70), 0.875, 0.02, sombre);
      A.box(2.35, 0.12, 0.12, u(0.70), 1.8, 0.05, mat(0xb9b4aa));
      A.box(1.6, 0.45, 0.5, u(0.42), 0.22, 0.55, mat(0x8d8a80));
      pot(A, u(0.37), 0.55, 0.45); pot(A, u(0.47), 0.55, 0.4);
    },
  },
  // ——— ancienne gare (gare routière) : pierre claire, pignon à croupe en ardoise, plaque bleue, porte en arc (144757, 144915)
  761: {
    arete: 2,
    plan(A, S, W, D, { THREE, mat, fenetre, corps, volet, enseigne }) {
      const pierre = mat(0xcdbf9f), clair = mat(0xe6e0d2), ardoise = mat(0x3f454c), rive = mat(0x6e2f30), bois = mat(0x6b3426), fer = mat(0x1f2226);
      const egout = 5.45, haut = 7.45, faite = 8.8, m = W / 2, c = 1.6, recul = 1.3;
      corps(A, 0, W, egout, D, pierre);
      for (const [z, s] of [[0, 1], [-D, -1]]) A.quad([-m * s, egout, z], [m * s, egout, z], [c * s, haut, z], [-c * s, haut, z], pierre);
      // deux longs pans et les deux croupes
      for (const s of [-1, 1]) {
        A.quad([s * (m + 0.45), egout - 0.2, 0.45], [s * c, haut + 0.1, 0.45], [0, faite, -recul], [s * (m + 0.45), egout - 0.2, -D - 0.45], ardoise);
        A.quad([s * (m + 0.45), egout - 0.2, -D - 0.45], [0, faite, -recul], [0, faite, -D + recul], [s * c, haut + 0.1, -D - 0.45], ardoise);
        A.quad([s * (m + 0.45), egout - 0.38, 0.46], [s * c, haut - 0.08, 0.46], [s * c, haut + 0.1, 0.46], [s * (m + 0.45), egout - 0.2, 0.46], rive);
      }
      A.tri([[-c, haut + 0.1, 0.45], [c, haut + 0.1, 0.45], [0, faite, -recul]], ardoise);
      A.tri([[c, haut + 0.1, -D - 0.45], [-c, haut + 0.1, -D - 0.45], [0, faite, -D + recul]], ardoise);
      A.box(2 * c + 0.2, 0.16, 0.12, 0, haut + 0.05, 0.45, rive);
      // façade : fenêtre haute, petite ouverture, plaque, porte vitrée en arc, affichage, soubassement clair
      A.box(0.9, 0.22, 0.14, 0, 6.78, 0.06, clair); fenetre(A, 0, 6.1, 0.65, 1.0, 0); volet(A, -0.17, 6.1, 0.3, 1.0, 0.14, 0x8a4a2a);
      A.box(0.42, 0.85, 0.08, -0.16 * W, 4.45, 0.02, clair); fenetre(A, -0.16 * W, 4.45, 0.22, 0.65, 0.02);
      enseigne(S, "VILLARD DE LANS · Gare Routière", 2.35, 0.55, 0.06 * W, 3.45, 0.08, "#2f55a4", "#ffffff");
      const px = 0.05 * W;
      A.add(new THREE.CylinderGeometry(0.72, 0.72, 0.1, 20, 1, false, Math.PI / 2, Math.PI), clair, px, 2.2, 0.03, 0, Math.PI / 2);
      A.box(1.44, 2.2, 0.08, px, 1.1, 0.02, clair);
      A.box(1.05, 2.15, 0.1, px, 1.07, 0.05, bois);
      A.box(0.66, 1.0, 0.04, px, 1.4, 0.11, mat(0x55697a, { roughness: 0.1, metalness: 0.6 }));
      A.box(0.4, 0.55, 0.02, px, 1.45, 0.14, mat(0x3f8fc0));
      A.box(0.72, 1.3, 0.08, 0.23 * W, 1.05, 0.05, fer); A.box(0.56, 1.1, 0.02, 0.23 * W, 1.05, 0.1, mat(0x2c3a30));
      A.box(0.62, 0.75, 0.05, -0.1 * W, 1.45, 0.04, mat(0xf3f1ea));
      A.box(W + 0.06, 0.5, 0.06, 0, 0.25, 0.01, clair);
      // pignon arrière (144915) et flancs : fenêtres à volets bruns
      for (const y of [1.6, 4.2]) { A.box(1.1, 1.4, 0.06, 0, y, -D - 0.02, mat(0x3a4652)); for (const s of [-1, 1]) volet(A, s * 0.84, y, 0.5, 1.42, -D - 0.07, 0x3f2a20); }
      for (const s of [-1, 1]) for (let z = -1.8; z > -D + 1; z -= 2.6) for (const y of [1.7, 4.1]) {
        A.box(0.08, 1.45, 0.75, s * (m + 0.02), y, z, clair); A.box(0.1, 1.25, 0.58, s * (m + 0.04), y, z, mat(0x3a4652));
        for (const c2 of [-1, 1]) A.box(0.07, 1.3, 0.3, s * (m + 0.07), y, z + c2 * 0.46, mat(0x9a5a2e));
      }
    },
  },
};
