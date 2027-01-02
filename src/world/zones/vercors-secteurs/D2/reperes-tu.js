// Bâtiments de tu (renfort de la zone D2). Emprises : 1129, 1132, 1127, 1130, 1960. Seul tu écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489). Repère local : x le long de la façade, z vers la rue, façade à z = 0.
// Photos : 1127 = 152236 et 152231 (chalet derrière la grange, qui est à l’emplacement de 1967, à Ty) ; 1129, 1130, 1132 = 152214 et 152245 (identification à confirmer) ; 1960 = 152312.

/** Toit à deux pans, faîtage perpendiculaire à la façade, entre x0 et x1 et de z0 (avant) à z1 (arrière). */
function toit(A, x0, x1, z0, z1, egout, faite, deb, m, rive) {
  const xm = (x0 + x1) / 2, demi = (x1 - x0) / 2, bas = egout - deb * (faite - egout) / demi;
  for (const s of [-1, 1]) {
    const bx = xm + s * (demi + deb);
    A.quad([bx, bas + 0.14, z0 + deb], [xm, faite + 0.14, z0 + deb], [xm, faite + 0.14, z1 - deb], [bx, bas + 0.14, z1 - deb], m);
    for (const z of [z0 + deb, z1 - deb]) A.quad([bx, bas - 0.05, z], [xm, faite - 0.05, z], [xm, faite + 0.14, z], [bx, bas + 0.14, z], rive);
    A.box(0.14, 0.12, z0 - z1 + 2 * deb, bx, bas + 0.06, (z0 + z1) / 2, rive); // gouttière
  }
}
const pignons = (A, x0, x1, z0, z1, egout, faite, m) => {
  for (const z of [z0, z1]) A.tri([[x0, egout, z], [x1, egout, z], [(x0 + x1) / 2, faite, z]], m);
};
const bloc = (A, x0, x1, z0, z1, h, m) => A.box(x1 - x0, h + 2, z0 - z1, (x0 + x1) / 2, h / 2 - 1, (z0 + z1) / 2, m);

/** Petit volume de l'entrée du cimetière : mur crépi, taches au pied, couvertine de pierre débordante. */
function edicule(A, x0, x1, prof, h, mat) {
  const crepi = mat(0xa39d90), pied = mat(0x78736a), pierre = mat(0xc3bcac), joint = mat(0x8d877a);
  bloc(A, x0, x1, 0, -prof, h, crepi);
  A.box(x1 - x0 + 0.04, 0.55, 0.04, (x0 + x1) / 2, 0.27, 0.02, pied);
  A.box(x1 - x0 + 0.24, 0.18, prof + 0.24, (x0 + x1) / 2, h + 0.09, -prof / 2, pierre);
  for (let x = x0 + 1; x < x1 - 0.3; x += 1.1) A.box(0.025, 0.2, 0.02, x, h + 0.09, 0.13, joint);
  for (const x of [x0 + 0.05, x1 - 0.05]) A.box(0.04, h - 0.6, 0.02, x, h / 2 + 0.25, 0.012, joint);
}

export default {
  // ——— chalet derrière la grange de l'impasse de Meillarot : bois, balcons, toit gris à large débord, soubassement clair
  1127: {
    arete: 9,
    plan(A, S, W, D, { mat, fenetre, volet, cable }) {
      const bois = mat(0x6a4a34), clair = mat(0xd3ccbd), metal = mat(0x6f757c), rive = mat(0x5a3b28), garde = mat(0x8a5c38);
      const egout = 7.2, faite = 10.6;
      bloc(A, -8.1, 3.6, 0, -3, egout, bois);
      bloc(A, -10.7, 3.5, -3, -18, egout, bois);
      A.box(11.76, 2.5, 3.04, -2.25, 1.25, -1.5, clair); A.box(14.26, 2.5, 15.04, -3.6, 1.25, -10.5, clair);
      pignons(A, -10.7, 3.6, 0, -18, egout, faite, bois);
      toit(A, -10.7, 3.6, 0, -18, egout, faite, 0.9, metal, rive);
      // pignon côté impasse : fenêtres à volets et deux balcons de bois
      for (const x of [-6.4, -4.0, -0.8, 1.8]) for (const y of [1.3, 3.85, 6.05]) {
        fenetre(A, x, y, 0.95, 1.2, 0.04);
        if (y > 2.5) for (const c of [-1, 1]) volet(A, x + c * 0.76, y, 0.44, 1.25, 0.12);
      }
      fenetre(A, -2.3, 8.6, 1.0, 1.0, 0.04);
      for (const y of [2.7, 4.95]) {
        A.box(11.4, 0.14, 1.1, -2.25, y, 0.55, rive);
        for (let x = -7.9; x <= 3.4; x += 0.3) A.box(0.17, 0.9, 0.05, x, y + 0.5, 1.07, garde);
        A.box(11.4, 0.1, 0.14, -2.25, y + 1.0, 1.07, rive);
      }
      // long côté (à droite) : mêmes ouvertures
      for (const y of [1.3, 3.85, 6.05]) for (let z = -2; z > -17; z -= 2.9) {
        A.box(0.08, 1.3, 1.1, 3.55, y, z, mat(0xe9e4da)); A.box(0.1, 1.16, 0.96, 3.58, y, z, mat(0x35424f));
      }
      for (const z of [-0.15, -17.85]) cable(A, [3.7, egout, z], [3.7, 0.1, z], 0.06, 0x8d949b);
    },
  },
  // ——— trois petits volumes à l'entrée du cimetière (murs hauts crépis, couvertine de pierre)
  1129: { arete: 1, plan(A, S, W, D, { mat }) { edicule(A, -2.2, 2.2, 3.1, 2.7, mat); } },
  1130: {
    arete: 2,
    plan(A, S, W, D, { THREE, mat }) {
      edicule(A, -2.2, 3.8, 2.1, 3.1, mat);
      // panneau rond rouge et plaque bleue vus près de la grille (152214), sans texte recopié
      A.add(new THREE.CylinderGeometry(0.27, 0.27, 0.03, 20), mat(0xc22a2a), -1.3, 1.9, 0.04, 0, Math.PI / 2);
      A.add(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 20), mat(0xf1efe8), -1.3, 1.9, 0.055, 0, Math.PI / 2);
      A.box(0.42, 0.28, 0.03, -1.3, 2.4, 0.03, mat(0x2a5aa8));
      A.box(0.09, 0.62, 0.09, -1.9, 3.58, -0.3, mat(0xb9b2a2)); A.box(0.36, 0.09, 0.09, -1.9, 3.7, -0.3, mat(0xb9b2a2)); // croix
    },
  },
  1132: {
    arete: 4,
    plan(A, S, W, D, { mat }) {
      edicule(A, -2.2, 2.1, 3.1, 3.7, mat);
      A.box(1.0, 0.9, 0.03, 2.8, 0.45, -2.0, mat(0x78736a)); bloc(A, 2.1, 3.4, -0.9, -3.1, 3.2, mat(0xa39d90));
    },
  },
  // ——— chalet en bois sombre à balcons, soubassement clair, grands débords de toit
  1960: {
    arete: 5,
    plan(A, S, W, D, { mat, fenetre, volet, pot, cable }) {
      const bois = mat(0x4a3022), clair = mat(0xd8d1c2), tuile = mat(0x3f3c3c), rive = mat(0x6b4630), garde = mat(0x7a4a2a), pierre = mat(0x9b958a);
      const egout = 6.5, faite = 9.8;
      const ailes = [[-6.6, 6.6, 0, -8.6], [-6.6, 1.0, -8.6, -19.6], [-4.6, 9.7, -21.6, -32.2]];
      for (const [x0, x1, z0, z1] of ailes) {
        bloc(A, x0, x1, z0, z1, egout, bois);
        A.box(x1 - x0 + 0.06, 2.4, z0 - z1 + 0.06, (x0 + x1) / 2, 1.2, (z0 + z1) / 2, clair);
        pignons(A, x0, x1, z0, z1, egout, faite, bois);
        toit(A, x0, x1, z0, z1, egout, faite, 0.8, tuile, rive);
      }
      bloc(A, -5.0, 0.6, -19.6, -21.6, egout - 1, bois);
      // façade au pignon : porte, fenêtres à volets, deux balcons à lames de bois
      for (const x of [-4.2, -1.4, 1.4, 4.2]) {
        for (const y of [3.75, 5.55]) {
          fenetre(A, x, y, 1.0, 1.25, 0.04);
          for (const c of [-1, 1]) volet(A, x + c * 0.8, y, 0.46, 1.3, 0.12);
          A.box(0.3, 1.1, 0.02, x + 0.24, y, 0.17, mat(0xe8e2d4));
        }
        if (x !== 1.4) fenetre(A, x, 1.35, 1.1, 1.2, 0.05);
      }
      A.box(1.2, 2.25, 0.12, 1.4, 1.12, 0.06, garde); A.box(0.07, 0.07, 0.07, 1.8, 1.05, 0.16, mat(0xc9a43a)); A.box(1.5, 0.14, 0.5, 1.4, 0.07, 0.28, pierre);
      for (const y of [2.6, 4.45]) {
        A.box(12.8, 0.14, 1.2, 0, y, 0.6, rive);
        for (let x = -6.3; x <= 6.3; x += 0.3) A.box(0.17, 0.92, 0.05, x, y + 0.52, 1.17, garde);
        A.box(12.8, 0.1, 0.14, 0, y + 1.04, 1.17, rive);
        for (const s of [-1, 1]) A.box(0.14, 1.85, 0.14, s * 6.32, y + 0.95, 1.12, rive);
        for (const x of [-4.2, 1.4]) pot(A, x, y + 0.1, 0.4, 0x6b4a36, 0x6d7f45);
      }
      fenetre(A, 0, 7.6, 1.1, 1.1, 0.04);
      for (const x of [-3.5, 3.5]) A.box(0.18, 0.22, 0.85, x, egout + 1.2, 0.4, rive);
      for (const x of [-6.5, 6.5]) cable(A, [x, egout - 0.3, 0.1], [x, 0.1, 0.1], 0.05, 0x8d949b);
      A.box(0.7, 1.5, 0.7, -2.4, 9.3, -4, pierre); A.box(0.9, 0.12, 0.9, -2.4, 10.1, -4, tuile);
    },
  },
};
