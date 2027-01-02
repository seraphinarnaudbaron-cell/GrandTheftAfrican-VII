// Points de vue de emma : captures 151303, 151310. Seul emma écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Distances estimées sur les photos (±30 %), non relevées.

// Pose des tronçons de ~2 m le long d'une ligne [cap, distance] → [cap, distance], chacun sur le sol. x local = le long de la ligne.
function ligne(P, h, a, b, dessin) {
  const v = P.vue(h), pa = P.pos(h, ...a), pb = P.pos(h, ...b);
  const dx = pb[0] - pa[0], dz = pb[2] - pa[2], L = Math.hypot(dx, dz), n = Math.ceil(L / 2), l = L / n;
  const angle = Math.atan2(-dz, dx);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = pa[0] + dx * t - v.x, z = pa[2] + dz * t - v.z;
    const cap = Math.atan2(x, -z) * 180 / Math.PI;
    P.objet(h, cap, Math.hypot(x, z), (A, S, o) => dessin(A, l, o, i), angle + cap * Math.PI / 180);
  }
}

function voiture(A, S, { mat, VITRE }) {
  A.box(4.1, 0.65, 1.7, 0, 0.65, 0, mat(0x6f747a));
  A.box(2.2, 0.55, 1.6, -0.2, 1.25, 0, mat(0x6f747a));
  A.box(2.0, 0.4, 1.63, -0.2, 1.28, 0, VITRE());
  for (const x of [-1.35, 1.35]) for (const z of [-0.8, 0.8]) A.box(0.64, 0.64, 0.22, x, 0.32, z, mat(0x151515));
}

export default {
  captures: ["151303", "151310"],
  construire(P) {
    // — 151310 : à droite de la route, mur de soutènement en pierre et garde-corps à barreaux
    ligne(P, "151310", [25, 10.7], [6, 38], (A, l, { mat }) => {
      A.box(l, 0.8, 0.4, 0, 0.4, 0, mat(0x8d887c));
      A.box(l, 0.1, 0.5, 0, 0.85, 0, mat(0xb5b0a4));
      A.box(l, 0.05, 0.05, 0, 1.85, 0, mat(0x4a3d33));
      for (let x = -l / 2; x < l / 2; x += 0.22) A.box(0.04, 0.95, 0.04, x, 1.37, 0, mat(0x4a3d33));
    });
    // — 151310 : muret blanc et clôture en bois brun, plus à droite
    ligne(P, "151310", [52, 19.5], [25, 35], (A, l, { mat }) => {
      A.box(l, 0.85, 0.25, 0, 0.42, 0, mat(0xd8d4ca));
      for (const y of [1.15, 1.7]) A.box(l, 0.08, 0.06, 0, y, 0, mat(0x5a3422));
      for (let x = -l / 2; x < l / 2; x += 0.25) A.box(0.11, 1.05, 0.04, x, 1.38, 0.05, mat(0x6b3f29));
    });
    // — 151310 : allée en gravier entre les deux murs
    ligne(P, "151310", [38, 12], [15, 34], (A, l, { mat }) => A.box(l + 0.1, 0.12, 2.6, 0, 0.06, 0, mat(0x9a958a)));
    // — 151310 : deux voitures grises garées derrière la clôture
    P.objet("151310", 39, 28, voiture, 0.6);
    P.objet("151310", 48, 24, voiture, 0.7);
    // — 151310 : bas-côté gauche, grillage à piquets et herbes hautes
    ligne(P, "151310", [-41, 13], [-14, 36], (A, l, { mat }) => {
      A.box(0.08, 1.2, 0.08, -l / 2, 0.6, 0, mat(0x6e6a60));
      for (const y of [0.55, 0.85, 1.15]) A.box(l, 0.025, 0.025, 0, y, 0, mat(0x77787a));
      for (let i = 0; i < 9; i++) A.box(0.04, 0.3 + (i % 3) * 0.14, 0.04, -l / 2 + i * l / 9, 0.18 + (i % 3) * 0.07, -0.35, mat(0x7c9447));
    });
    // — 151310 : poteau et câbles à gauche
    P.objet("151310", -33, 20, (A, S, { mat, cable }) => {
      A.box(0.22, 8, 0.22, 0, 4, 0, mat(0x7a6a55));
      A.box(0.9, 0.08, 0.08, 0, 7.6, 0, mat(0x55504a));
      for (const x of [-0.4, 0.4]) cable(A, [x, 7.65, 0], [x, 7.2, -14]);
    });

    // — 151303 : mât gris au premier plan
    P.objet("151303", 285, 5, (A, S, { mat }) => {
      A.box(0.14, 8.5, 0.14, 0, 4.25, 0, mat(0x9b9e9c));
      A.box(0.24, 0.5, 0.24, 0, 0.25, 0, mat(0x7e807e));
    });
    // — 151303 : clôture de piquets de bois irréguliers et herbes, sous les pins
    ligne(P, "151303", [286, 5.6], [330, 7.2], (A, l, { mat }, k) => {
      A.box(l, 0.03, 0.03, 0, 0.8, 0, mat(0x77787a));
      for (let i = 0; i < 8; i++) {
        const h = 0.9 + ((i + k) % 4) * 0.14;
        A.box(0.05, h, 0.05, -l / 2 + i * l / 8, h / 2, 0, mat(0x8b7d66));
        A.box(0.05, 0.25 + (i % 3) * 0.12, 0.05, -l / 2 + (i + 0.5) * l / 8, 0.15, 0.3, mat(0x86a04a));
      }
    });
    // — 151303 : haie de conifères taillés en hauteur, à gauche
    ligne(P, "151303", [250, 7.5], [284, 6.5], (A, l, { mat, THREE }, k) => {
      for (const [x, h] of [[-l / 4, 4.6], [l / 4, 5.3]]) {
        const haut = h - (k % 2) * 0.5;
        A.add(new THREE.ConeGeometry(0.85, haut, 7), mat(k % 2 ? 0x3f5a2c : 0x4b6a33), x, haut / 2, 0);
      }
    });
  },
};
