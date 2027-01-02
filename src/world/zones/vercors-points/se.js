// Points de vue de se : captures 145656, 145648. Seul se écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Distances et caps calculés sur les emprises et les routes (BD TOPO), tailles estimées à l'œil (non mesurées). Aucun logo, texte générique.
export default {
  captures: ['145656', '145648'],
  construire(P) {
    const h = '145648';
    // Trottoir pavé entre la route et les façades de gauche
    [[345, 7.8], [355, 9.3], [355, 10.7], [0, 10.2], [0, 11.7], [0, 13.2], [5, 14], [5, 15.8], [5, 17.6], [10, 22.5], [10, 24.3]].forEach(([cap, d]) => {
      P.objet(h, cap, d, (A, S, { mat }) => {
        for (let i = -2; i <= 2; i += 1) for (let j = -2; j <= 2; j += 1) A.box(0.3, 0.05, 0.3, i * 0.32, 0.03, j * 0.32, mat((i + j) & 1 ? 0xb09a90 : 0xa58d83));
      });
    });
    // Grille d'évacuation devant la porte Sportvercors
    P.objet('145656', 332, 5.5, (A, S, { mat }) => {
      A.box(0.8, 0.03, 0.4, 0, 0.06, 0, mat(0x3a3c3e));
      for (let i = -3; i <= 3; i += 1) A.box(0.04, 0.04, 0.36, i * 0.1, 0.07, 0, mat(0x6a6d70));
    });
    // Panneau d'interdiction de stationner, côté église
    P.objet(h, 38, 10.5, (A, S, { mat, THREE }) => {
      A.box(0.07, 2.4, 0.07, 0, 1.2, 0, mat(0x777b7e));
      A.add(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 20), mat(0x1f4fa3), 0, 2.55, 0, 0, Math.PI / 2);
      A.add(new THREE.TorusGeometry(0.3, 0.035, 8, 20), mat(0xc0392b), 0, 2.55, 0.03);
      const barre = new THREE.BoxGeometry(0.56, 0.06, 0.02); barre.rotateZ(-Math.PI / 4);
      A.add(barre, mat(0xc0392b), 0, 2.55, 0.04);
    });
    // Deux voitures garées au fond de la rue
    [[28, 21, 0x8c9197, 1.25], [22, 28, 0x2f3a4a, 1.35]].forEach(([cap, d, teinte, tourne]) => {
      P.objet(h, cap, d, (A, S, { mat, THREE, VITRE }) => {
        A.box(4.1, 0.6, 1.75, 0, 0.68, 0, mat(teinte)); A.box(2.3, 0.55, 1.65, -0.25, 1.25, 0, mat(teinte));
        A.box(2.1, 0.38, 1.68, -0.25, 1.27, 0, VITRE ?? mat(0x22303c));
        for (const x of [-1.35, 1.35]) for (const z of [-0.82, 0.82]) A.add(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 14), mat(0x17181a), x, 0.33, z, 0, Math.PI / 2);
      }, tourne);
    });
    // Câbles en travers de la rue
    const a = P.pos(h, 350, 12, 6.2), b = P.pos(h, 34, 19, 5.8), c = P.pos(h, 355, 17, 6.6), d = P.pos(h, 28, 27, 6);
    P.objet(h, 0, 0, (A, S, { cable }) => {
      const o = P.pos(h, 0, 0), rel = (p) => [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
      cable(A, rel(a), rel(b)); cable(A, rel(c), rel(d));
    });
  },
};
