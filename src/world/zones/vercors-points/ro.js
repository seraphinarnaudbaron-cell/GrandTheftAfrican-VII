// Points de vue de ro : captures 150128, 150133. Seul ro écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Positions estimées d'après les deux photos (cap et distance depuis la prise de vue), non relevées sur le terrain.

/** Poteau, panneau triangulaire et plaque. */
function triangle(A, S, o, cote, hautT, plaque, bord = 0xc22a22, fond = 0xf2f2ee) {
  const { THREE, mat, enseigne } = o;
  const tri = (r, z, c) => A.add(new THREE.CylinderGeometry(r, r, 0.02, 3), mat(c), 0, hautT, z, 0, -Math.PI / 2);
  A.box(0.08, hautT, 0.08, 0, hautT / 2, -0.06, mat(0x4d5b48));
  tri(cote * 0.62, 0, bord); tri(cote * 0.45, 0.015, fond);
  if (!plaque) return;
  const { lignes, w, h, y } = plaque;
  lignes.forEach((t, i) => enseigne(S, t, w, h, 0, y - i * h, 0.02, '#f4f4f0', '#111111'));
  A.box(w + 0.04, h * lignes.length + 0.04, 0.02, 0, y - (h * (lignes.length - 1)) / 2, -0.01, mat(0x222222));
}

export default {
  captures: ['150128', '150133'],
  construire(P) {
    const { THREE, mat, cable } = P;
    const touffe = (h, cap, d, r, haut, c) => P.objet(h, cap, d, (A) => {
      A.add(new THREE.IcosahedronGeometry(r, 0), mat(c), 0, haut - r, 0);
      A.add(new THREE.IcosahedronGeometry(r * 0.75, 0), mat(c), r * 0.7, haut - r * 1.5, 0.2);
      A.add(new THREE.IcosahedronGeometry(r * 0.7, 0), mat(c), -r * 0.7, haut - r * 1.6, 0.3);
      A.box(0.18, Math.max(0.2, haut - r), 0.18, 0, Math.max(0.2, haut - r) / 2, 0, mat(0x5a4632));
    });

    // Panneau de gauche, vu sur les deux photos.
    P.objet('150133', 330, 10.2, (A, S) => triangle(A, S, P, 0.6, 1.95, { lignes: [''], w: 0.45, h: 0.18, y: 1.45 }, 0x8d9296, 0xb9bdc0));
    // Panneau de giratoire à droite, avec sa plaque.
    P.objet('150133', 40, 13.4, (A, S) => triangle(A, S, P, 1.05, 2.35,
      { lignes: ['VOUS N’AVEZ', 'PAS LA PRIORITÉ'], w: 1.0, h: 0.24, y: 1.6 }));
    // Les trois flèches du giratoire, simplifiées (tournées autour du centre du panneau).
    P.objet('150133', 40, 13.36, (A) => {
      for (let i = 0; i < 3; i++) {
        const t = (i * 2 * Math.PI) / 3;
        A.add(new THREE.BoxGeometry(0.2, 0.06, 0.01), mat(0x151515), Math.sin(t) * 0.15, 2.33 + Math.cos(t) * 0.15, 0, 0, 0, -t);
      }
    });

    // Poteau en bois et fils le long de la route.
    const pied = P.pos('150133', 41.5, 14.2), loin = P.pos('150133', 8, 42);
    P.objet('150133', 41.5, 14.2, (A) => {
      A.add(new THREE.CylinderGeometry(0.11, 0.15, 7.6, 8), mat(0x7a6a55), 0, 3.8, 0);
      A.box(0.7, 0.07, 0.07, 0, 7.3, 0, mat(0x555555));
    });
    P.objet('150133', 8, 42, (A) => A.add(new THREE.CylinderGeometry(0.11, 0.15, 7.6, 8), mat(0x7a6a55), 0, 3.8, 0));
    // Les fils sont tracés en coordonnées du monde.
    P.objet('150133', 0, 0, (A, g) => {
      g.position.set(0, 0, 0); g.rotation.y = 0;
      for (const [dx, y] of [[-0.3, 7.35], [0.3, 7.35], [0, 6.6]]) {
        cable(A, [pied[0] + dx, pied[1] + y, pied[2]], [loin[0] + dx, loin[1] + y, loin[2]]);
      }
    });

    // Haies taillées à droite, derrière le panneau, coupées par l'entrée de la maison.
    for (const [cap, d, l] of [[43, 15.5, 2.6], [36, 17, 2.8], [23, 26, 3.5], [25, 31, 3]]) {
      P.objet('150133', cap, d, (A) => {
        A.box(l, 1.9, 0.9, 0, 0.9, 0, mat(0x5b8a38));
        A.box(l * 0.7, 0.35, 0.75, 0.2, 1.95, 0, mat(0x6d9c44));
      });
    }
    // Muret bas et voiture blanche à l'entrée.
    P.objet('150133', 31, 29, (A) => A.box(4, 0.7, 0.3, 0, 0.35, 0, mat(0xb9ad9a)));
    P.objet('150133', 28.5, 35, (A) => {
      A.box(4, 0.7, 1.7, 0, 0.7, 0, mat(0xe8e8e6)); A.box(2.2, 0.6, 1.6, -0.2, 1.33, 0, mat(0xe8e8e6));
      A.box(2.0, 0.4, 1.63, -0.2, 1.37, 0, mat(0x33424f));
      for (const x of [-1.35, 1.35]) for (const z of [-0.82, 0.82]) {
        A.add(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 10), mat(0x1c1c1c), x, 0.34, z, 0, Math.PI / 2);
      }
    });

    // Mur en béton du dépôt, posé par tronçons pour suivre le sol.
    const a = P.pos('150128', 268, 23), b = P.pos('150128', 294, 25);
    const n = 6, dx = (b[0] - a[0]) / n, dz = (b[2] - a[2]) / n;
    for (let i = 0; i < n; i++) {
      const x = a[0] + dx * (i + 0.5) - P.vue('150128').x, z = a[2] + dz * (i + 0.5) - P.vue('150128').z;
      const cap = (Math.atan2(x, -z) * 180) / Math.PI;
      P.objet('150128', cap, Math.hypot(x, z), (A, g) => {
        g.rotation.y = -Math.atan2(dz, dx);
        A.box(Math.hypot(dx, dz) + 0.05, 1.7, 0.3, 0, 0.45, 0, mat(0x8f8b82));
      });
    }
    // Tas de sable derrière le mur, tas de pierres devant.
    P.objet('150128', 275, 31, (A) => A.add(new THREE.ConeGeometry(4.2, 3.4, 12), mat(0xcdb489), 0, 1.6, 0));
    P.objet('150128', 288, 17, (A) => {
      for (let i = 0; i < 7; i++) {
        A.add(new THREE.IcosahedronGeometry(0.22, 0), mat(0x8a7a62), (i % 4) * 0.34 - 0.5, 0.16 + (i > 3 ? 0.28 : 0), (i % 2) * 0.2);
      }
    });

    // Bosquet au bord de la route et buissons au-delà.
    for (const [cap, d, r, h, c] of [[314, 15, 1.7, 6.5, 0x4c7a2c], [320, 16, 1.9, 8, 0x3f6b2a], [326, 15, 1.4, 5, 0x55822f],
      [312, 13, 0.8, 1.8, 0x55822f], [341, 24, 1.8, 4.2, 0x4c7a2c], [349, 30, 2, 4.5, 0x3f6b2a]]) {
      touffe('150128', cap, d, r, h, c);
    }
  },
};
