// Points de vue de iv : captures 152139, 152143. Seul iv écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Impasse de Meillarot : muret en béton et grillage, voitures garées derrière, poteau, bâche, panneau d’arrêt interdit.
// Les deux captures partent du même point ; les positions sont des décalages [est, sud] en mètres depuis ce point.
const H = '152139';
const MUR = [[-0.3, 7.2], [3.9, 4.0], [6.7, -0.9], [9.2, -10.8]]; // haut du muret, recoupé sur les deux photos

export default {
  captures: ['152139', '152143'],
  construire(P) {
    const T = P.THREE;
    /** Objet à [est, sud] du point de vue ; son axe x local suit le vecteur `axe` [est, sud]. */
    const en = ([x, z], axe, dessin) => P.objet(H, Math.atan2(x, -z) * 180 / Math.PI, Math.hypot(x, z), dessin,
      Math.atan2(-axe[1], axe[0]) + Math.atan2(x, -z));

    // Muret, couronnement, grillage et terre-plein, par tronçons d’environ 1,5 m pour suivre le terrain.
    for (let i = 0; i + 1 < MUR.length; i++) {
      const [a, b] = [MUR[i], MUR[i + 1]], v = [b[0] - a[0], b[1] - a[1]], long = Math.hypot(...v);
      const n = Math.ceil(long / 1.5), l = long / n;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        en([a[0] + v[0] * t, a[1] + v[1] * t], v, (A, S, { mat }) => {
          // le mur est parcouru du sud vers le nord : le côté parking est en +z local
          const beton = mat(0x8d877b), vert = mat(0x2f4a38), fil = mat(0x7b847f);
          A.box(l + 0.05, 1.7, 0.28, 0, 0.45, 0, beton);
          A.box(l + 0.05, 0.09, 0.34, 0, 1.33, 0, mat(0xa39d90));
          A.box(l + 0.05, 0.9, 3.2, 0, 0.35, 1.74, mat(0x6f6d68));
          A.box(0.05, 1.15, 0.05, -l / 2, 1.93, 0, vert);
          for (const y of [1.5, 1.9, 2.42]) A.box(l, 0.015, 0.015, 0, y, 0, fil);
          for (let x = -l / 2 + 0.15; x < l / 2; x += 0.3) {
            for (const s of [-1, 1]) A.add(new T.BoxGeometry(0.008, 1.2, 0.008), fil, x, 1.95, 0, 0, 0, s * 0.62);
          }
        });
      }
    }

    // Voitures garées sur le terre-plein (formes simples, sans marque).
    const voiture = (pos, axe, couleur, haut = 1.45, ecole = false) => en(pos, axe, (A, S, { mat, VITRE }) => {
      const p = mat(couleur), noir = mat(0x161616), sol = 0.8;
      A.box(3.9, 0.62, 1.7, 0, sol + 0.61, 0, p);
      A.box(2.25, haut - 0.92, 1.56, -0.3, sol + 0.92 + (haut - 0.92) / 2, 0, VITRE);
      A.box(2.0, 0.08, 1.6, -0.35, sol + haut, 0, p);
      for (const x of [-1.38, -0.35, 0.78]) A.box(0.09, haut - 0.92, 1.6, x, sol + 0.92 + (haut - 0.92) / 2, 0, p);
      for (const x of [-1.25, 1.25]) for (const z of [-0.82, 0.82]) {
        A.add(new T.CylinderGeometry(0.33, 0.33, 0.22, 14), noir, x, sol + 0.33, z, 0, Math.PI / 2);
        A.add(new T.CylinderGeometry(0.19, 0.19, 0.24, 10), mat(0xb8bcc0), x, sol + 0.33, z, 0, Math.PI / 2);
      }
      if (ecole) {
        A.box(0.55, 0.22, 0.25, -0.3, sol + haut + 0.16, 0, mat(0xe8c21a));
        for (const z of [-0.86, 0.86]) A.box(2.6, 0.08, 0.02, 0, sol + 0.72, z, mat(0x2a55b0));
      }
    });
    voiture([8.3, 1.9], [-0.5, 0.86], 0xc4c8cc);          // citadine gris clair
    voiture([10.2, -6.6], [-0.25, 0.97], 0x333a42, 1.65); // monospace gris foncé
    voiture([11.0, -12.4], [-0.25, 0.97], 0xe6e6e6);      // blanche, au fond
    voiture([12.2, -17.0], [-0.25, 0.97], 0xa3241f, 1.6); // rouge, au fond
    voiture([3.0, 8.8], [-0.8, 0.6], 0xeeeeee, 1.5, true); // auto-école blanche

    // Poteau bois derrière le grillage.
    en([8.9, -8.2], [1, 0], (A, S, { mat }) => A.add(new T.CylinderGeometry(0.11, 0.15, 7.5, 8), mat(0x6b5138), 0, 3.75, 0));

    // Bâche publicitaire sombre sur le grillage (texte générique, aucune marque).
    en([8.1, -13.9], [-0.25, 0.97], (A, S, { mat, enseigne }) => {
      A.box(2.2, 0.95, 0.04, 0, 1.9, 0, mat(0x2b2d33));
      // face +z : côté rue pour cet axe
      enseigne(S, 'PNEUS', 1.7, 0.45, 0, 1.9, 0.04, '#e8e8e8', '#2b2d33');
    });

    // Panneau « arrêt interdit » fixé sur la face rue du muret.
    en([2.05, 5.4], [-0.8, 0.61], (A, S, { mat }) => {
      const disque = (r, c, z) => A.add(new T.CylinderGeometry(r, r, 0.02, 20), mat(c), 0, 0.8, z, 0, Math.PI / 2);
      disque(0.33, 0xc4161c, 0.17); disque(0.25, 0x1b4f9c, 0.185);
      for (const s of [-1, 1]) A.add(new T.BoxGeometry(0.06, 0.5, 0.02), mat(0xc4161c), 0, 0.8, 0.2, 0, 0, s * Math.PI / 4);
    });
  },
};
