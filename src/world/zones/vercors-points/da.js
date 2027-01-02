// Points de vue de da : captures 151506, 151500 (même point, deux caps). Seul da écrit ce fichier. Aucun import.
// Mode d'emploi : claude/vercors-points.md. Repère local : x = est, z = sud, en mètres depuis la prise de vue.
const BARRIERE = [[-14.8, 12], [-12.6, 3.4], [-12.9, -1.6], [-11.6, -7], [-14.5, -12], [-17, -17], [-17.5, -27], [-17, -36]];
const MURET = [[3, -16], [0, -25], [-4, -40], [-8, -58]];
const LAMPADAIRES = [[-0.8, -24], [-5, -41]];

export default {
  captures: ['151506', '151500'],
  construire(P) {
    const v = P.vue('151506');
    P.objet('151506', 0, 0.001, (A, S, { mat }) => {
      const T = P.THREE;
      const bois = mat(0x8a735a), pierre = mat(0x6f6f6a), roche = mat(0x9a978e), metal = mat(0x9aa0a4), feuille = mat(0x8fae3c);
      const y0 = P.pos('151506', 0, 0.001)[1];
      const sol = (x, z) => P.pos('151506', Math.atan2(x, -z) * 180 / Math.PI, Math.hypot(x, z))[1] - y0;
      // Découpe une ligne brisée en tronçons d'au plus « pas » mètres qui suivent le sol.
      const troncons = (ligne, pas, dessine) => {
        for (let i = 0; i + 1 < ligne.length; i++) {
          const [ax, az] = ligne[i], [bx, bz] = ligne[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / pas);
          for (let k = 0; k < n; k++) {
            const x1 = ax + (bx - ax) * k / n, z1 = az + (bz - az) * k / n, x2 = ax + (bx - ax) * (k + 1) / n, z2 = az + (bz - az) * (k + 1) / n;
            const l = Math.hypot(x2 - x1, z2 - z1), y1 = sol(x1, z1), y2 = sol(x2, z2);
            dessine({ x1, z1, y1, x: (x1 + x2) / 2, z: (z1 + z2) / 2, y: (y1 + y2) / 2, l, ry: Math.atan2(z1 - z2, x2 - x1), rz: Math.atan2(y2 - y1, l) });
          }
        }
      };
      // Barrière en bois : poteaux et deux lisses.
      troncons(BARRIERE, 2.2, (t) => {
        A.box(0.14, 1.1, 0.14, t.x1, t.y1 + 0.55, t.z1, bois);
        for (const h of [0.55, 0.98]) A.add(new T.BoxGeometry(t.l + 0.1, 0.11, 0.08), bois, t.x, t.y + h, t.z, t.ry, 0, t.rz);
      });
      // Muret de pierre au pied du talus, à droite de la rue.
      troncons(MURET, 2.5, (t) => A.add(new T.BoxGeometry(t.l + 0.1, 0.8, 0.45), pierre, t.x, t.y + 0.35, t.z, t.ry, 0, t.rz));
      // Lampadaires à crosse, tournée vers la chaussée (ouest).
      for (const [x, z] of LAMPADAIRES) {
        const y = sol(x, z);
        A.add(new T.CylinderGeometry(0.08, 0.12, 7.5, 6), metal, x, y + 3.75, z);
        A.add(new T.TorusGeometry(1.6, 0.07, 5, 10, Math.PI / 2), metal, x - 1.6, y + 7.5, z);
        A.box(0.6, 0.16, 0.28, x - 1.8, y + 9.08, z, metal);
      }
      // Îlot : blocs de rocher et massif d'arbustes.
      for (const [x, z, r] of [[-4.2, 6.6, 0.7], [-5.2, 6, 0.55], [-4.9, 7.8, 0.85], [-6.2, 7.4, 0.6]]) {
        A.add(new T.DodecahedronGeometry(r, 0), roche, x, sol(x, z) + r * 0.55, z, x, z);
      }
      for (const [x, z, r] of [[-5.6, 6.9, 0.8], [-5, 7.1, 0.65], [-6.1, 6.4, 0.6]]) A.add(new T.IcosahedronGeometry(r, 1), feuille, x, sol(x, z) + 1, z);
    });
    // Poteau de direction au bord du trottoir (vu sur les deux captures, au cap 300°).
    P.objet('151506', 300, 12.6, (A, S, { mat, enseigne }) => {
      A.box(0.09, 3.4, 0.09, 0, 1.7, 0, mat(0x8d9296));
      enseigne(S, 'VILLARD centre', 2, 0.36, 0, 3.2, 0.06, '#ffffff', '#111111');
      enseigne(S, 'CORRENÇON-en-V.', 2, 0.36, 0, 2.8, 0.06, '#ffffff', '#111111');
      enseigne(S, 'Espace Bois Barbu', 2, 0.36, 0, 2.4, 0.06, '#ffffff', '#111111');
      enseigne(S, 'Bois Barbu', 0.7, 0.22, 0, 1.9, 0.06, '#e8a020', '#111111');
    });
  },
};
