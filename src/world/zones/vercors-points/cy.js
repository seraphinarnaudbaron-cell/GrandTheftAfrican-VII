// Points de vue de cy : captures 151527. Seul cy écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Caps et distances estimés sur la photo (non mesurés sur place).
const H = '151527';

export default {
  captures: [H],
  construire(P) {
    const { THREE } = P;
    const boule = (r) => new THREE.IcosahedronGeometry(r, 1);

    // lampadaire à crosse, côté droit : la tête revient au-dessus de la chaussée
    P.objet(H, 331, 16, (A, S, { mat, cable }) => {
      const acier = mat(0x8d9296);
      A.add(new THREE.CylinderGeometry(0.07, 0.1, 6.4, 8), acier, 0, 3.2, 0);
      const crosse = [[0, 6.4], [-0.2, 6.9], [-0.65, 7.2], [-1.3, 7.25]];
      for (let i = 0; i < 3; i += 1) cable(A, [...crosse[i], 0], [...crosse[i + 1], 0], 0.055, 0x8d9296);
      A.box(0.6, 0.16, 0.3, -1.55, 7.2, 0, mat(0x4f5458));
    });

    // gros buisson taillé en haut du talus
    P.objet(H, 2, 14, (A, S, { mat }) => {
      for (const [x, y, z, r] of [[0, 1.0, 0, 1.25], [-0.8, 0.75, 0.2, 0.9], [0.85, 0.8, -0.1, 0.95], [0.1, 1.6, -0.2, 0.8]]) {
        A.add(boule(r), mat(0x3c5e2a), x, y, z);
      }
    });

    // végétation serrée à gauche, derrière le garde-corps
    for (const [cap, dist, taille, teinte] of [[266, 11, 1.2, 0x3f6b2f], [274, 13, 1.6, 0x4d7a34], [281, 11, 1.0, 0x5a8a3c],
      [287, 15, 1.7, 0x3a5f2c], [293, 19, 1.5, 0x4d7a34], [278, 18, 2.0, 0x35572a]]) {
      P.objet(H, cap, dist, (A, S, { mat }) => {
        const m = mat(teinte);
        for (const [x, y, r] of [[0, 1, 1], [-0.7, 0.6, 0.7], [0.75, 0.7, 0.75], [0.15, 1.7, 0.65]]) {
          A.add(boule(r * taille), m, x * taille, y * taille, 0);
        }
      });
    }

    // sapins au fond à gauche
    for (const [cap, dist, h] of [[303, 48, 10], [307, 56, 12], [311, 66, 11], [299, 42, 9]]) {
      P.objet(H, cap, dist, (A, S, { mat }) => {
        A.add(new THREE.CylinderGeometry(0.18, 0.25, h * 0.2, 6), mat(0x4a3526), 0, h * 0.1, 0);
        for (let i = 0; i < 4; i += 1) {
          A.add(new THREE.ConeGeometry(h * (0.2 - i * 0.033), h * 0.34, 8), mat(0x24432a), 0, h * (0.3 + i * 0.185), 0);
        }
      });
    }
  },
};
