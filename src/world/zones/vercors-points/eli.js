// Points de vue de eli : captures 151345, 151324. Seul eli écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Les positions sont données en (distance devant l’appareil, écart à droite) en mètres, réglées sur la route du jeu.

// Pose `dessin` par tronçons de `pas` mètres entre deux points ; dans dessin, x suit la ligne, z va vers la route ou l’opposé.
function ligne(P, h, de, vers, pas, dessin) {
  const v = P.vue(h), c = v.cap * Math.PI / 180;
  const monde = ([d, l]) => [v.x + Math.sin(c) * d + Math.cos(c) * l, v.z - Math.cos(c) * d + Math.sin(c) * l];
  const a = monde(de), b = monde(vers), dx = b[0] - a[0], dz = b[1] - a[1];
  const long = Math.hypot(dx, dz), n = Math.max(1, Math.round(long / pas));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = a[0] + dx * t - v.x, z = a[1] + dz * t - v.z;
    const cap = Math.atan2(x, -z) * 180 / Math.PI;
    P.objet(h, cap, Math.hypot(x, z), (A, S, o) => dessin(A, S, o, long / n, i), Math.atan2(-dz, dx) + cap * Math.PI / 180);
  }
}
const point = (P, h, d, l, dessin) => ligne(P, h, [d - 0.05, l], [d + 0.05, l], 1, (A, S, o) => { S.rotation.y = -P.vue(h).cap * Math.PI / 180; dessin(A, S, o); });

export default {
  captures: ['151345', '151324'],
  construire(P) {
    const T = P.THREE;
    const cyl = (r1, r2, h, n = 8) => new T.CylinderGeometry(r1, r2, h, n);

    // 151345 : mur de pierre moussu à gauche de la route
    ligne(P, '151345', [3, -4.6], [27, -13.6], 1.6, (A, S, { mat }, L, i) => {
      A.box(L + 0.05, 2.0, 0.4, 0, 0.6, 0, mat(0x6b6a62));
      for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) {
        const g = [0x7d7b72, 0x5d5c55, 0x8a877c][(i + r + k) % 3];
        A.box(L / 3 - 0.06, 0.3, 0.48, (k - 1) * L / 3 + (r % 2) * 0.1, 0.22 + r * 0.36, 0, mat(g));
      }
      A.box(L + 0.05, 0.12, 0.54, 0, 1.64, 0, mat(i % 3 ? 0x56603f : 0x6f6d65));
    });
    // 151345 : rideau de sapins et herbes à fleurs blanches à droite
    ligne(P, '151345', [7, 3.4], [33, -3], 2.6, (A, S, { mat }, L, i) => {
      const h = 7 + (i % 3) * 1.1, z = (i % 2) * 0.9;
      A.add(cyl(0.1, 0.18, h), mat(0x4a3a2c), 0, h / 2, z);
      for (let e = 0; e < 6; e++) A.add(new T.ConeGeometry(1.7 - e * 0.23, 1.6, 9), mat(e % 2 ? 0x27452a : 0x2f5230), 0, 1.7 + e * (h - 1.7) / 5.6, z, e * 0.7);
    });
    ligne(P, '151345', [3.5, 1.7], [28, -4.4], 0.8, (A, S, { mat }, L, i) => {
      for (let k = 0; k < 4; k++) {
        const x = (k - 1.5) * 0.2, z = ((i + k) % 3 - 1) * 0.18, h = 0.22 + ((i * 3 + k) % 4) * 0.06;
        A.add(new T.ConeGeometry(0.13, h, 5), mat(k % 2 ? 0x45702f : 0x558236), x, h / 2, z);
        if ((i + k) % 3 === 0) A.box(0.07, 0.05, 0.07, x, h + 0.02, z, mat(0xf2f2ea));
      }
    });
    ligne(P, '151345', [9, 5.6], [34, -0.6], 3.2, (A, S, { mat }, L, i) => {
      const h = 8 + (i % 2) * 1.4;
      for (let e = 0; e < 5; e++) A.add(new T.ConeGeometry(2 - e * 0.32, 2.1, 9), mat(e % 2 ? 0x1f3b24 : 0x26452b), 0, 1.4 + e * (h - 1.4) / 4.6, 0, e * 0.9);
    });
    // 151345 : lampadaire à crosse et panneau rond au fond à gauche
    point(P, '151345', 22, -9.6, (A, S, { mat }) => {
      A.add(cyl(0.07, 0.11, 7), mat(0x8d9296), 0, 3.5, 0);
      A.add(new T.TorusGeometry(0.9, 0.055, 6, 10, Math.PI / 2), mat(0x8d9296), 0.9, 7, 0, 0, 0, Math.PI / 2);
      A.box(0.5, 0.13, 0.22, 1.05, 7.9, 0, mat(0x5a5f63));
    });
    point(P, '151345', 17, -8, (A, S, { mat }) => {
      A.add(cyl(0.04, 0.04, 2.2), mat(0x777c80), 0, 1.1, 0);
      A.add(cyl(0.32, 0.32, 0.05, 16), mat(0x2456a6), 0, 2.35, 0, 0, Math.PI / 2);
    });

    // 151324 : mur de soutènement en béton et grillage à droite
    ligne(P, '151324', [4, 5.2], [15, 8.2], 1.4, (A, S, { mat }, L, i) => {
      A.box(L + 0.04, 1.7, 0.35, 0, 0.5, 0, mat(i % 2 ? 0x8b8a85 : 0x92918b));
      A.box(L + 0.04, 0.1, 0.45, 0, 1.4, 0, mat(0xa5a39c));
      A.box(0.05, 0.9, 0.05, -L / 2, 1.9, 0, mat(0x3f5a45));
      for (const y of [1.75, 2.05, 2.32]) A.box(L, 0.025, 0.02, 0, y, 0, mat(0x3f5a45));
      for (let k = 1; k < 6; k++) A.box(0.012, 0.85, 0.012, -L / 2 + k * L / 6, 1.88, 0, mat(0x3f5a45));
    });
    // 151324 : poteau avec sens prioritaire et limitation à 30
    point(P, '151324', 6.2, 4.2, (A, S, { mat, enseigne }) => {
      A.add(cyl(0.04, 0.04, 2.9), mat(0x33523c), 0, 1.45, 0);
      for (const y of [2.95, 2.3]) {
        A.add(cyl(0.3, 0.3, 0.04, 20), mat(0xc4232a), 0, y, 0.04, 0, Math.PI / 2);
        A.add(cyl(0.23, 0.23, 0.05, 20), mat(0xf4f4f0), 0, y, 0.045, 0, Math.PI / 2);
      }
      const fleche = (x, sens, c) => {
        A.box(0.05, 0.22, 0.02, x, 2.95 - sens * 0.02, 0.08, mat(c));
        A.add(new T.ConeGeometry(0.065, 0.11, 3), mat(c), x, 2.95 + sens * 0.12, 0.08, 0, 0, sens > 0 ? 0 : Math.PI);
      };
      fleche(-0.08, -1, 0x111111); fleche(0.08, 1, 0xc4232a);
      enseigne(S, '30', 0.4, 0.32, 0, 2.3, 0.08, '#f4f4f0', '#111111');
    });
    // 151324 : petit îlot, borne noire et panneau bleu à flèche au débouché de la rue
    point(P, '151324', 14, 3.2, (A, S, { mat }) => {
      A.add(cyl(0.9, 1, 0.14, 10), mat(0xb5b2aa), 0, 0.07, 0);
      A.add(cyl(0.04, 0.04, 0.8), mat(0x777c80), 0.15, 0.5, 0);
      A.box(0.5, 0.5, 0.04, 0.15, 1.05, 0.02, mat(0x1f57b0));
      A.box(0.07, 0.24, 0.02, 0.19, 1.04, 0.05, mat(0xffffff), 0);
      A.add(new T.ConeGeometry(0.09, 0.13, 3), mat(0xffffff), 0.09, 0.95, 0.05, 0, 0, Math.PI * 0.75);
      A.add(cyl(0.11, 0.13, 0.9), mat(0x161616), -0.45, 0.55, 0);
    });
    // 151324 : clôture basse en bois le long du bas-côté gauche, deux piliers de pierre
    ligne(P, '151324', [7, -5.4], [20, -5.8], 1.6, (A, S, { mat }, L) => {
      A.box(0.12, 1, 0.12, -L / 2, 0.5, 0, mat(0x6e5a41));
      for (const y of [0.55, 0.9]) A.box(L, 0.09, 0.06, 0, y, 0, mat(0x7d684c));
    });
    for (const d of [21, 24]) point(P, '151324', d, -5.6, (A, S, { mat }) => {
      A.box(0.5, 1.2, 0.5, 0, 0.6, 0, mat(0x8f8b80)); A.box(0.62, 0.14, 0.62, 0, 1.27, 0, mat(0xaaa69b));
    });
  },
};
