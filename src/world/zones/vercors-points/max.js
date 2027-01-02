// Points de vue de max : captures 152208, 152240. Seul max écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
export default {
  captures: ["152208", "152240"],
  construire(P) {
    const PIERRE = 0x9d978b, BLANC = 0xe4e6e2, GRIS = 0x8b9094;
    // croix de pierre sur le pilier d'angle du cimetière (le pilier vient de D2/reels.js)
    P.objet("152208", 337, 17.8, (A, S, { mat }) => {
      A.box(0.13, 0.75, 0.13, 0, 3.42, 0, mat(PIERRE));
      A.box(0.46, 0.13, 0.13, 0, 3.55, 0, mat(PIERRE));
    });
    // croix de tombes qui dépassent derrière le mur est
    for (const [cap, d, h] of [[353, 25, 2.9], [0, 34, 2.75]]) P.objet("152208", cap, d, (A, S, { mat }) => {
      A.box(0.1, h, 0.1, 0, h / 2, 0, mat(0x5f5c57));
      A.box(0.4, 0.1, 0.1, 0, h - 0.2, 0, mat(0x5f5c57));
    });
    // plaque d'égout près du banc
    P.objet("152208", 354, 14, (A, S, { mat }) => A.box(0.65, 0.03, 0.65, 0, 0.03, 0, mat(0x55524c)));
    // marches et garde-corps blanc à droite du muret de gabions (x le long de la montée)
    P.objet("152240", 82.9, 18.5, (A, S, { mat }) => {
      for (let i = 0; i < 4; i++) A.box(0.8, 0.16 * (i + 1), 1.2, -1.2 + i * 0.8, 0.08 * (i + 1), -0.7, mat(0xa9a69e));
      for (let i = 0; i < 4; i++) A.box(0.06, 1.0, 0.06, -1.6 + i * 1.07, 0.5 + i * 0.21, 0, mat(BLANC));
      for (let i = 0; i < 3; i++) for (const y of [1.0, 0.6]) {
        A.add(new P.THREE.BoxGeometry(1.1, 0.06, 0.06), mat(BLANC), -1.065 + i * 1.07, y + 0.105 + i * 0.21, 0, 0, 0, 0.194);
      }
    }, -0.9);
    // grand mât d'éclairage gris devant la halle en bois
    P.objet("152240", 81.7, 21.4, (A, S, { mat }) => {
      A.box(0.13, 6.4, 0.13, 0, 3.2, 0, mat(GRIS));
      A.box(0.75, 0.16, 0.32, -0.3, 6.45, 0, mat(GRIS));
    });
    // touffes vertes au-dessus des gabions
    for (const [cap, d, r] of [[77, 23, 0.55], [79.5, 22.5, 0.7], [82, 22, 0.5]]) P.objet("152240", cap, d, (A, S, { mat }) => {
      A.add(new P.THREE.IcosahedronGeometry(r, 0), mat(0x55703a), 0, 1.0 + r * 0.5, 0, 0);
    });
  },
};
