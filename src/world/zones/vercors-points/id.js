// Points de vue de id : captures 144857, 144842. Seul id écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Positions estimées sur les photos (précision de quelques mètres). Les rangées du fond, sur la chaussée du jeu, sont omises.
const PI = Math.PI;

function voiture(P, h, cap, dist, nez, couleur, tout = false) {
  P.objet(h, cap, dist, (A, S, { mat, VITRE, THREE }) => {
    const caisse = mat(couleur), noir = mat(0x18181a), haut = tout ? 0.75 : 0.55;
    A.box(1.8, 0.6, 4.1, 0, 0.72, 0, caisse);                              // caisse
    A.box(1.68, haut, tout ? 2.7 : 2.1, 0, 1.02 + haut / 2, 0.35, VITRE());    // vitres
    A.box(1.72, 0.1, tout ? 2.75 : 1.8, 0, 1.07 + haut, 0.4, caisse);       // toit
    for (const x of [-0.82, 0.82]) for (const z of [-0.65, 0.4, 1.35]) A.box(0.08, haut, 0.09, x, 1.02 + haut / 2, z, caisse);
    for (const x of [-0.84, 0.84]) for (const z of [-1.35, 1.35]) {
      A.add(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 12), noir, x, 0.36, z, 0, 0, PI / 2);
      A.add(new THREE.CylinderGeometry(0.19, 0.19, 0.28, 8), mat(0xaeb2b8), x, 0.36, z, 0, 0, PI / 2);
    }
    for (const x of [-0.6, 0.6]) {
      A.box(0.38, 0.16, 0.05, x, 0.82, -2.06, mat(0xe8eef2));
      A.box(0.3, 0.16, 0.05, x, 0.82, 2.06, mat(0xa01818));
    }
  }, (cap - nez) * PI / 180);
}

function lampadaire(P, h, cap, dist) {
  P.objet(h, cap, dist, (A, S, { mat, THREE }) => {
    const gris = mat(0x4a4e54);
    A.box(0.18, 8, 0.18, 0, 4, 0, gris);
    A.box(1.7, 0.09, 0.09, 0, 7.9, 0, gris);
    for (const x of [-0.85, 0.85]) A.box(0.5, 0.18, 0.3, x, 7.82, 0, gris);
    A.box(0.75, 1.5, 0.04, 0.48, 6.3, 0, mat(0xdfe3e6));                   // oriflamme unie, sans motif
    A.box(0.75, 0.25, 0.05, 0.48, 5.8, 0, mat(0x6f8fb0));
  });
}

function velo(P, h, cap, dist, couleur) {
  P.objet(h, cap, dist, (A, S, { mat, THREE }) => {
    const noir = mat(0x1b1b1d), cadre = mat(couleur);
    for (const x of [-0.55, 0.55]) A.add(new THREE.TorusGeometry(0.33, 0.035, 6, 14), noir, x, 0.36, 0);
    A.box(0.75, 0.05, 0.05, -0.02, 0.72, 0, cadre);
    A.add(new THREE.BoxGeometry(0.68, 0.05, 0.05), cadre, -0.27, 0.54, 0, 0, 0, -0.6);
    A.add(new THREE.BoxGeometry(0.68, 0.05, 0.05), cadre, 0.3, 0.54, 0, 0, 0, 0.95);
    A.box(0.24, 0.06, 0.1, -0.36, 0.92, 0, noir);
    A.box(0.05, 0.3, 0.05, 0.45, 0.84, 0, cadre);
    A.box(0.06, 0.05, 0.44, 0.45, 1.0, 0, noir);
  }, 0.35);
}

export default {
  captures: ["144857", "144842"],
  construire(P) {
    // Parking face au casino (cap, distance depuis la prise de vue ; nez = cap de l’avant)
    voiture(P, '144842', 261, 9.2, 50, 0xb4b9bd, true);   // tout-terrain argent
    voiture(P, '144842', 282, 8.8, 20, 0xf0f1ee);         // citadine blanche
    voiture(P, '144842', 320, 6.8, 30, 0x1f3fa8);         // citadine bleue
    voiture(P, '144857', 251, 12.8, 50, 0x20305c);
    voiture(P, '144842', 243, 11.5, 50, 0x222428);
    voiture(P, '144842', 297, 12.3, 30, 0x4a4d52);

    lampadaire(P, '144857', 241, 20);
    lampadaire(P, '144857', 265, 22);
    lampadaire(P, '144842', 335, 17);

    velo(P, '144857', 196, 11, 0x26272b);
    velo(P, '144857', 199, 12.2, 0x7a2b24);

    // Sens interdit à l’entrée du parking
    P.objet('144842', 349, 11, (A, S, { mat, THREE }) => {
      A.box(0.08, 2.2, 0.08, 0, 1.1, 0, mat(0x8b9096));
      A.add(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 20), mat(0xc4161c), 0, 2.2, 0.06, 0, PI / 2);
      A.box(0.46, 0.11, 0.03, 0, 2.2, 0.1, mat(0xffffff));
    });

    // Gros massif arbustif au bout du parking
    P.objet('144842', 334, 10.7, (A, S, { mat, THREE }) => {
      const verts = [mat(0x2f5a27), mat(0x3d6b2d)];
      [[-0.9, 0.7, 0, 0.9], [0, 1.15, 0, 1.2], [0.95, 0.75, 0.2, 0.95], [0.3, 0.6, 0.7, 0.8]]
        .forEach(([x, y, z, r], i) => A.add(new THREE.IcosahedronGeometry(r, 1), verts[i % 2], x, y, z));
    });
  },
};
