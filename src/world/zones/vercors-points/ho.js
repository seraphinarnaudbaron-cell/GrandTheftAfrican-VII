// Points de vue de ho : captures 144957. Seul ho écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Terrasse du restaurant, rampe à garde-corps devant l’assurance, bacs, lampadaires et voiture bleue du parking.
// La chaussée du jeu passe environ 2,5 m plus près des façades que sur la photo : la terrasse est resserrée contre le mur.
export default {
  captures: ["144957"],
  construire(P) {
    const { THREE } = P, CAP = 66.8, RUE = 46.5, rad = Math.PI / 180;
    // (d, f) : mètres à droite et devant la prise de vue ; axe : cap suivi par le -z local (sinon face à l’appareil)
    const obj = (d, f, dessin, axe) => {
      const cap = CAP + Math.atan2(d, f) / rad;
      return P.objet('144957', cap, Math.hypot(d, f), dessin, axe === undefined ? 0 : (cap - axe) * rad);
    };
    const cyl = (A, r, h, x, y, z, m) => A.add(new THREE.CylinderGeometry(r, r, h, 8), m, x, y, z);
    const boule = (A, r, x, y, z, m) => A.add(new THREE.IcosahedronGeometry(r, 0), m, x, y, z);

    // tables rondes et chaises en métal à assise bois
    const chaise = (A, mat, x, z, s) => {
      const metal = mat(0x8c9094);
      A.box(0.42, 0.05, 0.42, x, 0.46, z, mat(0x9a6a40));
      for (const i of [-0.18, 0.18]) for (const k of [-0.18, 0.18]) A.box(0.035, 0.46, 0.035, x + i, 0.23, z + k, metal);
      A.box(0.035, 0.45, 0.42, x + s * 0.2, 0.7, z, metal);
    };
    for (const [d, f, n] of [[1.5, 9.4, 2], [3.0, 9.8, 2], [1.0, 11.0, 2], [2.6, 11.6, 3], [0.6, 12.8, 2], [2.1, 13.4, 2]]) {
      obj(d, f, (A, S, { mat }) => {
        const pied = mat(0x55585c);
        cyl(A, 0.34, 0.04, 0, 0.74, 0, mat(0xb9bcc0)); cyl(A, 0.04, 0.72, 0, 0.37, 0, pied); cyl(A, 0.22, 0.03, 0, 0.02, 0, pied);
        chaise(A, mat, -0.55, 0, -1); chaise(A, mat, 0.55, 0, 1);
        if (n > 2) chaise(A, mat, 0.05, -0.6, 1);
      }, RUE);
    }
    // bacs sombres qui séparent la terrasse de la chaussée
    for (const [d, f] of [[0.2, 9.9], [-0.35, 11.4], [-0.9, 12.9]]) obj(d, f, (A, S, { mat }) => {
      A.box(0.45, 0.6, 1.2, 0, 0.3, 0, mat(0x2b2c2e));
      for (const z of [-0.35, 0.05, 0.4]) boule(A, 0.2, 0, 0.7, z, mat(0x4f7a3a));
    }, RUE);

    // rampe d’accès et garde-corps noir à trois lisses
    obj(4.5, 6.65, (A, S, { mat }) => {
      const noir = mat(0x17181a);
      A.box(1.1, 0.14, 4.8, 0.6, 0.07, 0, mat(0x9d9a94));
      for (let z = -2.4; z <= 2.41; z += 0.8) A.box(0.05, 1.05, 0.05, 0, 0.525, z, noir);
      for (const y of [0.4, 0.7, 1.05]) A.box(0.05, 0.05, 4.85, 0, y, 0, noir);
    }, 56.9);

    // parking en face : bacs en bois avec arbustes
    for (const [d, f] of [[-10.7, 12.3], [-10.8, 14.2], [-11.4, 16.6]]) obj(d, f, (A, S, { mat }) => {
      A.box(1.5, 0.65, 0.8, 0, 0.33, 0, mat(0x8a4a30)); A.box(1.56, 0.07, 0.86, 0, 0.66, 0, mat(0x6a3824));
      cyl(A, 0.08, 0.7, 0, 1.0, 0, mat(0x5a4030)); boule(A, 0.6, 0, 1.6, 0, mat(0x3f6a38));
    }, RUE);
    // lampadaires à double crosse
    for (const [d, f] of [[-13.5, 11.8], [-11.2, 21]]) obj(d, f, (A, S, { mat }) => {
      const gris = mat(0x6e747a);
      cyl(A, 0.09, 7, 0, 3.5, 0, gris); A.box(1.5, 0.07, 0.07, 0, 6.95, 0, gris);
      for (const x of [-0.8, 0.8]) A.box(0.5, 0.16, 0.3, x, 6.85, 0, mat(0x3a3f45));
    }, RUE);
    // voiture bleue garée
    obj(-12.2, 10.3, (A, S, { mat }) => {
      const bleu = mat(0x1f86b4);
      A.box(1.75, 0.62, 4.1, 0, 0.66, 0, bleu); A.box(1.66, 0.55, 2.2, 0, 1.24, 0.25, bleu);
      A.box(1.72, 0.34, 1.9, 0, 1.27, 0.25, mat(0x26333d)); A.box(1.5, 0.34, 2.24, 0, 1.27, 0.25, mat(0x26333d));
      for (const x of [-0.82, 0.82]) for (const z of [-1.35, 1.35]) A.add(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 10).rotateZ(Math.PI / 2), mat(0x1c1c1e), x, 0.33, z);
    }, 120);
  },
};
