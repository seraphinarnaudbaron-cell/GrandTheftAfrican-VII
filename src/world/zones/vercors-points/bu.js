// Points de vue de bu : captures 151629, 151634. Seul bu écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Caps et distances estimés à l’œil sur les captures (non mesurés). Le marquage au sol (hachures, triangles) revient à Elsa.
export default {
  captures: ["151629", "151634"],
  construire(P) {
    const { THREE, mat, enseigne } = P;
    const fer = mat(0x232b38), beton = mat(0xc9c6bb), acier = mat(0x8d9296), blanc = mat(0xf2f2ee);

    // Suite de points [cap, distance] : muret qui suit le sol, surmonté (ou non) d’une grille à barreaux.
    const cloture = (points, muret, grille) => {
      const [c0, d0] = points[0], o = P.pos('151629', c0, d0);
      P.objet('151629', c0, d0, (A) => {
        const local = points.map(([c, d]) => P.pos('151629', c, d).map((v, i) => v - o[i]));
        for (let k = 1; k < local.length; k += 1) {
          const [a, b] = [local[k - 1], local[k]];
          const long = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.ceil(long / 1.5), ry = Math.atan2(a[2] - b[2], b[0] - a[0]);
          for (let i = 0; i < n; i += 1) {
            const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
            const barre = (l, h, p, yy, m) => A.add(new THREE.BoxGeometry(l, h, p), m, x, y + yy, z, ry);
            if (muret) barre(long / n + 0.04, muret + 0.4, 0.28, muret / 2 - 0.2, beton);
            if (!grille) continue;
            for (const yy of [muret + 0.15, muret + grille]) barre(long / n, 0.05, 0.05, yy, fer);
            for (let j = 0; j < 8; j += 1) {
              const s = ((j + 0.5) / 8 - 0.5) * long / n;
              A.box(0.03, grille + 0.1, 0.03, x + Math.cos(ry) * s, y + muret + grille / 2 + 0.05, z - Math.sin(ry) * s, fer);
            }
          }
        }
      }, c0 * Math.PI / 180);   // repère local aligné sur le monde
    };
    // Portail métal à deux vantaux, puis muret au pied du talus jusqu’au local technique.
    cloture([[37, 20], [44, 20.5]], 0, 1.7);
    cloture([[45, 20.5], [52, 21]], 0, 1.7);
    cloture([[54, 21], [64, 22]], 0.8, 0);
    cloture([[64, 22], [76, 24.3]], 1.4, 1.0);
    // Raccord entre la grille de l’école et le portail.
    cloture([[23, 19], [36, 20]], 0.6, 1.2);
    for (const [cap, d] of [[36.5, 20], [44.5, 20.5], [53, 21]]) P.objet('151629', cap, d, (A) => A.box(0.14, 2.1, 0.14, 0, 1.05, 0, fer));

    // Local technique : murs crème, couvertine, porte métal grise, coffret.
    P.objet('151634', 80, 25, (A) => {
      A.box(4.2, 3.2, 2.4, 0, 1.3, -1.2, mat(0xd9d0b6));
      A.box(4.5, 0.18, 2.7, 0, 2.99, -1.2, beton);
      A.box(1.15, 2.1, 0.08, -0.5, 1.05, 0.04, acier);
      for (let y = 1.45; y < 1.9; y += 0.12) A.box(0.8, 0.04, 0.02, -0.5, y, 0.09, fer);
      A.box(0.06, 0.18, 0.06, -0.1, 1.05, 0.1, fer);
      A.box(0.55, 0.7, 0.12, 1.3, 1.3, 0.06, beton);
    });

    // Panneau d’interdiction de stationner devant la cour.
    P.objet('151629', 14, 14, (A) => {
      A.box(0.07, 2.3, 0.07, 0, 1.15, 0, acier);
      const disque = (r, z, m) => A.add(new THREE.CylinderGeometry(r, r, 0.03, 20), m, 0, 2.3, z, 0, Math.PI / 2);
      disque(0.32, 0.05, mat(0xc0392b)); disque(0.24, 0.065, mat(0x2456a6));
      A.add(new THREE.BoxGeometry(0.5, 0.07, 0.02), mat(0xc0392b), 0, 2.3, 0.09, 0, 0, -Math.PI / 4);
    });

    // Îlot : poteaux directionnels, dos du STOP.
    P.objet('151634', 115, 11, (A, S) => {
      A.box(0.09, 3.6, 0.09, 0, 1.8, 0, acier);
      enseigne(S, 'LES COCHETTES', 1.5, 0.26, 0.1, 3.45, 0.06, '#f4f4f0', '#1c1c1c');
      enseigne(S, 'Lycée', 1.0, 0.24, -0.1, 3.1, 0.06, '#f4f4f0', '#1c1c1c');
      enseigne(S, '', 0.7, 0.2, 0, 2.8, 0.06, '#2f7d4a', '#ffffff');
      enseigne(S, '', 0.55, 0.4, -0.35, 2.3, 0.06, '#2456a6', '#ffffff');
      enseigne(S, '', 0.45, 0.32, 0.3, 2.05, 0.06, '#e0b21f', '#111111');
    });
    P.objet('151634', 119, 9.5, (A) => {
      A.box(0.08, 2.5, 0.08, 0, 1.25, 0, acier);
      A.add(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 8), acier, 0, 2.5, 0.06, 0, Math.PI / 2, Math.PI / 8);
    });

    // Mât d’éclairage et son décor métallique ajouré (deux arceaux et lames).
    P.objet('151634', 121, 12, (A) => {
      A.box(0.14, 7.6, 0.14, 0, 3.8, 0, acier);
      for (const r of [0.55, 0.34]) A.add(new THREE.TorusGeometry(r, 0.03, 6, 24), blanc, 0.2, 6.5, 0.1);
      for (let i = -4; i <= 4; i += 1) A.box(0.03, 1.1 - Math.abs(i) * 0.14, 0.03, 0.2 + i * 0.11, 6.5, 0.1, blanc);
    });

    // Herbes hautes de l’îlot.
    for (const [cap, d, k] of [[106, 10, 0], [112, 9, 1], [117, 8, 2], [122, 9, 3], [110, 11.5, 4], [119, 10.5, 5], [125, 7.5, 6]]) {
      P.objet('151634', cap, d, (A) => {
        for (let i = 0; i < 26; i += 1) {
          const a = i * 2.4 + k, r = 0.07 * Math.sqrt(i), h = 0.35 + 0.3 * ((i * 7 + k) % 5) / 5;
          A.add(new THREE.ConeGeometry(0.05, h, 4), mat(i % 3 ? 0x5e7f34 : 0x7d9444), Math.cos(a) * r, h / 2, Math.sin(a) * r, a, Math.sin(a) * 0.25, Math.cos(a) * 0.25);
        }
      });
    }
  },
};
