// Points de vue de du : captures 151407, 151402, 151433. Seul du écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Caps et distances estimés à l’œil sur les photos, non mesurés.
export default {
  captures: ["151407", "151402", "151433"],
  construire(P) {
    // lampadaire à crosse, côté droit, penché vers la chaussée
    P.objet('151402', 340, 15, (A, S, { mat }) => {
      const m = mat(0x8a8f94);
      A.box(0.16, 7.6, 0.16, 0, 3.8, 0, m);
      A.box(0.9, 0.1, 0.1, -0.4, 7.85, 0, m, 0);
      A.box(1.2, 0.09, 0.09, -1.4, 8.05, 0, m);
      A.box(0.55, 0.16, 0.28, -2.15, 8, 0, mat(0x3f4449));
    });
    // le petit local au pied du talus est l'emprise 1739 (colonne « Qui » : ja) : pas de doublon ici, Issue to:ja
    // quatre voitures garées en haut du talus
    for (const [cap, dist, teinte] of [[9, 22, 0xd9dadc], [17, 21, 0xe4e5e6], [26, 19, 0x2b2f36], [40, 13, 0xc9cbce]]) {
      P.objet('151433', cap, dist, (A, S, { mat, VITRE }) => {
        const c = mat(teinte), noir = mat(0x17181a);
        A.box(3.9, 0.6, 1.7, 0, 1.07, 0, c);
        A.box(2.2, 0.55, 1.6, 0.25, 1.63, 0, c);
        A.box(1.9, 0.38, 1.64, 0.25, 1.65, 0, VITRE);
        for (const x of [-1.25, 1.25]) A.box(0.62, 0.62, 1.78, x, 0.76, 0, noir);
      });
    }
    // panneau blanc sur deux pieds, au-delà du passage piéton (texte illisible sur la photo : laissé vierge)
    P.objet('151433', 316, 22, (A, S, { mat }) => {
      for (const x of [-0.45, 0.45]) A.box(0.07, 1.6, 0.07, x, 0.8, 0, mat(0x777777));
      A.box(1.3, 0.55, 0.05, 0, 1.75, 0, mat(0xe8e8e4));
    });
    // grille d’évacuation au pied du mur
    P.objet('151407', 294, 5, (A, S, { mat }) => {
      A.box(0.9, 0.03, 0.5, 0, 0.03, 0, mat(0x3a302a));
      for (let i = -3; i <= 3; i++) A.box(0.05, 0.02, 0.44, i * 0.12, 0.05, 0, mat(0x171412));
    });
  },
};
