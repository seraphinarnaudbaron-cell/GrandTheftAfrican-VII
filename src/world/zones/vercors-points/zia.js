// Points de vue de zia : captures 145739, 145746. Seul zia écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Positions estimées depuis les photos (NON mesurées).
const RAD = Math.PI / 180;
export default {
  captures: ["145739", "145746"],
  construire(P) {
    // 145739, premier plan à gauche : barrière vitrée à cadre vert devant la pizzeria, bâche bleue derrière (parallèle à la façade)
    P.objet('145739', 55.6, 3.27, (A, S, { mat }) => {
      const vert = mat(0x3f7a68), verre = mat(0xbfd6d2, { transparent: true, opacity: 0.4 });
      for (const x of [-1.15, 0, 1.15]) A.box(0.07, 1.3, 0.07, x, 0.65, 0, vert);
      for (const y of [0.18, 1.3]) A.box(2.37, 0.07, 0.07, 0, y, 0, vert);
      S.add(new P.THREE.Mesh(new P.THREE.BoxGeometry(2.25, 1.0, 0.02).translate(0, 0.74, 0), verre));
      A.box(1.7, 0.55, 0.6, 0.15, 0.28, 0.45, mat(0x2f5f9a));
    }, Math.PI / 2 + 55.6 * RAD);

    // 145746 et 145739 : câble aérien noir qui descend vers la maison à la baie en arc (repère local = axes du monde, posé à la caméra)
    P.objet('145746', 0, 0.01, (A, S, { cable }) => {
      const p = (cap, d, h) => [d * Math.sin(cap * RAD), h, -d * Math.cos(cap * RAD)];
      cable(A, p(125, 8, 5.8), p(141, 15, 2.3), 0.022, 0x161616);
    });

    // 145739 et 145746 : voitures garées au loin dans la D215
    for (const [cap, d, c] of [[110, 27, 0x8a9096], [108.5, 32, 0xe8e8e6], [107.5, 37, 0x30343c]]) {
      P.objet('145739', cap, d, (A, S, { mat, VITRE }) => {
        A.box(1.7, 0.6, 3.9, 0, 0.6, 0, mat(c));
        A.box(1.55, 0.5, 2.0, 0, 1.15, 0.15, VITRE());
        A.box(1.5, 0.07, 1.6, 0, 1.43, 0.15, mat(c));
        for (const x of [-0.8, 0.8]) for (const z of [-1.25, 1.25]) A.box(0.2, 0.62, 0.62, x, 0.31, z, mat(0x17181a));
      }, (cap - 105) * RAD);
    }
  },
};
