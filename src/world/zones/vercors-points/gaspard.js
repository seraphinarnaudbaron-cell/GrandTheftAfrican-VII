// Points de vue de gaspard : captures 145933, 145925. Seul gaspard écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Distances et caps estimés sur les photos (non mesurés). Les conteneurs de tri appartiennent au repère 204 (su).
const R = Math.PI / 180;

/** Objet orienté au monde (rotation nulle), avec `rel(cap, dist, haut)` pour placer ses pièces depuis la même prise de vue. */
function monde(P, h, cap, dist, dessin) {
  const o = P.pos(h, cap, dist);
  P.objet(h, cap, dist, (A, S, outils) => dessin(A, (c, d, haut = 0) => { const p = P.pos(h, c, d, haut); return [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; }, outils), cap * R);
}
/** Barre entre deux points [x,y,z]. */
function barre(A, THREE, a, b, e, m) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
  A.add(new THREE.BoxGeometry(l, e, e), m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(-dz, dx), 0, Math.asin(dy / l));
}
/** Clôture le long d'une ligne de points [cap, dist] : poteaux tous les ~2 m, `lisses` horizontales, muret facultatif. */
function cloture(A, THREE, rel, pts, { haut, lisses, muret, m, beton }) {
  const q = pts.map(([c, d]) => rel(c, d));
  for (let i = 0; i + 1 < q.length; i++) {
    const a = q[i], b = q[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2));
    for (let j = 0; j < n; j++) {
      const p = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * (j / n)), s = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * ((j + 1) / n));
      const up = (v, y) => [v[0], v[1] + y, v[2]];
      A.box(0.07, haut, 0.07, p[0], p[1] + haut / 2, p[2], m);
      for (const y of lisses) barre(A, THREE, up(p, y), up(s, y), 0.04, m);
      if (muret) barre(A, THREE, up(p, muret / 2), up(s, muret / 2), muret, beton);
    }
  }
}

export default {
  captures: ["145933", "145925"],
  construire(P) {
    // 145925 : muret et grillage à gauche de l'avenue
    monde(P, "145925", 215, 8, (A, rel, { mat }) => {
      const THREE = P.THREE;
      cloture(A, THREE, rel, [[210, 6.5], [222, 11], [232, 17], [237, 23]], { haut: 1.35, lisses: [0.55, 0.9, 1.25], muret: 0.35, m: mat(0x4f5a55), beton: mat(0x9c978c) });
    });
    // poteau bois-béton avec câbles, et coffret gris au pied de la clôture
    monde(P, "145925", 222, 11.5, (A, rel, { mat, cable }) => {
      A.add(new P.THREE.CylinderGeometry(0.13, 0.18, 9, 8), mat(0x6f665a), 0, 4.5, 0);
      A.box(0.9, 0.08, 0.08, 0, 8.6, 0, mat(0x4a4d50));
      for (const y of [8.65, 8.2]) barre(A, P.THREE, [0, y, 0], rel(262, 38, 7), 0.025, mat(0x222222));
      const c = rel(217, 8.4);
      A.box(0.55, 1.05, 0.35, c[0], c[1] + 0.52, c[2], mat(0xb9b5ab));
      A.box(0.62, 0.08, 0.42, c[0], c[1] + 1.08, c[2], mat(0x8d897f));
    });
    // deux panneaux bleus à droite, et le lampadaire du carrefour
    for (const [cap, d, h, l] of [[277, 12, 2.1, 0.6], [286, 11, 1.9, 0.45]]) {
      P.objet("145925", cap, d, (A, S, { mat }) => {
        A.box(0.06, h, 0.06, 0, h / 2, 0, mat(0x8a8f93));
        A.box(l, l, 0.04, 0, h, 0.03, mat(0xf2f2f2));
        A.box(l - 0.07, l - 0.07, 0.02, 0, h, 0.06, mat(0x1f4fa8));
      });
    }
    P.objet("145925", 271, 30, (A, S, { mat }) => {
      A.add(new P.THREE.CylinderGeometry(0.08, 0.13, 10, 8), mat(0x7d8285), 0, 5, 0);
      A.box(0.7, 0.14, 0.28, 0.3, 10, 0, mat(0x55595c));
    });

    // 145933 : borne orange et lampadaire sur le talus, garde-corps derrière les conteneurs
    P.objet("145933", 118, 17, (A, S, { mat }) => {
      A.box(0.09, 2.4, 0.09, 0, 1.2, 0, mat(0x8a5a3c));
      A.box(0.12, 0.45, 0.12, 0, 2.4, 0, mat(0xd8632a));
    });
    P.objet("145933", 113, 19, (A, S, { mat }) => {
      A.add(new P.THREE.CylinderGeometry(0.09, 0.15, 8.5, 8), mat(0x8b8d8a), 0, 4.25, 0);
      A.box(0.6, 0.16, 0.3, 0.3, 8.5, 0, mat(0xc9ccc8));
    });
    monde(P, "145933", 112, 15, (A, rel, { mat }) => {
      cloture(A, P.THREE, rel, [[104, 14], [116, 15], [130, 14]], { haut: 1.0, lisses: [0.6, 0.95], m: mat(0x5a4a3a) });
    });
    // grille d'évacuation au sol et panneau sur poteau à droite de l'abri
    P.objet("145933", 132, 6.7, (A, S, { mat }) => {
      A.box(0.7, 0.04, 0.45, 0, 0.02, 0, mat(0x3b3d3f));
      for (let x = -0.28; x <= 0.29; x += 0.14) A.box(0.05, 0.02, 0.4, x, 0.05, 0, mat(0x17181a));
    });
    P.objet("145933", 203, 8, (A, S, { mat }) => {
      A.box(0.07, 2.3, 0.07, 0, 1.15, 0, mat(0x777b7e));
      A.box(0.55, 1.0, 0.04, 0, 1.75, 0.04, mat(0x9aa0a4));
      A.box(0.47, 0.9, 0.02, 0, 1.75, 0.07, mat(0xd9d6cc));
    });
  },
};
