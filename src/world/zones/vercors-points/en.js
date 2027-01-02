// Points de vue de en : captures 151213. Seul en écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
export default {
  captures: ['151213'],
  construire(P) {
    const { THREE } = P;
    // poteau bois penché, avec sa jambe de force et une antenne râteau
    P.objet('151213', 332, 7.5, (A, S, { mat }) => {
      const bois = mat(0x6e5a45), metal = mat(0x8a8d90);
      A.add(new THREE.CylinderGeometry(0.09, 0.14, 7.8, 7), bois, 0, 3.85, 0, 0, 0, -0.07);
      A.add(new THREE.CylinderGeometry(0.07, 0.1, 6.6, 6), bois, -0.55, 3.15, 0, 0, 0, -0.27);
      A.box(0.04, 1.0, 0.04, 0.27, 8.2, 0, metal);
      A.box(1.0, 0.035, 0.035, 0.45, 8.62, 0, metal);
      for (let i = 0; i < 6; i += 1) A.box(0.03, 0.03, 0.45, 0.02 + i * 0.17, 8.62, 0, metal);
    });
    // poteau béton ajouré : deux montants qui se resserrent et des entretoises
    P.objet('151213', 344, 8.5, (A, S, { mat }) => {
      const beton = mat(0xa29e93), H = 9.4;
      for (const s of [-1, 1]) A.add(new THREE.BoxGeometry(0.09, H, 0.14), beton, s * 0.14, H / 2, 0, 0, 0, s * 0.01);
      for (let y = 0.4; y < H - 0.2; y += 0.45) A.box(0.34 - y * 0.018, 0.12, 0.12, 0, y, 0, beton);
      A.box(0.8, 0.08, 0.1, 0, H - 0.15, 0, beton);
      for (const x of [-0.34, 0.34]) A.box(0.07, 0.14, 0.07, x, H - 0.04, 0, mat(0xdfe3e2));
    });
    // fils qui traversent la vue
    P.objet('151213', 20.4, 8, (A, S, { cable }) => {
      cable(A, [-8.6, 8.7, 0], [9, 9.1, 0], 0.025, 0x1c1c1e);
      cable(A, [-8.6, 8.1, 0], [9, 8.3, 0], 0.025, 0x1c1c1e);
    });
    // affleurements de rocher gris dans le talus
    for (const [cap, dist, taille] of [[9, 5.6, 1], [356, 6.2, 0.7], [347, 6.8, 0.55]]) {
      P.objet('151213', cap, dist, (A, S, { mat }) => {
        const roche = mat(0x8d8c86), ombre = mat(0x6f6e69);
        const bloc = (x, y, z, rx, ry, rz, m, a) => {
          const g = new THREE.IcosahedronGeometry(1, 0); g.scale(rx * taille, ry * taille, rz * taille);
          A.add(g, m, x * taille, y * taille, z * taille, a, 0, a * 0.3);
        };
        bloc(0, 0.7, 0, 1.3, 1.3, 0.9, roche, 0.4);
        bloc(1.0, 0.4, 0.3, 0.8, 0.9, 0.6, ombre, 1.7);
        bloc(-0.9, 0.4, -0.2, 0.7, 1.0, 0.6, ombre, 2.6);
      });
    }
    // feuillu dont les branches entrent en haut à droite de la photo
    P.objet('151213', 76, 10, (A, S, { mat }) => {
      A.add(new THREE.CylinderGeometry(0.14, 0.22, 5.5, 7), mat(0x4f4234), 0, 2.75, 0);
      for (const [x, y, z, r, c] of [[0, 7.2, 0, 1.9, 0x3f6128], [-1.6, 6.6, 0.3, 1.3, 0x4a6e2e], [1.3, 6.4, -0.4, 1.4, 0x385722], [-0.4, 8.6, 0, 1.2, 0x4a6e2e]]) {
        A.add(new THREE.IcosahedronGeometry(r, 1), mat(c), x, y, z);
      }
    });
  },
};
