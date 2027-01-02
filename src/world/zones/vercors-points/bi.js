// Points de vue de bi : captures 151752, 151737. Seul bi écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Caps et distances estimés à l'œil sur les captures (NON mesurés).

/** Découpe la ligne A → B ([cap, distance]) en tronçons d'environ `pas` mètres ; x local le long de la ligne. */
function ligne(P, h, A, B, pas, dessin) {
  const a = P.pos(h, ...A), b = P.pos(h, ...B), v = P.vue(h);
  const dx = b[0] - a[0], dz = b[2] - a[2], n = Math.max(1, Math.round(Math.hypot(dx, dz) / pas)), L = Math.hypot(dx, dz) / n;
  for (let i = 0; i < n; i += 1) {
    const k = (i + 0.5) / n, x = a[0] + dx * k - v.x, z = a[2] + dz * k - v.z, cap = Math.atan2(x, -z);
    P.objet(h, cap * 180 / Math.PI, Math.hypot(x, z), (At, S, O) => dessin(At, L, O, i), Math.atan2(-dz, dx) + cap);
  }
}

/** Feuillage d'une haie : petites boules irrégulières (tirage fixe) réparties sur la longueur L, entre y0 et y1. */
function touffes(A, THREE, mat, L, couleurs, y0, y1, r, graine) {
  const n = Math.ceil(L / r * 1.6);
  for (let k = 0; k < n; k += 1) {
    for (let j = 0; j < 3; j += 1) {
      const t = Math.abs(Math.sin((graine * 31 + k * 7 + j * 3) * 12.9898)) % 1;
      A.add(new THREE.IcosahedronGeometry(r * (0.75 + t * 0.4), 0), mat(couleurs[(k + j) % couleurs.length]),
        -L / 2 + (k + 0.5) * L / n, y0 + (y1 - y0) * (j / 2) + (t - 0.5) * 0.14, (j === 1 ? 0.14 : 0) + (t - 0.5) * 0.18);
    }
  }
}

export default {
  captures: ['151752', '151737'],
  construire(P) {
    // ——— 151752 : haie brune devant la maison beige
    ligne(P, '151752', [170, 11.2], [217, 10.6], 1.1, (A, L, { mat, THREE }, i) => {
      A.box(L + 0.1, 0.95, 0.4, 0, 0.68, 0, mat(0x80512a));
      touffes(A, THREE, mat, L, [0x9a6630, 0x8a5626, 0xa9743a], 0.55, 1.25, 0.27, i);
      A.box(0.07, 0.25, 0.07, 0, 0.1, 0, mat(0x4f3b2a));
    });
    // poteau : deux plaques brunes, interdiction de stationner, petit cartouche blanc
    P.objet('151752', 175, 10, (A, S, { mat, THREE }) => {
      A.box(0.07, 3, 0.07, 0, 1.5, -0.05, mat(0x8d9297));
      for (const [w, y] of [[0.75, 2.85], [0.9, 2.58]]) A.box(w, 0.22, 0.04, 0.05, y, 0, mat(0x5b3a26));
      A.add(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 20), mat(0xc0282c), 0, 2.15, 0.01, 0, Math.PI / 2);
      A.add(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 20), mat(0x2853a6), 0, 2.15, 0.015, 0, Math.PI / 2);
      A.add(new THREE.BoxGeometry(0.54, 0.07, 0.02), mat(0xc0282c), 0, 2.15, 0.05, 0, 0, -Math.PI / 4);
      A.box(0.42, 0.22, 0.03, 0, 1.72, 0.01, mat(0xf0f0ec));
    });
    // second poteau, plus loin, avec sa petite plaque
    P.objet('151752', 159, 13, (A, S, { mat }) => {
      A.box(0.06, 1.8, 0.06, 0, 0.9, -0.03, mat(0x8d9297));
      A.box(0.4, 0.55, 0.03, 0, 1.55, 0.01, mat(0xf0f0ec));
    });

    // ——— 151737 : panneaux de l'îlot
    P.objet('151737', 307, 11, (A, S, { mat, enseigne }) => {
      A.box(0.08, 2.1, 0.08, 0, 1.05, -0.06, mat(0x8d9297));
      A.box(1.6, 0.56, 0.04, 0.1, 2.08, -0.01, mat(0xf4f4f0));
      enseigne(S, 'TOUTES', 1.3, 0.24, 0.1, 2.21, 0.015, '#f4f4f0', '#151515');
      enseigne(S, 'DIRECTIONS', 1.45, 0.24, 0.1, 1.95, 0.015, '#f4f4f0', '#151515');
      enseigne(S, 'P →', 1.3, 0.28, 0, 1.52, 0.015, '#1f4fa3', '#ffffff');
    });
    // lampadaire à deux crosses
    P.objet('151737', 319, 13.7, (A, S, { mat, cable }) => {
      A.box(0.14, 6.4, 0.14, 0, 3.2, 0, mat(0xb9bdc0));
      for (const s of [-1, 1]) {
        cable(A, [0, 6.3, 0], [s * 0.5, 7.0, 0], 0.045, 0xb9bdc0);
        cable(A, [s * 0.5, 7.0, 0], [s * 1.2, 7.25, 0], 0.045, 0xb9bdc0);
        A.box(0.55, 0.16, 0.26, s * 1.4, 7.22, 0, mat(0xd8dadc));
      }
    });
    // clôture blanche à barreaux sur muret de pierre
    ligne(P, '151737', [297, 18.5], [324, 23], 2, (A, L, { mat }) => {
      const blanc = mat(0xf0efe8);
      A.box(L, 0.45, 0.3, 0, 0.22, 0, mat(0x9d9686));
      for (const y of [0.62, 1.08]) A.box(L, 0.07, 0.05, 0, y, 0, blanc);
      for (let x = -L / 2 + 0.1; x < L / 2; x += 0.2) A.box(0.08, 0.82, 0.04, x, 0.86, 0.04, blanc);
    });
    // voitures garées du parking (simples volumes, sans collision)
    for (const [cap, dist, couleur] of [[1, 21, 0x2f5f9e], [5, 21, 0x3a3d42], [10, 21, 0x8f969c], [16, 20.5, 0xc9cdd0], [31, 24, 0x2b2e34], [37, 23, 0xa9aeb2]]) {
      P.objet('151737', cap, dist, (A, S, { mat, VITRE, THREE }) => {
        const caisse = mat(couleur);
        A.box(1.7, 0.6, 3.9, 0, 0.65, 0, caisse);
        A.box(1.56, 0.5, 2.1, 0, 1.2, -0.25, VITRE());
        A.box(1.6, 0.08, 1.75, 0, 1.49, -0.3, caisse);
        for (const x of [-0.8, 0.8]) for (const z of [-1.25, 1.25]) A.add(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), mat(0x17181a), x, 0.32, z, 0, 0, Math.PI / 2);
        for (const x of [-0.55, 0.55]) A.box(0.35, 0.14, 0.03, x, 0.75, 1.96, mat(0x9a1f22));
      }, 0.15);
    }
    // panneau d'information du parking
    P.objet('151737', 9, 24, (A, S, { mat }) => {
      for (const x of [-0.7, 0.7]) A.box(0.08, 2.3, 0.08, x, 1.15, 0, mat(0x4a352a));
      A.box(1.55, 1.0, 0.06, 0, 1.75, 0.02, mat(0x2f6b4a));
      A.box(1.35, 0.8, 0.02, 0, 1.75, 0.07, mat(0xe8e6da));
    });
    // haie verte au fond du parking
    ligne(P, '151737', [356, 32], [33, 42], 3, (A, L, { mat, THREE }, i) => {
      A.box(L + 0.1, 1.5, 0.7, 0, 0.75, 0, mat(0x4c6a2c));
      touffes(A, THREE, mat, L, [0x55742f, 0x486428], 0.5, 1.6, 0.45, i);
    });
  },
};
