// Points de vue de fo : captures 151044, 151050. Seul fo écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Carrefour rue de Tintaine / chemin des Blaches. Positions estimées à l’œil sur les photos. Les conteneurs et la table existaient déjà.
export default {
  captures: ['151044', '151050'],
  construire(P) {
    const T = P.THREE;
    const rocher = (cap, dist, r) => P.objet('151050', cap, dist, (A, S, { mat }) => {
      A.add(new T.DodecahedronGeometry(r, 0), mat(0x77766f), 0, r * 0.45, 0, cap);
    });
    [[61, 12.2, 0.5], [65, 10.6, 0.45], [98, 8.8, 0.55], [111, 11.4, 0.75], [115, 15.5, 0.6]].forEach((r) => rocher(...r));

    // panneau « voie étroite » : triangle blanc bordé de rouge
    P.objet('151050', 80, 6.2, (A, S, { mat }) => {
      A.box(0.06, 2, 0.06, 0, 1, 0, mat(0x8a8d90));
      A.add(new T.CylinderGeometry(0.42, 0.42, 0.03, 3), mat(0xc02a22), 0, 2.15, 0, 0, -Math.PI / 2);
      A.add(new T.CylinderGeometry(0.29, 0.29, 0.04, 3), mat(0xf2f2f2), 0, 2.15, 0.01, 0, -Math.PI / 2);
      for (const s of [-1, 1]) A.box(0.035, 0.25, 0.01, s * 0.07, 2.13, 0.04, mat(0x222222));
      A.box(0.6, 0.22, 0.03, 0, 1.68, 0.02, mat(0xf2f2f2));
    });
    // panneaux directionnels jaunes (sans texte)
    P.objet('151050', 79, 18, (A, S, { mat }) => {
      for (const x of [-0.7, 0.7]) A.box(0.07, 2, 0.07, x, 1, 0, mat(0x8a8d90));
      for (const y of [1.55, 1.95]) A.box(1.7, 0.32, 0.05, 0, y, 0.05, mat(0xe0b41c));
    });
    // poteaux en bois, traverses et fils
    const poteau = (h, cap, dist, haut) => P.objet(h, cap, dist, (A, S, { mat }) => {
      A.add(new T.CylinderGeometry(0.11, 0.15, haut, 7), mat(0x6b5138), 0, haut / 2, 0);
      for (const y of [haut - 0.2, haut - 0.6]) A.box(1, 0.06, 0.08, 0, y, 0, mat(0x55504a));
    });
    poteau('151050', 91, 8.4, 8);
    poteau('151044', 350, 20, 8);
    const sommet = (h, cap, dist, haut) => new T.Vector3(...P.pos(h, cap, dist, haut));
    const a = sommet('151050', 91, 8.4, 7.8), b = sommet('151044', 350, 20, 7.8);
    P.objet('151050', 91, 8.4, (A, S, { mat }) => {
      for (const dy of [0, -0.4]) {
        const d = b.clone().sub(a), g = new T.BoxGeometry(0.025, 0.025, d.length());
        g.lookAt(d.clone().normalize());
        const m = a.clone().add(b).multiplyScalar(0.5);
        m.y += dy; S.updateMatrixWorld(); S.worldToLocal(m);
        g.applyQuaternion(S.quaternion.clone().invert());
        A.add(g, mat(0x222222), m.x, m.y, m.z);
      }
    });
    // massif d’arbustes du talus
    P.objet('151050', 101, 16, (A, S, { mat }) => {
      [[-3, 1.6, 0, 1.9], [-0.6, 2.4, -0.4, 2.6], [2.2, 2, 0, 2.2], [3.9, 1.2, 0.4, 1.4]].forEach(([x, y, z, r], i) =>
        A.add(new T.IcosahedronGeometry(r, 1), mat(i % 2 ? 0x4f7a32 : 0x5d8a3a), x, y, z));
    });
    // garage blanc à porte bordeaux et barrière en bois
    P.objet('151050', 122, 19, (A, S, { mat }) => {
      A.box(8, 2.6, 1.2, 0, 1.3, -0.6, mat(0xdedbd2));
      A.box(3.8, 2, 0.08, 0, 1, 0.02, mat(0x5a2324));
      A.box(8, 0.08, 0.08, 0, 3.45, -0.1, mat(0x6b4630));
      for (let x = -3.9; x <= 3.9; x += 0.3) A.box(0.14, 0.9, 0.05, x, 3.05, -0.1, mat(0x6b4630));
    });
    // alignement de garages sombres au fond
    P.objet('151044', 40, 30, (A, S, { mat }) => {
      A.box(10, 2.9, 1.5, 0, 1.45, -0.75, mat(0x6a4a3a));
      A.box(10.4, 0.2, 2, 0, 3, -0.75, mat(0x3c3634));
      for (const x of [-3.2, 0, 3.2]) A.box(2.5, 2.2, 0.08, x, 1.1, 0.02, mat(0x332a26));
    });
    // haie taillée devant la maison de gauche
    P.objet('151044', 2, 18, (A, S, { mat }) => {
      A.box(11, 1.5, 0.9, -1.5, 0.75, 0, mat(0x44702c));
    });
    // muret de pierre devant la maison du fond
    P.objet('151044', 48, 22, (A, S, { mat }) => {
      A.box(7, 0.8, 0.45, 0, 0.4, 0, mat(0x8b877c));
    });
  },
};
