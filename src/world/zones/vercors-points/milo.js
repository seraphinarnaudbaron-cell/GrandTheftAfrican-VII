// Points de vue de milo : captures 152214, 152245. Seul milo écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Entrée du cimetière : ce qui manquait au relevé D2 (reels.js) : grilles, croix, tombes, encadrement de porte, inscription, parvis.
const G = [182.6, -423.3], D = [186.9, -429.5]; // piliers du portail (reels.json)
const EST = [[186.9, -429.5], [194.9, -439.1], [208.8, -456.2]];
const PARVIS = [[182.9, -414.2], [182.0, -423.2], [186.9, -429.6], [208.8, -456.3], [213.0, -453.0], [198.5, -433.0], [190.5, -415.0]];

const dans = (x, z, p) => p.reduce((in_, a, i) => {
  const b = p[(i + 1) % p.length];
  return (a[1] > z) !== (b[1] > z) && x < a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) ? !in_ : in_;
}, false);

export default {
  captures: ['152214', '152245'],
  construire(P) {
    const v = P.vue('152214');
    const sol = (x, z) => P.pos('152214', Math.atan2(x - v.x, -(z - v.z)) * 180 / Math.PI, Math.hypot(x - v.x, z - v.z))[1];
    // Groupe posé au point de vue, sans rotation : coordonnées locales = monde moins le point de vue.
    P.objet('152214', 0, 0, (A, S, { mat, enseigne }) => {
      const y0 = sol(v.x, v.z);
      const L = (x, z, h) => [x - v.x, sol(x, z) + h - y0, z - v.z];
      const boite = (l, h, p, x, z, haut, m, ry = 0) => A.box(l, h, p, ...L(x, z, haut), m, ry);
      const fer = mat(0x26282a), pierre = mat(0x9d978b), tombe = mat(0x8d8c88), clair = mat(0xb9b5ab);
      const goudron = mat(0x6f6d6a), if_ = mat(0x2f4d2c);

      const u = [D[0] - G[0], D[1] - G[1]], long = Math.hypot(...u);
      u[0] /= long; u[1] /= long;
      const dedans = [u[1], -u[0]]; // vers l'intérieur du cimetière
      const rot = Math.atan2(-u[1], u[0]);
      const grille = (x1, z1, x2, z2) => {
        const l = Math.hypot(x2 - x1, z2 - z1), r = Math.atan2(-(z2 - z1), x2 - x1), n = Math.round(l / 0.18);
        for (let i = 0; i <= n; i += 1) boite(0.035, 2.0, 0.035, x1 + (x2 - x1) * i / n, z1 + (z2 - z1) * i / n, 1.08, fer, r);
        for (const h of [0.2, 1.75]) boite(l, 0.06, 0.05, (x1 + x2) / 2, (z1 + z2) / 2, h, fer, r);
      };
      const point = (t, p = 0) => [G[0] + u[0] * t + dedans[0] * p, G[1] + u[1] * t + dedans[1] * p];
      grille(...point(0.4), ...point(3.3));                        // vantail fermé
      grille(...point(long - 0.4), ...point(long - 0.6, 3.0));     // vantail ouvert vers l'intérieur

      const croix = (x, z, haut, h, m) => {
        boite(0.08, h, 0.08, x, z, haut + h / 2, m, rot);
        boite(h * 0.55, 0.08, 0.08, x, z, haut + h * 0.68, m, rot);
      };
      croix(...D, 3.0, 0.75, pierre);
      for (let i = 0; i + 1 < EST.length; i += 1) croix((EST[i][0] + EST[i + 1][0]) / 2, (EST[i][1] + EST[i + 1][1]) / 2, 2.15, 0.45, pierre);
      croix(...point(-1.2, 2), 0, 3.0, mat(0x6b3b28));

      for (let rang = 0; rang < 4; rang += 1) {
        for (let i = 0; i < 6; i += 1) {
          const [x, z] = point(0.6 + i * 1.35 + (rang % 2) * 0.4, 4.5 + rang * 2.6);
          const h = 0.7 + ((i * 7 + rang * 3) % 5) * 0.12;
          boite(0.75, 0.25, 1.5, x, z, 0.12, (i + rang) % 3 ? tombe : clair, rot);
          if ((i + rang) % 3 === 0) croix(x, z, 0.2, h + 0.4, clair);
          else boite(0.6, h, 0.14, x, z, 0.2 + h / 2, (i + rang) % 2 ? clair : tombe, rot);
        }
      }
      for (const [t, p, h] of [[5.6, 9, 3.6], [-0.5, 12, 3.0]]) {
        const [x, z] = point(t, p);
        A.add(new P.THREE.ConeGeometry(0.55, h, 8), if_, ...L(x, z, h / 2));
      }

      // Petite porte en fer et son encadrement, sur la face côté rue du mur sud (la porte du relevé est derrière le mur).
      const ryP = 1.7, pz = -419, px = 182.45;
      const cote = [Math.cos(ryP), -Math.sin(ryP)], face = [Math.sin(ryP), Math.cos(ryP)];
      boite(1.1, 2.0, 0.06, px, pz, 1.0, mat(0x1c1e20), ryP);
      for (const s of [-0.68, 0.68]) boite(0.24, 2.25, 0.16, px + cote[0] * s, pz + cote[1] * s, 1.1, clair, ryP);
      boite(1.65, 0.28, 0.18, px, pz, 2.36, clair, ryP);
      for (let k = -0.4; k <= 0.41; k += 0.2) boite(0.04, 1.8, 0.04, px + cote[0] * k + face[0] * 0.06, pz + cote[1] * k + face[1] * 0.06, 1.0, mat(0x6d7276), ryP);

      // Inscription sur le bac à déchets verts (bac du relevé : 187,6 ; -417,9, face à la rue).
      const rb = 2.2 - Math.PI / 2;
      const panneau = new P.THREE.Group();
      panneau.position.set(...L(187.6 + Math.sin(rb) * 0.79, -417.9 + Math.cos(rb) * 0.79, 0.91));
      panneau.rotation.y = rb;
      enseigne(panneau, 'DÉCHETS VERTS', 1.65, 0.3, 0, 0, 0, '#1f5a32', '#ffffff');
      S.add(panneau);

      // Parvis goudronné devant le mur, posé sur le relief par petits carreaux.
      const pas = 0.8;
      for (let x = 181.6; x < 213; x += pas) {
        for (let z = -456.4; z < -414; z += pas) {
          if (!dans(x + pas / 2, z + pas / 2, PARVIS)) continue;
          A.quad(L(x, z, 0.04), L(x, z + pas, 0.04), L(x + pas, z + pas, 0.04), L(x + pas, z, 0.04), goudron);
        }
      }
    });
  },
};
