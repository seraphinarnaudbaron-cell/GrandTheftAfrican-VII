// Points de vue de solal : captures 145539. Seul solal écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
export default {
  captures: ['145539'],
  construire(P) {
    // Angle de la maison 459 : panneau triangulaire de ralentisseur, fixé côté pignon.
    P.objet('145539', 46, 3.85, (A, S, { mat }) => {
      const tri = (r, couleur, z) => {
        const f = new P.THREE.Shape();
        f.moveTo(0, r); f.lineTo(r * 0.866, -r / 2); f.lineTo(-r * 0.866, -r / 2); f.closePath();
        A.add(new P.THREE.ShapeGeometry(f), mat(couleur), 0, 2.75, z);
      };
      tri(0.34, 0xc8231f, 0.04); tri(0.24, 0xf2f1ec, 0.045);
      A.add(new P.THREE.CircleGeometry(0.09, 12, 0, Math.PI), mat(0x1c1c1c), 0, 2.69, 0.05);
      A.box(0.24, 0.025, 0.01, 0, 2.68, 0.05, mat(0x1c1c1c));
    });
    // Portillon vert en bois, au pied de l’angle, le long de la façade.
    P.objet('145539', 57.9, 4.1, (A, S, { mat }) => {
      const vert = mat(0x2f5a46);
      for (let i = 0; i <= 8; i += 1) A.box(0.07, 1.1, 0.035, -0.62 + i * 0.155, 0.62, 0, vert);
      for (const y of [0.25, 1.02]) A.box(1.34, 0.08, 0.05, 0, y, -0.02, vert);
      for (const x of [-0.69, 0.69]) A.box(0.09, 1.3, 0.09, x, 0.65, 0, vert);
    }, 0.6);
    // Lanterne sur potence, côté pignon.
    P.objet('145539', 42.7, 4.45, (A, S, { lanterne }) => lanterne(A, 0, 3.7, 0));
    // Devant le Daim Bleu : deux portants de vêtements et un tourniquet de cartes postales.
    for (const [cap, couleurs] of [[19, [0xf0eee8, 0x355f7a, 0xc9b98e, 0x7a3d2a]], [23.5, [0x3a3a3f, 0xd9d8d2, 0xa8483a, 0x4f9a96]]]) {
      P.objet('145539', cap, 17.6, (A, S, { mat }) => {
        const fer = mat(0x45484c);
        for (const x of [-0.65, 0.65]) { A.box(0.05, 1.5, 0.05, x, 0.75, 0, fer); A.box(0.06, 0.05, 0.45, x, 0.03, 0, fer); }
        A.box(1.35, 0.05, 0.05, 0, 1.5, 0, fer);
        for (let i = 0; i < 8; i += 1) A.box(0.11, 0.7 + (i % 3) * 0.08, 0.38, -0.51 + i * 0.146, 1.08 - (i % 3) * 0.04, 0, mat(couleurs[i % 4]));
      });
    }
    P.objet('145539', 28, 17.4, (A, S, { mat }) => {
      A.box(0.05, 1.7, 0.05, 0, 0.85, 0, mat(0x45484c)); A.box(0.45, 0.05, 0.45, 0, 0.03, 0, mat(0x45484c));
      for (let j = 0; j < 4; j += 1) for (const [x, z] of [[-0.17, 0], [0.17, 0], [0, 0.17], [0, -0.17]]) {
        A.box(0.15, 0.22, 0.03, x, 0.75 + j * 0.27, z, mat([0x8fb3cf, 0xf0eee8, 0xc9a43a, 0x6f8f5a][j]));
      }
    });
  },
};
