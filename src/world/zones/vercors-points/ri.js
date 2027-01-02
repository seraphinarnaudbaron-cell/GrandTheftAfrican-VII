// Points de vue de ri : captures 150115, 150122. Seul ri écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Distances estimées à l’œil sur les captures, décalées si besoin pour ne pas poser sur la chaussée ni dans le ruisseau.
const VERTS = [0x3f6b2a, 0x4f7f32, 0x5d8c3a];

// [cap, distance, rayon] : buissons et jeunes arbres en bord de route
const BUISSONS_115 = [[232, 11, 1.3], [238, 14, 1.8], [228, 16, 1.5], [222, 21, 1.6], [248, 10, 1.1], [255, 12, 1.5], [218, 24.5, 1.8], [216, 17, 1]];
const BUISSONS_122 = [[232, 11, 1.3], [248, 10.5, 1.1], [254, 11.5, 1.6], [258, 9.5, 0.8], [300, 11, 1.4], [308, 9.5, 1.2], [316, 11, 1.7], [242, 12, 1.4]];
const HERBES = [[229, 11], [240, 9], [252, 8.5], [264, 9], [276, 8.5], [286, 9.5], [296, 9], [270, 11], [234, 13], [306, 8]];

function buisson(A, mat, THREE, r, i) {
  const boule = (x, y, z, s, c) => A.add(new THREE.IcosahedronGeometry(r * s, 1), mat(c), x * r, y * r, z * r, i + x);
  A.box(0.14, r, 0.14, 0, r / 2, 0, mat(0x5a4330));
  boule(0, 1, 0, 0.85, VERTS[i % 3]);
  boule(-0.6, 0.65, 0.2, 0.62, VERTS[(i + 1) % 3]);
  boule(0.6, 0.7, -0.1, 0.66, VERTS[(i + 2) % 3]);
  boule(0.1, 1.55, -0.1, 0.55, VERTS[(i + 1) % 3]);
}

function herbe(A, mat, THREE, i) {
  for (let k = 0; k < 14; k += 1) {
    const h = 0.25 + ((k * 7 + i) % 5) * 0.07;
    A.add(new THREE.ConeGeometry(0.09, h, 4), mat(VERTS[(k + i) % 3]), ((k * 37 + i * 11) % 29) / 14 - 1, h / 2, ((k * 53 + i * 3) % 17) / 10 - 0.8);
  }
}

export default {
  captures: ["150115", "150122"],
  construire(P) {
    const { THREE } = P;
    BUISSONS_115.forEach(([cap, d, r], i) => P.objet('150115', cap, d, (A, S, { mat }) => buisson(A, mat, THREE, r, i)));
    BUISSONS_122.forEach(([cap, d, r], i) => P.objet('150122', cap, d, (A, S, { mat }) => buisson(A, mat, THREE, r, i)));
    HERBES.forEach(([cap, d], i) => P.objet('150122', cap, d, (A, S, { mat }) => herbe(A, mat, THREE, i)));

    // 150115, à gauche : grand panneau sur poteau (visuel volontairement neutre, aucun texte recopié)
    P.objet('150115', 171, 15, (A, S, { mat }) => {
      A.box(0.12, 3.4, 0.12, 1.2, 1.7, -0.06, mat(0x8a8f94));
      A.box(3, 2.2, 0.08, -0.2, 2.6, 0, mat(0xe8e8e4));
      A.box(2.7, 1.1, 0.02, -0.2, 2.95, 0.06, mat(0x7fa6c9));
      A.box(2.7, 0.75, 0.02, -0.2, 2.0, 0.06, mat(0x6d5a45));
    });
    // 150115 : véhicule blanc garé derrière le panneau
    P.objet('150115', 166, 23, (A, S, { mat, VITRE }) => {
      A.box(4.2, 0.8, 1.7, 0, 0.75, 0, mat(0xe9ebee));
      A.box(2.4, 0.7, 1.6, -0.4, 1.5, 0, mat(0xe9ebee));
      A.box(2.2, 0.42, 1.62, -0.4, 1.55, 0, VITRE);
      for (const x of [-1.35, 1.35]) for (const z of [-0.8, 0.8]) A.add(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10), mat(0x1b1b1d), x, 0.34, z, 0, Math.PI / 2);
    });

    // 150122 : muret en béton devant le hangar, tas de sable et rondins empilés
    P.objet('150122', 283, 20, (A, S, { mat }) => {
      A.box(9, 1, 0.3, 0, 0.5, 0, mat(0x8f8d87));
      A.box(9.1, 0.1, 0.38, 0, 1.05, 0, mat(0xa3a19b));
    });
    P.objet('150122', 276, 21.2, (A, S, { mat }) => {
      A.add(new THREE.ConeGeometry(1.5, 1.7, 14), mat(0xc9ae7c), 0, 0.85, 0);
    });
    P.objet('150122', 290, 18, (A, S, { mat }) => {
      for (let rang = 0; rang < 3; rang += 1) for (let k = 0; k < 6 - rang; k += 1) {
        A.add(new THREE.CylinderGeometry(0.13, 0.13, 1.2, 7), mat(k % 2 ? 0x7a5533 : 0x8b6540), -0.7 + k * 0.27 + rang * 0.135, 0.13 + rang * 0.23, 0, 0, Math.PI / 2);
      }
    });
  },
};
