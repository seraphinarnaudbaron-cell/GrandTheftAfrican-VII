// Bâtiments de va (renfort de la zone E5). Emprises : 1754, 1696, 1784, 1242. Seul va écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489). Proportions estimées à l'œil sur les captures (NON mesurées).
// 1696 et 1242 : cachés par la végétation sur les captures regardées. 1754 : le garage des captures 151050/151055 paraît à 10-15 m,
// pas à 39-43 m ; attribution douteuse (peut-être l'emprise 1755). Aucun des trois n'est déclaré : voir claude/reports/va/.
export default {
  // ——— maison crépi clair à toit de métal gris : pignon à volets bruns à droite, aile plus basse à lucarne à gauche (captures 151310 et 151238)
  // Repère : façade sud (arête 1) ; x vers l'est, z vers le sud ; le corps de droite avance de 4 m.
  1784: {
    arete: 1,
    plan(A, S, W, D, { THREE, mat, fenetre, balcon, volet, VITRE, cable, lanterne }) {
      const crepi = mat(0xe9e0c9), toit = mat(0x5d656e), couture = mat(0x4a525a), rive = mat(0x5a4634), pierre = mat(0xcfc7b4), zinc = mat(0x9aa3a8);
      // aile de gauche (6 m), égout 4,3 m, faîte est-ouest
      const g0 = -3.0, g1 = 3.0, eg = 4.3, fg = 6.4, pg = 7.6;
      A.box(g1 - g0, eg + 2, pg, (g0 + g1) / 2, eg / 2 - 1, -pg / 2, crepi);
      A.quad([g0 - 0.45, eg - 0.1, 0.55], [g1, eg - 0.1, 0.55], [g1, fg, -pg / 2], [g0 - 0.45, fg, -pg / 2], toit);
      A.quad([g1, eg - 0.1, -pg - 0.4], [g0 - 0.45, eg - 0.1, -pg - 0.4], [g0 - 0.45, fg, -pg / 2], [g1, fg, -pg / 2], toit);
      A.tri([[g0, eg, -pg], [g0, eg, 0], [g0, fg - 0.15, -pg / 2]], crepi);
      for (let x = g0 - 0.3; x < g1; x += 0.6) cable(A, [x, eg - 0.07, 0.56], [x, fg + 0.03, -pg / 2], 0.022, 0x4a525a);
      // lucarne en pignon sur l'aile
      const lx = -1.3, ly = 4.6, lz = -0.7;
      A.box(1.5, 0.9, 1.2, lx, ly + 0.35, lz - 0.6, crepi);
      A.tri([[lx - 0.75, ly + 0.8, lz], [lx + 0.75, ly + 0.8, lz], [lx, ly + 1.45, lz]], crepi);
      for (const s of [-1, 1]) A.quad([lx + s * 1.0, ly + 0.68, lz + 0.25], [lx, ly + 1.6, lz + 0.25], [lx, ly + 1.6, lz - 2.0], [lx + s * 1.0, ly + 0.68, lz - 2.0], toit);
      fenetre(A, lx, ly + 0.45, 0.8, 0.6, lz);
      // loggia à l'étage, grandes baies en arc au rez-de-chaussée
      fenetre(A, -1.7, 3.15, 1.0, 1.15, 0); fenetre(A, 0.6, 3.15, 1.5, 1.15, 0);
      balcon(A, -0.4, 2.45, 4.2, 0, 0x5a4634, 0.55, 0.2);
      for (const [x, l] of [[-1.55, 1.3], [1.05, 2.0]]) {
        A.box(l, 1.5, 0.08, x, 0.75, 0.04, VITRE());
        A.add(new THREE.CylinderGeometry(l / 2, l / 2, 0.08, 20, 1, false, Math.PI / 2, Math.PI), VITRE(), x, 1.5, 0.04, 0, Math.PI / 2);
        for (let a = -Math.PI / 2; a < Math.PI / 2; a += Math.PI / 12) cable(A, [x + Math.sin(a) * (l / 2 + 0.05), 1.5 + Math.cos(a) * (l / 2 + 0.05), 0.1], [x + Math.sin(a + Math.PI / 12) * (l / 2 + 0.05), 1.5 + Math.cos(a + Math.PI / 12) * (l / 2 + 0.05), 0.1], 0.06, 0xcfc7b4);
        for (const dx of [-l / 6, l / 6]) A.box(0.05, 1.5, 0.04, x + dx, 0.75, 0.1, rive);
      }
      lanterne(A, -0.2, 1.7, 0);
      // corps de droite (4,3 m) en avancée, pignon face au sud
      const d0 = 3.0, d1 = 7.3, cx = (d0 + d1) / 2, av = 4.0, fond = -7.2, ed = 5.0, fd = 7.3;
      A.box(d1 - d0, ed + 2, av - fond, cx, ed / 2 - 1, (av + fond) / 2, crepi);
      A.tri([[d0, ed, av], [d1, ed, av], [cx, fd, av]], crepi);
      A.tri([[d1, ed, fond], [d0, ed, fond], [cx, fd, fond]], crepi);
      for (const s of [-1, 1]) {
        const bx = cx + s * ((d1 - d0) / 2 + 0.55), by = ed - 0.55 * (fd - ed) / ((d1 - d0) / 2);
        A.quad([bx, by + 0.12, av + 0.55], [cx, fd + 0.12, av + 0.55], [cx, fd + 0.12, fond - 0.3], [bx, by + 0.12, fond - 0.3], toit);
        cable(A, [bx, by + 0.08, av + 0.55], [cx, fd + 0.08, av + 0.55], 0.07, 0x5a4634);
        for (let z = fond + 0.3; z < av + 0.5; z += 0.6) cable(A, [bx, by + 0.15, z], [cx, fd + 0.15, z], 0.022, 0x4a525a);
      }
      // étage : deux volets fermés côte à côte et une porte-fenêtre à volet à droite ; fenêtre du bas
      for (const x of [cx - 1.15, cx - 0.55]) volet(A, x, 3.65, 0.55, 1.1, av + 0.06);
      volet(A, cx + 1.25, 3.3, 0.75, 1.9, av + 0.06);
      A.box(1.35, 0.09, 0.2, cx - 0.85, 3.05, av + 0.1, pierre);
      fenetre(A, cx - 0.4, 1.4, 1.2, 1.0, av);
      // gouttières et descentes en zinc
      for (const x of [d0 + 0.1, d1 - 0.1]) cable(A, [x, ed - 0.1, av + 0.08], [x, 0.1, av + 0.08], 0.045, 0x9aa3a8);
      cable(A, [g0 - 0.4, eg - 0.14, 0.58], [g1, eg - 0.14, 0.58], 0.06, 0x9aa3a8);
    },
  },
};
