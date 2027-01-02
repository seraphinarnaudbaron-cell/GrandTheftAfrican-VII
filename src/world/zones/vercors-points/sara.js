// Points de vue de sara : captures 145620, 145704. Seul sara écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Repère local ci-dessous : dx = est, dz = sud, en mètres depuis le point de vue (commun aux 2 captures).
// Murs mesurés par rayons dans le jeu ; positions des objets estimées à l’œil sur les photos (non mesurées).
const H = '145620';
const versCap = (dx, dz) => [(Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360, Math.hypot(dx, dz)];
const NG = Math.atan2(-0.972, -0.233); // normale du mur de gauche, vers la rue
const ND = Math.atan2(0.98, 0.2);      // normale du mur de droite, vers la rue

export default {
  captures: ['145620', '145704'],
  construire(P) {
    const poser = (dx, dz, normale, dessin) => {
      const [cap, d] = versCap(dx, dz);
      return P.objet(H, cap, d, dessin, normale === null ? 0 : normale + cap * Math.PI / 180);
    };
    const { mat } = P;

    // Trottoir de droite : pavés rouge-brun le long des façades, rangée par rangée pour suivre la pente
    const teintes = [0x8d5a4c, 0x9a6656, 0x7f5246];
    for (let k = 0; k < 28; k++) {
      const dz = -1 + k * 0.4;
      for (let i = 0; i < 4; i++) {
        const dx = -3.29 - 0.22 * (dz + 1.2) + 0.18 + i * 0.26 + (k % 2) * 0.05;
        poser(dx, dz, ND, (A) => A.box(0.37, 0.1, 0.23, 0, 0.06, 0, mat(teintes[(i + k) % 3])));
      }
    }

    // Vitrine « vélo » : maillot rouge en haut de la vitrine, au-dessus des vélos
    poser(-3.66, 1.45, ND, (A) => {
      A.box(0.28, 0.4, 0.05, 0, 1.75, 0, mat(0xc02a22));
      for (const x of [-0.18, 0.18]) A.box(0.09, 0.2, 0.05, x, 1.85, 0, mat(0xc02a22));
      A.box(0.09, 0.09, 0.05, 0, 2.0, 0, mat(0xd8cfc0));
    });
    // Caméra au-dessus de la vitrine
    poser(-3.5, 0.68, ND, (A) => {
      A.box(0.08, 0.08, 0.14, 0, 3.25, 0.05, mat(0xd9dadb));
      A.box(0.1, 0.1, 0.08, 0, 3.16, 0.12, mat(0x25272b));
    });

    // Gauche : marches devant les portes, pots, chevalet de pizzeria
    poser(-0.45, 8.5, NG, (A) => {
      for (let i = 0; i < 3; i++) A.box(1.5, 0.17, 0.9 - i * 0.28, 0, 0.085 + i * 0.17, -i * 0.14, mat(0x9b968b));
    });
    for (const [dx, dz, h] of [[-0.45, 9.7, 0.45], [-0.8, 11.3, 0.55], [-1.05, 12.8, 0.4]]) {
      poser(dx, dz, NG, (A) => P.pot(A, 0, 0, h));
    }
    poser(-1.3, 10.5, null, (A, S) => {
      for (const x of [-0.34, 0.34]) A.box(0.04, 1.0, 0.04, x, 0.5, 0, mat(0x2b2b2b));
      A.box(0.66, 0.72, 0.04, 0, 0.62, 0, mat(0xe9e4d6));
      P.enseigne(S, 'PIZZAS', 0.6, 0.24, 0, 0.82, 0.03, '#e9e4d6', '#8c1c17');
    });

    // Panneau parking contre la façade de gauche
    const [capP, dP] = versCap(2.6, 5.1);
    P.objet(H, capP, dP, (A, S) => {
      A.box(0.05, 0.05, 0.4, 0, 3.35, -0.2, mat(0x222222));
      P.enseigne(S, 'P', 0.45, 0.45, 0, 3.35, 0.03, '#1f4fa3', '#ffffff');
    });

    // Garde-corps rouge au bout de la rue
    poser(-5.34, 27.5, null, (A) => {
      for (const y of [0.55, 1.0]) A.box(4, 0.08, 0.06, 0, y, 0, mat(0x9b2a22));
      for (let i = 0; i <= 8; i++) A.box(0.07, 1.05, 0.07, -2 + i * 0.5, 0.52, 0, mat(0x9b2a22));
    });
  },
};
