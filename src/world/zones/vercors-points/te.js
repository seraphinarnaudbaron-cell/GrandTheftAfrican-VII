// Points de vue de te : captures 145448. Seul te écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Devantures de 501 (arête 4) : seulement les objets posés devant ; la façade elle-même est à son auteur.
const H = '145448';
// arête 4 de l'emprise 501 (villard-5m.bati.json), de l'extrémité proche à l'extrémité lointaine
const A4 = [-145.19, 123.98], B4 = [-150.84, 128.25], N = [0.603, 0.798];

export default {
  captures: [H],
  construire(P) {
    const v = P.vue(H);
    // objet au point monde (x, z) ; normale (nx, nz) = direction de sa face avant
    const en = (x, z, [nx, nz], dessin) => {
      const dx = x - v.x, dz = z - v.z, cap = Math.atan2(dx, -dz);
      P.objet(H, cap * 180 / Math.PI, Math.hypot(dx, dz), dessin, Math.atan2(nx, nz) + cap);
    };
    const mur = (t, ecart) => [A4[0] + (B4[0] - A4[0]) * t + N[0] * ecart, A4[1] + (B4[1] - A4[1]) * t + N[1] * ecart];

    // store turquoise et son lambrequin « CADEAUX »
    en(...mur(0.5, 0), N, (A, S, { mat, enseigne }) => {
      const toile = mat(0x7fc4c0), w = 2.6;
      A.quad([-w, 2.45, 1.15], [w, 2.45, 1.15], [w, 3.05, 0.05], [-w, 3.05, 0.05], toile);
      A.box(2 * w, 0.28, 0.04, 0, 2.31, 1.15, toile);
      enseigne(S, 'CADEAUX', 1.7, 0.24, 0, 2.31, 1.18, '#7fc4c0', '#ffffff');
    });
    // enseignes en drapeau : losange rouge « TABAC » et panneau bleu au-dessus
    en(...mur(0.93, 0), [0.798, -0.603], (A, S, { mat, enseigne }) => {
      const x = -0.55;
      A.box(0.6, 0.04, 0.04, x + 0.28, 3.75, 0, mat(0x222222));
      A.box(0.04, 2.2, 0.04, x, 4.6, 0, mat(0x222222));
      enseigne(S, 'TABAC', 1.0, 0.3, x, 3.25, 0.04, '#c4232b', '#ffffff');
      enseigne(S, 'JEUX', 0.55, 0.9, x, 5.0, 0.04, '#1f3f8f', '#ffffff');
    });
    // chevalet devant la porte
    en(...mur(0.8, 0.75), [0.798, -0.603], (A, S, { mat, enseigne }) => {
      A.box(0.55, 0.85, 0.05, 0, 0.55, 0, mat(0xf2f2ee));
      for (const x of [-0.23, 0.23]) A.box(0.05, 0.2, 0.4, x, 0.1, 0, mat(0x222222));
      enseigne(S, 'PRESSE', 0.45, 0.18, 0, 0.75, 0.035, '#f2f2ee', '#c4232b');
    });
    // mannequin skieur en présentoir
    en(...mur(0.55, 0.6), N, (A, S, { mat }) => {
      const bois = mat(0x6b4a2f), noir = mat(0x1d1d1f), habit = mat(0x4a3b33);
      for (const x of [-0.14, 0.14]) { A.box(0.13, 0.75, 0.15, x, 0.45, 0, noir); A.box(0.1, 0.05, 1.1, x, 0.05, 0.1, bois); }
      A.box(0.46, 0.62, 0.26, 0, 1.13, 0, habit); A.box(0.25, 0.27, 0.24, 0, 1.6, 0, mat(0xb98a62)); A.box(0.3, 0.1, 0.28, 0, 1.77, 0, noir);
      for (const x of [-0.36, 0.36]) { A.box(0.1, 0.55, 0.12, x * 0.85, 1.12, 0, habit); A.box(0.03, 1.3, 0.03, x, 0.65, 0.18, noir); }
    });
    // voiture bleue garée au bord de la rue
    P.objet(H, v.cap + 13, 10.4, (A, S, { mat, VITRE }) => {
      const bleu = mat(0x1d2f6f), noir = mat(0x141416);
      A.box(1.75, 0.55, 3.9, 0, 0.65, 0, bleu); A.box(1.6, 0.55, 2.0, 0, 1.2, -0.25, bleu);
      A.box(1.45, 0.4, 0.04, 0, 1.22, 0.77, VITRE());
      for (const x of [-0.82, 0.82]) for (const z of [-1.25, 1.25]) A.box(0.24, 0.62, 0.62, x, 0.31, z, noir);
      for (const x of [-0.6, 0.6]) A.box(0.35, 0.14, 0.04, x, 0.75, 1.96, mat(0xe8e8e0));
      A.box(0.55, 0.14, 0.04, 0, 0.5, 1.96, mat(0xeeeeee));
    });
    // panneau sens interdit à l'angle de gauche
    P.objet(H, v.cap - 28, 8.6, (A, S, { mat }) => {
      const P3 = P.THREE;
      A.box(0.07, 2.2, 0.07, 0, 1.1, 0, mat(0x777777));
      A.add(new P3.CylinderGeometry(0.34, 0.34, 0.04, 16), mat(0xc4232b), 0, 2.45, 0.02, 0, Math.PI / 2, 0);
      A.box(0.45, 0.11, 0.02, 0, 2.45, 0.05, mat(0xf4f4f4));
    });
    // plaque d'égout sur le trottoir
    P.objet(H, v.cap - 33, 4.8, (A, S, { mat }) => {
      A.add(new P.THREE.CylinderGeometry(0.34, 0.34, 0.03, 16), mat(0x55504a), 0, 0.03, 0);
    });
    // lanterne à l'angle du bâtiment de gauche
    P.objet(H, v.cap - 22, 9.7, (A, S, { mat, VITRE }) => {
      const fer = mat(0x1c1c1c);
      A.box(0.05, 0.05, 0.7, 0, 5.9, 0.1, fer); A.box(0.26, 0.38, 0.26, 0, 5.62, 0.45, VITRE()); A.box(0.36, 0.07, 0.36, 0, 5.85, 0.45, fer);
    });
    // décor lumineux « flocon » tendu au-dessus de la rue
    P.objet(H, v.cap - 3, 10, (A, S, { mat, cable }) => {
      const y = 7.3, blanc = 0xf4f7ff;
      cable(A, [-4, y + 1.0, 0], [4, y + 1.0, 0], 0.015, 0x444444);
      const bord = [];
      for (let i = 0; i <= 12; i++) { const a = i * Math.PI / 6; bord.push([1.7 * Math.cos(a), y + 0.85 * Math.sin(a), 0]); }
      for (let i = 0; i < 12; i++) { cable(A, bord[i], bord[i + 1], 0.025, blanc); cable(A, [0, y, 0], bord[i], 0.02, blanc); }
    });
  },
};
