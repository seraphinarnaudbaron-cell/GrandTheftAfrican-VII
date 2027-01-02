// Points de vue de noa : captures 150222, 150215. Seul noa écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Dépôt de matériaux au pied du talus : tas de gravier, tas de terre, murets en béton, gabion, rochers, fleurs jaunes.
// Positions estimées à l’œil sur les deux photos (le tas de gravier est visible sur les deux).
export default {
  captures: ['150222', '150215'],
  construire(P) {
    const T = P.THREE;
    let n = 7;
    const hasard = () => ((n = (n * 16807) % 2147483647) / 2147483647);
    // tas conique irrégulier, base enfoncée pour suivre la pente
    const tas = (h, cap, d, rx, haut, rz, couleur) => P.objet(h, cap, d, (A, S, { mat }) => {
      const g = new T.ConeGeometry(1, 1, 22, 5, true), p = g.attributes.position;
      for (let i = 0; i < p.count; i += 1) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        // même bosse pour les sommets confondus : pas de fente dans le tas
        const k = y > 0.49 ? 1 : 1 + 0.12 * Math.sin(5 * Math.atan2(z, x) + 7 * y);
        p.setXYZ(i, x * k * rx, (y + 0.5) * (haut + 0.6), z * k * rz);
      }
      g.computeVertexNormals();
      A.add(g, mat(couleur), 0, -0.6, 0);
    });
    // cailloux dispersés sur une bande (largeur, profondeur, hauteur)
    const cailloux = (h, cap, d, large, prof, haut, nb, taille, couleur) => {
      for (let i = 0; i < nb; i += 1) {
        const c = cap + (hasard() - 0.5) * large, dd = d + (hasard() - 0.5) * prof;
        P.objet(h, c, dd, (A, S, { mat }) => {
          const t = taille * (0.5 + hasard());
          A.add(new T.DodecahedronGeometry(t, 0), mat(couleur), 0, hasard() * haut + t * 0.3, 0, hasard() * 6, hasard() * 6, 0);
        });
      }
    };

    tas('150222', 277, 8.6, 4.8, 2.4, 3.8, 0xd9d2c0); // gravier clair
    tas('150215', 327, 17, 4.5, 2.5, 3.0, 0x8a6e4c); // terre
    tas('150215', 338, 18.5, 2.8, 1.4, 2.4, 0x9c8260);

    // talus rocheux entamé, derrière le gravier
    cailloux('150222', 248, 11.5, 40, 2.5, 0.6, 70, 0.2, 0xd6d0c2);
    cailloux('150222', 244, 11, 34, 2, 0.5, 30, 0.2, 0xb3a58a);
    // gravats autour du tas de terre
    cailloux('150215', 333, 14.5, 22, 3, 0.2, 30, 0.18, 0xa89a80);
    // fleurs jaunes dans l’herbe du talus
    cailloux('150222', 240, 16, 28, 6, 0.25, 60, 0.13, 0xe6c619);

    // murets en blocs de béton : du premier plan vers le fond, puis le long du fond
    const muret = (h, c1, d1, c2, d2, nb) => {
      const pt = (c, d) => [Math.sin(c * Math.PI / 180) * d, -Math.cos(c * Math.PI / 180) * d];
      const [x1, z1] = pt(c1, d1), [x2, z2] = pt(c2, d2), dx = (x2 - x1) / nb, dz = (z2 - z1) / nb;
      for (let i = 0; i < nb; i += 1) {
        const x = x1 + dx * (i + 0.5), z = z1 + dz * (i + 0.5);
        const cap = Math.atan2(x, -z) * 180 / Math.PI, d = Math.hypot(x, z);
        const lacet = -Math.atan2(dz, dx); // axe long du bloc dans le repère monde
        P.objet(h, cap, d, (A, S, { mat }) => {
          A.box(Math.hypot(dx, dz) - 0.06, 1.3, 0.3, 0, 0.4, 0, mat(0x9d988c));
          A.box(Math.hypot(dx, dz) - 0.06, 0.08, 0.34, 0, 1.09, 0, mat(0xb4afa3));
        }, lacet + cap * Math.PI / 180);
      }
    };
    muret('150215', 345, 8.5, 318, 15, 4);
    muret('150215', 338, 21, 4, 17, 6);

    // gabion au pied du talus
    P.objet('150222', 226, 7.5, (A, S, { mat }) => {
      const fil = mat(0x6f7275);
      A.box(1.1, 0.65, 0.7, 0, 0.33, 0, mat(0x8f8b82));
      for (let i = 0; i < 26; i += 1) {
        A.add(new T.DodecahedronGeometry(0.09, 0), mat(0xc4bfb2), -0.48 + hasard() * 0.96, 0.1 + hasard() * 0.48, 0.34, hasard() * 6, hasard() * 6, 0);
      }
      for (let x = -0.56; x <= 0.57; x += 0.28) A.box(0.02, 0.68, 0.02, x, 0.34, 0.42, fil);
      for (const y of [0.02, 0.24, 0.46, 0.67]) A.box(1.14, 0.02, 0.02, 0, y, 0.42, fil);
    });
  },
};
