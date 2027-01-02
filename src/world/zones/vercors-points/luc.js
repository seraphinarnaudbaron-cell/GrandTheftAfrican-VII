// Points de vue de luc : captures 150442, 150448. Seul luc écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
const rad = (d) => (d * Math.PI) / 180;

// Pose un motif le long d'une ligne brisée de points [cap, distance] vus depuis la capture h, tous les `pas` mètres environ.
// Dans `dessin`, x suit la ligne et `l` est la longueur du tronçon.
function ligne(P, h, points, pas, dessin) {
  const xz = points.map(([c, d]) => [Math.sin(rad(c)) * d, -Math.cos(rad(c)) * d]);
  for (let s = 1; s < xz.length; s++) {
    const [ax, az] = xz[s - 1], [bx, bz] = xz[s], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / pas));
    for (let i = 0; i < n; i++) {
      const x = ax + ((bx - ax) * (i + 0.5)) / n, z = az + ((bz - az) * (i + 0.5)) / n;
      const cap = (Math.atan2(x, -z) * 180) / Math.PI;
      P.objet(h, cap, Math.hypot(x, z), (A, S, o) => dessin(A, o, L / n, i), Math.atan2(az - bz, bx - ax) + rad(cap));
    }
  }
}

function voiture(A, { THREE, mat, VITRE }, couleur, haut) {
  const peinture = mat(couleur), pneu = mat(0x17171a), jante = mat(0xb8bcc2);
  A.box(4.4, 0.55, 1.8, 0, 0.62, 0, peinture);
  A.box(haut ? 3 : 2.2, haut ? 0.8 : 0.5, 1.66, haut ? -0.65 : -0.3, haut ? 1.3 : 1.15, 0, peinture);
  A.box(haut ? 2.5 : 1.9, haut ? 0.45 : 0.34, 1.68, haut ? -0.4 : -0.3, haut ? 1.4 : 1.17, 0, VITRE);
  A.box(0.06, 0.14, 1.5, 2.21, 0.72, 0, mat(0xe8eef2)); A.box(0.06, 0.14, 1.5, -2.21, 0.75, 0, mat(0x9a1f1f));
  for (const x of [-1.4, 1.4]) for (const z of [-0.85, 0.85]) {
    A.add(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12), pneu, x, 0.34, z, 0, Math.PI / 2);
    A.add(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 10), jante, x, 0.34, z, 0, Math.PI / 2);
  }
}

const herbes = (A, { THREE, mat }, l) => {
  for (let i = 0; i < 7; i++) A.add(new THREE.ConeGeometry(0.09, 0.3 + (i % 3) * 0.1, 5), mat(i % 2 ? 0x5d7a34 : 0x7b8f46), (i / 7 - 0.5) * l, 0.18, ((i * 3) % 5) * 0.09 - 0.18);
};
const buisson = (A, { THREE, mat }, r) => {
  for (const [x, y, z, k] of [[0, 0.8, 0, 1], [0.8, 0.55, 0.2, 0.7], [-0.75, 0.6, -0.2, 0.75]]) A.add(new THREE.IcosahedronGeometry(r * k, 0), mat(k === 1 ? 0x3f5a2a : 0x4c6a31), x * r, y * r, z * r);
};

export default {
  captures: ["150442", "150448"],
  construire(P) {
    // 150442 : clôture grillagée à gauche, bordure en pierre, herbes et buissons
    const cloture = [[37, 5.5], [65, 12], [73, 18]];
    ligne(P, "150442", cloture, 2, (A, { mat }, l) => {
      const fer = mat(0x8d9398);
      A.box(0.07, 1.8, 0.07, -l / 2, 0.9, 0, fer);
      for (const y of [0.25, 0.95, 1.65]) A.box(l, 0.035, 0.035, 0, y, 0, fer);
      for (let x = -l / 2 + 0.15; x < l / 2; x += 0.15) A.box(0.012, 1.5, 0.012, x, 0.95, 0, fer);
    });
    ligne(P, "150442", cloture.map(([c, d]) => [c + 5, d]), 0.6, (A, { mat }, l, i) => A.box(l - 0.04, 0.16, 0.24, 0, 0.07, 0, mat(i % 2 ? 0x8f8d88 : 0x9d9b94)));
    ligne(P, "150442", cloture.map(([c, d]) => [c + 2, d]), 0.9, (A, o, l) => herbes(A, o, l));
    for (const [cap, dist, r] of [[40, 10, 0.9], [52, 13, 1.1], [63, 15, 1], [70, 21, 1.4]]) P.objet("150442", cap, dist, (A, S, o) => buisson(A, o, r));
    // poteau électrique au bout de la clôture et ses deux câbles
    P.objet("150442", 73, 19, (A, S, { mat, cable }) => {
      A.box(0.24, 8.5, 0.24, 0, 4.25, 0, mat(0x5a4632)); A.box(1.1, 0.08, 0.08, 0, 8.2, 0, mat(0x444444));
      for (const x of [-0.45, 0.45]) cable(A, [x, 8.25, 0], [x - 6, 7.6, 19]);
    });

    // 150448 : voiture grise et fourgon noir garés
    P.objet("150448", 141, 11.5, (A, S, o) => voiture(A, o, 0xb9bdc3, false), 0.2);
    P.objet("150448", 138, 16, (A, S, o) => voiture(A, o, 0x202227, true), 0.2);
    // haie taillée derrière le muret blanc (le muret existe déjà)
    ligne(P, "150448", [[205, 7.4], [180, 10.5], [157, 17]], 1.1, (A, { mat }, l, i) => A.box(l + 0.1, 2.3 + (i % 2) * 0.12, 0.8, 0, 1.15, 0, mat(i % 2 ? 0x56492f : 0x4d5a2c)));
    ligne(P, "150448", [[210, 4], [185, 6], [165, 11]], 0.8, (A, o, l) => herbes(A, o, l));
    // poteau en bois et câbles
    P.objet("150448", 190, 5.2, (A, S, { mat, cable }) => {
      A.box(0.17, 7, 0.17, 0, 3.5, 0, mat(0x6b5439)); A.box(0.2, 0.35, 0.2, 0, 2, 0, mat(0xb8432f));
      for (const y of [6.4, 6.8]) cable(A, [0, y, 0], [-14, y - 0.6, -6]);
    });
    // poteau indicateur : deux flèches, panneau « voie sans issue » et nom du chemin
    P.objet("150448", 201, 4.5, (A, S, { mat, enseigne }) => {
      A.box(0.13, 3.6, 0.13, 0, 1.8, -0.09, mat(0x7a5a3a));
      for (const [texte, y] of [["Les Bains →", 3.35], ["← Le Balcon", 3.02]]) { A.box(1.14, 0.29, 0.05, 0, y, -0.03, mat(0x8a6844)); enseigne(S, texte, 1.04, 0.21, 0, y, 0.0, "#5f8f78", "#ffffff"); }
      A.box(0.8, 0.8, 0.03, 0, 2.38, -0.01, mat(0xf2f2ee)); A.box(0.73, 0.73, 0.02, 0, 2.38, 0.008, mat(0x1f5fae));
      A.box(0.13, 0.45, 0.01, 0, 2.3, 0.024, mat(0xf2f2ee)); A.box(0.4, 0.14, 0.012, 0, 2.57, 0.026, mat(0xc22b24));
      enseigne(S, "CHEMIN", 0.66, 0.2, 0, 1.82, 0.02, "#f4f4f0", "#1d2b4f"); enseigne(S, "de la BESSIA", 0.66, 0.2, 0, 1.62, 0.02, "#f4f4f0", "#1d2b4f");
    });
  },
};
