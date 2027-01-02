// Bâtiments de chloe (renfort de la zone E4). Emprises : 1738, 1196, 1729, 1732. Seul chloe écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489).
// 1196 et 1729 : AUCUNE façade ajoutée. Sur leurs photos (151450, 151455, 151341, 151345) ils sont cachés par les arbres ou le mur : on n'invente rien.

/** 1738 (photos 151407, 151402) : section du FOND de la longue toiture (à droite sur 151407) : mur bas en enduit, toit de métal à joints debout
 *  et fenêtres de toit, bandeau brun sous l'égout. La lucarne, le pignon à redans et le portail de la photo appartiennent à l'emprise 1737 (Jo).
 *  Attribution faite en projetant les sommets des emprises sur la photo : précision approximative. */
function p1738(A, S, W, D, O) {
  const { THREE, mat, fenetre, VITRE } = O;
  const x0 = -3.5, x1 = 3.5, L = x1 - x0;
  const enduit = mat(0xb9b5a8), sale = mat(0x8f8c80), metal = mat(0x6f767c, { metalness: 0.45, roughness: 0.55 }),
    joint = mat(0x525a60), sombre = mat(0x33363a), brun = mat(0x5b3128);
  const egout = 3.0, faite = 6.9, zf = -5.1, zb = -10.2, za = 0.5;
  // Murs suivant l'emprise, dont le bout arrondi à droite
  const contour = [[-3.5, 0], [3.5, 0], [4.9, -0.1], [5.9, -0.2], [6.8, -0.6], [7.3, -1.4], [7.6, -5.3], [7.8, -10.0], [-3.1, -10.3]];
  const forme = new THREE.Shape(contour.map(([x, z]) => new THREE.Vector2(x, -z)));
  A.add(new THREE.ExtrudeGeometry(forme, { depth: egout + 2, bevelEnabled: false }), enduit, 0, -2, 0, 0, -Math.PI / 2);
  A.box(L, 0.45, 0.04, 0, 0.22, 0.03, sale);
  const py = (z) => egout + (faite - egout) * (za - z) / (za - zf);
  A.quad([x0, egout, za], [x1 + 0.2, egout, za], [7.3, faite, zf], [x0, faite, zf], metal);
  A.quad([x1 + 0.2, egout, za], [7.7, egout, -1.6], [7.3, faite, zf], [x1 + 0.2, egout, za], metal);
  A.quad([x0, faite, zf], [7.3, faite, zf], [8.0, egout, zb - 0.3], [x0, egout, zb - 0.3], metal);
  A.tri([[x0, egout, 0], [x0, faite - 0.1, zf], [x0, egout, zb]], enduit);
  A.tri([[7.3, faite - 0.1, zf], [7.6, egout, -1.4], [7.8, egout, -10.0]], enduit);
  const rx = Math.atan2(faite - egout, za - zf), lg = Math.hypot(faite - egout, za - zf);
  for (let x = x0 + 0.3; x <= x1 + 0.1; x += 0.5) A.add(new THREE.BoxGeometry(0.045, 0.07, lg), joint, x, (egout + faite) / 2 + 0.04, (za + zf) / 2, 0, rx);
  for (const z of [-0.2, -1.9, -3.6]) for (let x = x0 + 0.5; x < x1; x += 1.0) A.add(new THREE.BoxGeometry(0.34, 0.1, 0.09), sombre, x, py(z) + 0.09, z, 0, rx);
  A.box(L + 0.2, 0.22, 0.12, 0.1, egout - 0.14, za - 0.06, brun);
  A.box(10.8, 0.12, 0.3, 1.9, faite + 0.04, zf, joint);
  for (const x of [-1.2, 0.3, 1.8]) {   // fenêtres de toit
    A.add(new THREE.BoxGeometry(0.75, 0.06, 1.0), sombre, x, py(-1.1) + 0.11, -1.1, 0, rx);
    A.add(new THREE.BoxGeometry(0.6, 0.05, 0.85), VITRE(), x, py(-1.1) + 0.15, -1.1, 0, rx);
  }
  A.box(0.66, 0.6, 0.05, -2.2, 0.65, 0.05, VITRE());   // soupirail à pavés de verre et linteau
  for (const d of [-0.11, 0.11]) A.box(0.025, 0.6, 0.02, -2.2 + d, 0.65, 0.085, enduit);
  A.box(0.92, 0.14, 0.09, -2.2, 1.06, 0.05, sombre);
  for (const x of [0.9, 2.4]) fenetre(A, x, 1.9, 0.6, 0.75, 0.0);
}

/** 1732 (photo 151412) : haute maison blanche, trois niveaux de fenêtres à volets bruns, haut du pignon en bois, toit débordant, cheminée de brique.
 *  Le pignon photographié est le côté droit (+x) de l'arête 0 ; il court sur la profondeur (z de 0 à -12,9). */
function p1732(A, S, W, D, O) {
  const { THREE, mat, VITRE } = O;
  const x0 = -9.9, x1 = 2.4, L = x1 - x0, cx = (x0 + x1) / 2, zb = -12.9;
  const blanc = mat(0xe4e1d8, { side: THREE.DoubleSide }), boisM = mat(0x6e432a, { side: THREE.DoubleSide }), sombre = mat(0x3b2a20),
    toit = mat(0x5d6266, { metalness: 0.35, roughness: 0.6, side: THREE.DoubleSide }), appui = mat(0xbdb5a6), volets = mat(0x5a3522), lame = mat(0x39210f);
  const haut = 11.5, zs = -2.5, faite = 15.7;
  A.box(L, haut + 2, 12.9, cx, haut / 2 - 1, zb / 2, blanc);
  for (const x of [x0, x1]) {   // haut des pignons, en bois
    A.quad([x, haut, 0], [x, 13.3, 0], [x, faite, zs], [x, haut, zs], boisM);
    A.quad([x, haut, zs], [x, faite, zs], [x, 12.0, zb], [x, haut, zb], boisM);
  }
  A.box(L, 1.8, 0.12, cx, haut + 0.9, -0.06, boisM); A.box(L, 0.5, 0.12, cx, haut + 0.25, zb + 0.06, boisM);
  for (let z = -0.45; z > zb; z -= 0.45) {   // lames verticales du bardage
    const h = (z > zs ? 13.3 + (faite - 13.3) * (-z) / -zs : faite - (faite - 12.0) * (zs - z) / (zs - zb)) - haut;
    A.box(0.015, h, 0.03, x1 + 0.01, haut + h / 2, z, sombre);
  }
  A.box(0.09, 0.12, 12.9, x1 + 0.03, haut, zb / 2, sombre);
  // Toit dissymétrique : court côté rue, long vers l'arrière
  const xa = x0 - 0.7, xb = x1 + 0.8;
  const av = [13.2, 0.7], fa = [faite + 0.2, zs], ar = [11.9, zb - 0.8];
  for (const [p, q] of [[av, fa], [fa, ar]]) {
    A.quad([xa, p[0], p[1]], [xb, p[0], p[1]], [xb, q[0], q[1]], [xa, q[0], q[1]], toit);
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    A.add(new THREE.BoxGeometry(0.1, 0.24, len), sombre, xb, (p[0] + q[0]) / 2 - 0.1, (p[1] + q[1]) / 2, 0, Math.atan((q[0] - p[0]) / (p[1] - q[1])));   // rive
  }
  // Cheminée de brique près du faîte
  A.box(0.9, 2.2, 0.7, x1 - 0.4, faite + 0.4, -1.6, mat(0x8d4f3a));
  A.box(1.05, 0.14, 0.85, x1 - 0.4, faite + 1.57, -1.6, sombre);
  // Pignon droit : 3 colonnes × 3 niveaux, volets clos à lames, appuis et encadrements
  for (const y of [3.3, 6.7, 10.0]) for (const z of [-3.1, -6.4, -9.9]) {
    A.box(0.06, 2.0, 1.45, x1 + 0.03, y, z, appui);
    A.box(0.07, 1.85, 1.3, x1 + 0.06, y, z, volets);
    A.box(0.02, 1.85, 0.03, x1 + 0.105, y, z, lame);
    for (let j = -3; j <= 3; j += 1) A.box(0.015, 0.035, 1.18, x1 + 0.1, y + j * 0.24, z, lame);
    A.box(0.22, 0.1, 1.6, x1 + 0.1, y - 1.05, z, appui);
  }
  // Fenêtres vitrées de la face arrière (vues de biais sur la photo)
  for (const y of [3.3, 6.7, 10.0]) {
    A.box(1.1, 1.6, 0.06, x1 - 2.0, y, zb - 0.02, appui);
    A.box(0.95, 1.45, 0.06, x1 - 2.0, y, zb - 0.05, VITRE());
    A.box(0.05, 1.45, 0.02, x1 - 2.0, y, zb - 0.09, appui);
  }
  // Balcon métallique sur la face côté rue, à l'angle gauche de la photo
  const fer = mat(0x2b2b2e);
  A.box(3.0, 0.14, 1.0, x1 - 1.6, 7.6, 0.5, appui);
  A.box(3.0, 0.07, 0.07, x1 - 1.6, 8.6, 1.0, fer);
  for (let i = 0; i <= 18; i += 1) A.box(0.035, 0.95, 0.035, x1 - 3.1 + i / 6, 8.12, 1.0, fer);
  // Avancée de l'emprise côté rue : jamais vue de face sur les photos, volume bas et nu
  A.box(7.7, 5, 4.6, -6.05, 0.5, 2.3, blanc);
  A.box(8.0, 0.14, 5.0, -6.05, 3.07, 2.3, toit);
}

export default {
  1738: { arete: 8, plan: p1738 },
  1732: { arete: 0, plan: p1732 },
};
