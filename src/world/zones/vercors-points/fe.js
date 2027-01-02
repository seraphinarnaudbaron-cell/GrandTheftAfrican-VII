// Points de vue de fe : captures 151112. Seul fe écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Positions estimées à l’œil sur la capture (non mesurées). Le passage piéton relève des routes (Elsa).
const H = '151112';

export default {
  captures: [H],
  construire(P) {
    const v = P.vue(H);
    // Point [écart au centre de la photo en degrés (droite +), distance en m] -> repère du sol.
    const xz = ([a, d]) => { const c = (v.cap + a) * Math.PI / 180; return [v.x + Math.sin(c) * d, v.z - Math.cos(c) * d]; };
    const poser = (x, z, dessin, tourne = 0) => {
      const cap = (Math.atan2(x - v.x, v.z - z) * 180) / Math.PI;
      return P.objet(H, cap, Math.hypot(x - v.x, z - v.z), dessin, tourne);
    };
    // Découpe une ligne en tronçons d’environ 1 m, chacun posé au sol et orienté le long de la ligne.
    const ligne = (points, dessin) => {
      for (let i = 1; i < points.length; i++) {
        const [ax, az] = xz(points[i - 1]), [bx, bz] = xz(points[i]);
        const long = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(long)), pas = long / n;
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
          const cap = Math.atan2(x - v.x, v.z - z); // rotation donnée par objet : -cap
          poser(x, z, (A, S, o) => dessin(A, o, pas, i * 7 + k), -Math.atan2(bz - az, bx - ax) + cap);
        }
      }
    };
    const haie = (h, l) => (A, o, pas, k) => {
      const vert = o.mat(k % 3 ? 0x4c6b2c : 0x567832);
      A.box(pas + 0.08, h + ((k % 4) - 1.5) * 0.05, l, 0, h / 2, 0, vert);
    };

    ligne([[24, 19], [28, 13], [43, 10.2]], haie(2.2, 0.9));              // haute haie à droite
    ligne([[-48, 10.6], [-28, 10.4], [-11, 12.8]], haie(1.0, 0.8));       // haie basse à gauche
    // Muret de pierre à droite, avec ses pierres de couronnement.
    ligne([[34, 9.8], [42, 7.6]], (A, o, pas, k) => {
      A.box(pas + 0.04, 0.85, 0.4, 0, 0.425, 0, o.mat(k % 2 ? 0x9a9384 : 0x8b8476));
      A.box(pas + 0.04, 0.14, 0.5, 0, 0.92, 0, o.mat(0xb4ad9d));
    });
    // Pilier puis portail noir à barreaux.
    poser(...xz([40, 7.5]), (A, S, o) => {
      A.box(0.45, 1.2, 0.45, 0, 0.6, 0, o.mat(0xa29b8b));
      A.box(0.56, 0.12, 0.56, 0, 1.26, 0, o.mat(0xc0b9a8));
    });
    ligne([[42, 7.1], [50, 5.6]], (A, o, pas) => {
      const noir = o.mat(0x1c1d1f);
      for (let x = -pas / 2 + 0.06; x < pas / 2; x += 0.14) A.box(0.025, 1.4, 0.025, x, 0.72, 0, noir);
      for (const y of [0.12, 1.3]) A.box(pas, 0.05, 0.04, 0, y, 0, noir);
    });
    // Piquets de bois et corde le long du gravier, à gauche.
    const piquets = [[-46, 7], [-38, 7.9], [-31, 8.7], [-25, 9.5]];
    for (const p of piquets) poser(...xz(p), (A, S, o) => A.box(0.1, 0.75, 0.1, 0, 0.375, 0, o.mat(0x7b6248)));
    ligne(piquets, (A, o, pas) => A.box(pas, 0.03, 0.03, 0, 0.62, 0, o.mat(0xb59e74)));
    // Gravier clair au bord de la rue, à gauche : petites plaques qui suivent le terrain.
    for (let i = 0; i < 5; i++) for (let a = -48; a <= -30; a += 6) {
      const d = 4.2 + i * 0.8;
      if (a > -36 && d < 5.5) continue;
      poser(...xz([a, d]), (A, S, o) => A.add(new o.THREE.CylinderGeometry(0.8, 0.8, 0.03, 7), o.mat(0xb7af9e), 0, 0.03 + (i % 2) * 0.004, 0, i + a));
    }
    // Afficheur de vitesse avec son panneau solaire.
    poser(...xz([18, 14.5]), (A, S, o) => {
      A.box(0.09, 2.9, 0.09, 0, 1.45, 0, o.mat(0x8b9096));
      A.box(0.6, 0.75, 0.12, 0, 1.75, 0.04, o.mat(0x23262a));
      o.enseigne(S, '2', 0.46, 0.55, 0, 1.75, 0.11, '#15171a', '#48e06a');
      A.add(new o.THREE.BoxGeometry(0.75, 0.05, 0.5), o.mat(0x1f2c45), 0, 3.0, 0, 0, 0.55);
    });
    // Arbuste à feuillage pourpre derrière l’afficheur.
    poser(...xz([21, 17]), (A, S, o) => {
      for (const [x, y, z, r] of [[0, 1.6, 0, 1.1], [0.5, 2.5, 0.1, 0.8], [-0.6, 2.2, -0.2, 0.75], [0, 0.8, 0.2, 0.9]])
        A.add(new o.THREE.IcosahedronGeometry(r, 0), o.mat(0x4a2733), x, y, z);
    });
    // Poteau électrique avec lampadaire et câbles.
    poser(...xz([-9.5, 16]), (A, S, o) => {
      A.add(new o.THREE.CylinderGeometry(0.1, 0.15, 7, 8), o.mat(0x6e5a45), 0, 3.5, 0);
      A.box(0.9, 0.07, 0.07, 0.45, 6.1, 0, o.mat(0x8b9096));
      A.box(0.4, 0.14, 0.22, 0.95, 6.05, 0, o.mat(0xc9ccd0));
      S.updateMatrixWorld();
      for (const [a, d, haut] of [[33, 12, 6.2], [-4, 45, 6.5]]) {
        const [x, z] = xz([a, d]);
        const sol = P.pos(H, v.cap + a, d, haut);
        const fin = S.worldToLocal(new o.THREE.Vector3(x, sol[1], z));
        o.cable(A, [0, 6.9, 0], [fin.x, fin.y, fin.z]);
      }
    });
  },
};
