// Points de vue de go : captures 145849, 145843, 145837. Seul go écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
export default {
  captures: ['145849', '145843', '145837'],
  construire(P) {
    const GRIS = 0x8b918f, METAL = 0x5d6266;
    // Grand panneau vu de dos, sur deux pieds, à droite du carrefour (visible sur 145849 et 145843)
    P.objet('145849', 255.5, 15.5, (A, S, { mat }) => {
      for (const x of [-0.55, 0.55]) A.box(0.09, 2.3, 0.09, x, 1.15, -0.06, mat(METAL));
      A.box(1.65, 1.5, 0.06, 0, 1.65, 0, mat(GRIS));
    });
    // Jalon orange au bord du chemin, à gauche du transformateur
    P.objet('145849', 207, 19.5, (A, S, { mat }) => {
      A.box(0.1, 2.4, 0.1, 0, 1.2, 0, mat(0xc98a2b));
      A.box(0.16, 0.25, 0.16, 0, 2.3, 0, mat(0xb5451f));
    });
    // Pilier clair et clôture basse, à l'angle gauche du chemin
    P.objet('145849', 188, 10.8, (A, S, { mat }) => {
      A.box(0.4, 1.05, 0.4, 0, 0.52, 0, mat(0xd8d4c8));
      A.box(0.48, 0.08, 0.48, 0, 1.09, 0, mat(0xb9b5a9));
      for (let i = 1; i <= 8; i++) A.box(0.05, 0.9, 0.05, -0.35 * i, 0.45, 0, mat(0x3f3a34));
      A.box(2.8, 0.05, 0.04, -1.6, 0.82, 0, mat(0x3f3a34));
    });
    // Tas de terre du terrain dégagé (145837)
    for (const [cap, dist, r, h] of [[11, 36, 2.6, 1.5], [16, 35, 3.2, 1.8], [21, 37, 2.2, 1.2]]) {
      P.objet('145837', cap, dist, (A, S, { mat }) => {
        A.add(new P.THREE.ConeGeometry(r, h, 9), mat(0x9a6f48), 0, h / 2 - 0.1, 0);
      });
    }
    // Panneau vert sombre vu de dos, à gauche de la route (145837)
    P.objet('145837', 32.5, 37, (A, S, { mat }) => {
      for (const x of [-1.1, 1.1]) A.box(0.12, 4.2, 0.12, x, 2.1, -0.08, mat(METAL));
      A.box(3, 2, 0.08, 0, 3.2, 0, mat(0x687a66));
    });
  },
};
