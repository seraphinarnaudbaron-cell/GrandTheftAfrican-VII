// Points de vue de nael : captures 150242, 150237. Seul nael écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Positions estimées à l'œil sur les photos (pas de mesure) : haie et frênes à droite du chemin, panneau, blocs béton, tas de gravier, voitures.
export default {
  captures: ['150242', '150237'],
  construire(P) {
    const { THREE, mat } = P, H = '150242', rad = Math.PI / 180;
    const verts = [0x7d9c55, 0x93ad66, 0xa6ba82];
    // Point à `s` m le long du chemin (cap 15°) et `e` m à sa droite, rendu en (cap, distance) depuis la prise de vue.
    const en = (s, e) => {
      const x = Math.sin(15 * rad) * s + Math.sin(105 * rad) * e, n = Math.cos(15 * rad) * s + Math.cos(105 * rad) * e;
      return [Math.atan2(x, n) / rad, Math.hypot(x, n)];
    };
    const boule = (A, r, x, y, z, i, h = 1) => {
      const g = new THREE.IcosahedronGeometry(r, 1); g.scale(1, h, 1); A.add(g, mat(verts[i % 3]), x, y, z, i * 1.7);
    };
    // Haie libre : touffes irrégulières (suite fixe, sans hasard), plus basse là où le bâtiment d'en face se voit (150237).
    for (let i = 0; i < 34; i++) {
      const s = -8 + i * 1.15, bas = s > -3 && s < 0.5;
      P.objet(H, ...en(s, 4.9 + ((i * 7) % 5) * 0.18), (A) => {
        const k = (bas ? 0.6 : 1) * (0.9 + ((i * 3) % 4) * 0.12);
        boule(A, 0.95 * k, 0, 0.7 * k, 0, i, 1.1);
        boule(A, 0.65 * k, 0.55, 1.55 * k, 0.2, i + 1);
        boule(A, 0.55 * k, -0.5, 1.3 * k, -0.25, i + 2);
      });
    }
    // Grands frênes et saules derrière la haie ; le premier est le tronc au centre de la photo 150237.
    [[82, 5.4, 5.5], [...en(9, 5.8), 6.5], [...en(15, 5.6), 6], [...en(22, 6), 5], [...en(-7, 5.8), 5.5]].forEach(([cap, d, haut], j) => {
      P.objet(H, cap, d, (A) => {
        A.box(0.22, haut * 0.65, 0.22, 0, haut * 0.32, 0, mat(0x5b5348));
        for (let i = 0; i < 11; i++) {
          const a = i * 2.4, r = 0.35 + (i % 4) * 0.4;
          boule(A, 0.7 + (i % 3) * 0.18, Math.cos(a) * r, haut * 0.55 + (i % 6) * haut * 0.09, Math.sin(a) * r, i + j, 0.75);
        }
      });
    });
    // Panneau vert et blanc sur deux poteaux, devant la haie (sans texte recopié).
    P.objet(H, 24, 17, (A) => {
      for (const x of [-0.45, 0.45]) A.box(0.08, 2.3, 0.08, x, 1.15, 0, mat(0x6d6f70));
      A.box(1.05, 1.35, 0.05, 0, 1.75, 0.02, mat(0x3f7a55));
      A.box(0.82, 1.0, 0.02, 0, 1.78, 0.06, mat(0xe8e8e2));
    });
    // Blocs de béton alignés en bord de parking.
    [en(19, -6.6), en(21.2, -6.5), en(23.4, -6.4)].forEach(([cap, d]) => P.objet(H, cap, d, (A) => {
      A.box(1.7, 0.5, 0.55, 0, 0.25, 0, mat(0xa9a69c));
    }, 0.15));
    // Tas de gravier clair.
    for (const [cap, d, r] of [[...en(29, -8.5), 2.2], [...en(33, -8), 1.5]]) P.objet(H, cap, d, (A) => {
      A.add(new THREE.ConeGeometry(r, r * 0.55, 9), mat(0xc4b79a), 0, r * 0.27, 0);
    });
    // Voitures garées au fond (formes simples).
    [[...en(40, -7.5), 0x2f3a4a], [...en(43.5, -7.5), 0xd8d8d5], [...en(47, -7.5), 0x55585c]].forEach(([cap, d, c]) => P.objet(H, cap, d, (A) => {
      A.box(1.75, 0.65, 4.1, 0, 0.68, 0, mat(c));
      A.box(1.6, 0.5, 2.1, 0, 1.25, -0.2, mat(0x26303a));
      A.box(1.62, 0.08, 1.6, 0, 1.53, -0.2, mat(c));
      for (const x of [-0.85, 0.85]) for (const z of [-1.3, 1.3]) A.box(0.22, 0.62, 0.62, x, 0.31, z, mat(0x1b1b1b));
    }, 1.2));
  },
};
