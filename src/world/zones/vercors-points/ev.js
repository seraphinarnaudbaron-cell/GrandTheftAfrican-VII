// Points de vue de ev : captures 151034, 151001. Seul ev écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Rue de Tintaine : caps et distances estimés à l’œil sur les photos.
export default {
  captures: ["151034", "151001"],
  construire(P) {
    const h = "151001";
    // Groupe posé à la prise de vue, sans rotation : x = est, z = sud, y relatif au sol de l’appareil.
    P.objet(h, 0, 0, (A, S, { mat, cable, THREE }) => {
      const o = P.pos(h, 0, 0);
      const pt = (cap, d, haut = 0) => { const p = P.pos(h, cap, d, haut); return [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; };
      const barre = (a, b, r, c) => cable(A, a, b, r, c);

      // glissière métallique au bord gauche de la route
      const rail = [[5, 3.6], [19, 5.3], [25, 8], [30, 12], [33, 16], [33, 20]];
      for (let i = 0; i < rail.length - 1; i++) {
        const [c0, d0] = rail[i], [c1, d1] = rail[i + 1];
        for (const y of [0.55, 0.68]) barre(pt(c0, d0, y), pt(c1, d1, y), 0.09, 0xc4c9cd);
        const [x, y, z] = pt(c0, d0);
        A.box(0.08, 0.75, 0.08, x, y + 0.37, z, mat(0x777c80));
      }

      // lampadaire à crosse, penché vers la route
      const pied = pt(33, 18), coude = pt(33, 18, 8.4), col = pt(39, 18, 9.3), tete = pt(47, 18, 9.3);
      barre(pied, coude, 0.09, 0x8a9094); barre(coude, col, 0.07, 0x8a9094); barre(col, tete, 0.06, 0x8a9094);
      A.box(0.55, 0.18, 0.28, tete[0], tete[1], tete[2], mat(0x55595d));

      // poteau et câbles côté droit
      const poteau = pt(92, 11);
      barre(poteau, pt(92, 11, 7.5), 0.11, 0x6b5a45);
      for (const dh of [7.4, 6.9]) barre(pt(92, 11, dh), pt(40, 45, dh), 0.015, 0x222222);

      // aire gravillonnée et deux voitures garées
      const voiture = (cap, d, teinte, lacet) => {
        const g = new THREE.Group();
        const [x, y, z] = pt(cap, d);
        const boite = (l, ht, p, px, py, pz, c) => {
          const geo = new THREE.BoxGeometry(l, ht, p);
          geo.applyMatrix4(new THREE.Matrix4().makeRotationY(lacet).setPosition(x, y, z).multiply(new THREE.Matrix4().makeTranslation(px, py, pz)));
          A.add(geo, mat(c), 0, 0, 0);
        };
        boite(1.7, 0.6, 3.9, 0, 0.65, 0, teinte);
        boite(1.6, 0.55, 2.1, 0, 1.22, 0.25, teinte);
        boite(1.62, 0.36, 1.8, 0, 1.24, 0.25, 0x2b3238);
        for (const sx of [-0.8, 0.8]) for (const sz of [-1.3, 1.3]) boite(0.22, 0.62, 0.62, sx, 0.31, sz, 0x1c1c1c);
      };
      voiture(69, 17, 0x8f9a3a, -0.9);
      voiture(81, 14.5, 0x6e7074, -1.1);
      for (let cap = 66; cap <= 88; cap += 5.5) for (const d of [11, 13.5, 16]) {
        const [x, y, z] = pt(cap, d, 0.02);
        A.box(3.6, 0.03, 3.6, x, y, z, mat(0x9a958a));
      }

      // deux poneys en contrebas de la glissière (vus sur les deux photos)
      const poney = (cap, d, teinte) => {
        const [x, y, z] = pt(cap, d);
        A.box(1.3, 0.6, 0.5, x, y + 0.95, z, mat(teinte));
        A.box(0.35, 0.3, 0.3, x + 0.75, y + 0.75, z, mat(teinte));
        for (const sx of [-0.5, 0.5]) for (const sz of [-0.17, 0.17]) A.box(0.13, 0.66, 0.13, x + sx, y + 0.33, z + sz, mat(teinte));
      };
      poney(17, 12, 0xd9d3c4);
      poney(355, 7.5, 0x8a5a32);
    });
  },
};
