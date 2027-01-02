// Points de vue de hugo : captures 144933, 145009. Seul hugo écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Positions déduites des photos (hauteur d’œil 2,5 m, champ 60°, cap et inclinaison de claude/vercors-zones/index.json) :
// la jardinière ronde et le bac sud tombent au même endroit à 1 m près depuis les deux captures. Aucune enseigne ni logo recopié.
export default {
  captures: ["144933", "145009"],
  construire(P) {
    const { THREE } = P;
    const obj = (h, cap, d, dessin, tourne = 0) => P.objet(h, cap, d, dessin, tourne);
    const feuillage = (A, mat, x, y, z, r, c) => A.add(new THREE.IcosahedronGeometry(r, 0), mat(c), x, y, z);
    const cyl = (A, r, h, x, y, z, m) => A.add(new THREE.CylinderGeometry(r, r, h, 8), m, x, y, z);

    // jardinière ronde en rondins, arbustes (≈ 3,6 m de diamètre)
    obj('145009', 249, 17.4, (A, S, { mat }) => {
      for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; cyl(A, 0.17, 0.75, Math.cos(a) * 1.7, 0.37, Math.sin(a) * 1.7, mat(i % 2 ? 0x8a6a45 : 0x7a5c3b)); }
      cyl(A, 1.65, 0.5, 0, 0.25, 0, mat(0x4a3a2a));
      feuillage(A, mat, -0.6, 0.85, 0.2, 0.45, 0x4f7a3a); feuillage(A, mat, 0.5, 0.8, -0.4, 0.38, 0x6a8a3c); feuillage(A, mat, 0.3, 0.75, 0.7, 0.3, 0x8a4a5a);
    });
    // deux bacs carrés en bois rouge-brun : l’un avec un petit pin
    const bac = (A, mat, pin) => {
      A.box(1.5, 0.65, 0.8, 0, 0.33, 0, mat(0x8a4a30)); A.box(1.56, 0.07, 0.86, 0, 0.66, 0, mat(0x6a3824));
      if (pin) { cyl(A, 0.08, 0.7, 0, 1.0, 0, mat(0x5a4030)); feuillage(A, mat, 0, 1.55, 0, 0.6, 0x3f6a38); feuillage(A, mat, 0.35, 1.3, 0.1, 0.35, 0x4a7640); }
      else { feuillage(A, mat, -0.3, 0.82, 0, 0.3, 0x55803c); feuillage(A, mat, 0.3, 0.8, 0, 0.27, 0x6a8a3c); }
    };
    obj('145009', 276.5, 8.5, (A, S, { mat }) => bac(A, mat, true), 0.2);
    obj('145009', 257.6, 13.5, (A, S, { mat }) => bac(A, mat, false), 0.2);

    // voitures garées (formes simples, sans collision)
    const voiture = (couleur) => (A, S, { mat }) => {
      A.box(4.1, 0.62, 1.75, 0, 0.66, 0, mat(couleur)); A.box(2.2, 0.55, 1.66, -0.25, 1.24, 0, mat(couleur));
      A.box(1.9, 0.34, 1.72, -0.25, 1.27, 0, mat(0x26333d)); A.box(2.24, 0.34, 1.5, -0.25, 1.27, 0, mat(0x26333d)); // vitres latérales, pare-brise et lunette
      for (const x of [-1.35, 1.35]) for (const z of [-0.82, 0.82]) A.add(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 10), mat(0x1c1c1e), x, 0.33, z, 0, Math.PI / 2, 0);
    };
    obj('145009', 297, 7.7, voiture(0x8a735e));
    obj('145009', 269.7, 12.6, voiture(0xe8e8e6), 0.35);
    for (const [cap, d, c] of [[286, 20, 0xb4332c], [293.6, 16.5, 0xededeb], [300.5, 15.6, 0xe4e4e2], [308, 15.5, 0xdcdcda], [314.5, 15, 0xeeeeec]]) obj('145009', cap, d, voiture(c), Math.PI / 2 - 0.25);

    // grand lampadaire à double crosse, et panneau directionnel sombre
    obj('145009', 252, 23.3, (A, S, { mat }) => {
      const gris = mat(0x6e747a); cyl(A, 0.09, 8.5, 0, 4.25, 0, gris); A.box(1.5, 0.07, 0.07, 0, 8.45, 0, gris);
      for (const x of [-0.8, 0.8]) A.box(0.5, 0.16, 0.3, x, 8.35, 0, mat(0x3a3f45));
    });
    obj('145009', 244.7, 29, (A, S, { mat }) => {
      cyl(A, 0.05, 3, 0, 1.5, 0, mat(0x55585c)); for (let i = 0; i < 3; i++) A.box(0.85, 0.27, 0.05, 0, 2.9 - i * 0.33, 0, mat(0x24344a));
    });
    // grands feuillus au bout du parking (≈ 11 m)
    for (const [cap, d, r] of [[307, 31, 3.3], [298, 34, 2.9]]) obj('145009', cap, d, (A, S, { mat }) => {
      cyl(A, 0.28, 4, 0, 2, 0, mat(0x5e4632));
      feuillage(A, mat, 0, 6.6, 0, r, 0x46703a); feuillage(A, mat, -1.7, 5.2, 0.4, r * 0.65, 0x517c40); feuillage(A, mat, 1.6, 5.4, -0.3, r * 0.7, 0x3f6834); feuillage(A, mat, 0.2, 8.8, 0, r * 0.6, 0x4c763c);
    });

    // devant la boutique de gauche (144933) : deux pots d’arbustes et un chevalet
    for (const [cap, d] of [[189, 9.2], [192, 10]]) obj('144933', cap, d, (A, S, { mat }) => { cyl(A, 0.2, 0.4, 0, 0.2, 0, mat(0x9a5a3a)); feuillage(A, mat, 0, 0.68, 0, 0.32, 0x4f7a3a); });
    obj('144933', 184, 8.5, (A, S, { mat }) => { A.box(0.55, 0.85, 0.05, 0, 0.5, 0, mat(0x2c2a28)); A.box(0.63, 0.93, 0.03, 0, 0.5, -0.03, mat(0x7a5c3b)); });
  },
};
