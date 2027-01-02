// Bâtiments de rose (renfort de la zone D6). Emprises : 1250, 1249, 1248, 1678, 671, 1681. Seul rose écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489). Photos : images/travail_indien/ 150524, 150529, 150535 (all. de la Balza / rue de Tintaine).
// Pavillons récents : enduit clair, toit sombre, bardage bois. x+ = droite vu de la rue, z+ = vers la rue, z = 0 = arête de façade.

const ENDUIT = 0xebe6da, BOIS = 0xb4703e, RIVE = 0x7d4a2a, TOIT = 0x53555d, CADRE = 0x33343a, ZINC = 0x55575c;

/** Fenêtre à cadre anthracite : coffre de volet roulant, vitre à reflet, traverse, rideau, appui. */
function baie(A, T, x, y, w, h, z = 0, rideau = true) {
  const { mat, VITRE, eclat } = T, cadre = mat(CADRE);
  A.box(w + 0.14, h + 0.14, 0.08, x, y, z + 0.02, cadre);
  A.box(w + 0.14, 0.18, 0.14, x, y + h / 2 + 0.14, z + 0.06, cadre);
  A.box(w, h, 0.04, x, y, z + 0.06, VITRE());
  if (rideau) A.box(w * 0.28, h * 0.94, 0.01, x - w * 0.33, y, z + 0.083, mat(0xd9d4c8));
  eclat(A, x, y, w, h, z + 0.092);
  A.box(0.05, h, 0.04, x, y, z + 0.1, cadre);
  A.box(w + 0.26, 0.07, 0.2, x, y - h / 2 - 0.1, z + 0.09, mat(0xb8b2a6));
}

/** Porte d'entrée : encadrement, panneaux, hublot, poignée, seuil. */
function porte(A, T, x, z = 0, couleur = 0x2f3136) {
  const { mat, VITRE } = T;
  A.box(1.12, 2.3, 0.08, x, 1.15, z + 0.02, mat(CADRE));
  A.box(0.96, 2.18, 0.06, x, 1.09, z + 0.07, mat(couleur));
  for (const y of [0.45, 1.05]) A.box(0.7, 0.04, 0.012, x, y, z + 0.106, mat(0x55575c));
  A.box(0.16, 0.7, 0.012, x - 0.22, 1.6, z + 0.107, VITRE());
  A.box(0.04, 0.3, 0.05, x + 0.34, 1.05, z + 0.13, mat(0xc7c9cc, { metalness: 0.7, roughness: 0.3 }));
  A.box(1.4, 0.12, 0.45, x, 0.04, z + 0.22, mat(0x9a958c));
}

/** Toit à pignon tourné vers la rue (faîte perpendiculaire à la façade), avec joints et rives en bois. */
function toitPignon(A, T, x, w, egout, faite, z0, prof, mur, rive = RIVE, toit = TOIT) {
  const { mat, cable } = T, deb = 0.45, by = egout - deb * (faite - egout) / (w / 2);
  A.tri([[x - w / 2, egout, z0], [x + w / 2, egout, z0], [x, faite, z0]], mur);
  A.tri([[x + w / 2, egout, z0 - prof], [x - w / 2, egout, z0 - prof], [x, faite, z0 - prof]], mur);
  for (const s of [-1, 1]) {
    const bx = x + s * (w / 2 + deb), av = z0 + 0.55, ar = z0 - prof - 0.3;
    A.quad([bx, by + 0.14, av], [x, faite + 0.16, av], [x, faite + 0.16, ar], [bx, by + 0.14, ar], mat(toit));
    A.quad([bx, by + 0.02, av], [x, faite + 0.04, av], [x, faite + 0.04, z0], [bx, by + 0.02, z0], mat(rive));
    cable(A, [bx, by + 0.08, av], [x, faite + 0.1, av], 0.085, rive);
    cable(A, [bx, by + 0.06, av], [bx, by + 0.06, ar], 0.065, ZINC);
    for (let zz = av - 0.9; zz > ar; zz -= 0.9) cable(A, [bx, by + 0.17, zz], [x, faite + 0.19, zz], 0.018, 0x55565c);
  }
  cable(A, [x, faite + 0.2, z0 + 0.55], [x, faite + 0.2, z0 - prof - 0.3], 0.07, 0x2c2c30);
}

/** Toit à faîte parallèle à la rue, pignons sur les côtés. */
function toitLong(A, T, x, w, egout, faite, z0, prof, mur, rive = RIVE, toit = TOIT) {
  const { mat, cable } = T, deb = 0.45, pente = (faite - egout) / (prof / 2), by = egout - deb * pente, zm = z0 - prof / 2;
  for (const s of [-1, 1]) A.tri([[x + s * w / 2, egout, z0], [x + s * w / 2, egout, z0 - prof], [x + s * w / 2, faite, zm]], mur);
  const g = x - w / 2 - 0.3, d = x + w / 2 + 0.3;
  for (const s of [1, -1]) {
    const bz = zm + s * (prof / 2 + deb);
    A.quad([g, by + 0.14, bz], [d, by + 0.14, bz], [d, faite + 0.16, zm], [g, faite + 0.16, zm], mat(toit));
    cable(A, [g, by + 0.08, bz], [d, by + 0.08, bz], 0.08, ZINC);
    for (const xx of [g, d]) cable(A, [xx, by + 0.08, bz], [xx, faite + 0.1, zm], 0.085, rive);
    for (let xx = g + 0.9; xx < d; xx += 0.9) cable(A, [xx, by + 0.17, bz], [xx, faite + 0.19, zm], 0.018, 0x55565c);
  }
  cable(A, [g, faite + 0.2, zm], [d, faite + 0.2, zm], 0.07, 0x2c2c30);
}

/** Avancée bardée de bois à petit pignon, qui traverse l'égout (lucarne pendante des photos). */
function travee(A, T, x, w, egout, haut, faite, mur = BOIS) {
  const { mat } = T, bois = mat(mur);
  A.box(w, haut, 0.3, x, haut / 2, 0.02, bois);
  for (let xx = x - w / 2 + 0.18; xx < x + w / 2 - 0.05; xx += 0.18) A.box(0.012, haut, 0.012, xx, haut / 2, 0.177, mat(RIVE));
  toitPignon(A, T, x, w, haut, faite, 0.18, 2.4, bois);
}

const descente = (A, T, x, h, z = 0.1) => T.cable(A, [x, h, z], [x, 0.1, z], 0.05, ZINC);

export default {
  // Maison blanche à pignon, garage accolé à petit toit, bardage bois sur le flanc droit (150529, 150524).
  1248: { arete: 3, plan(A, S, W, D, T) {
    const mur = T.mat(ENDUIT), egout = 4.2, faite = 6.5;
    T.corps(A, 0, W, egout, 11, mur); toitPignon(A, T, 0, W, egout, faite, 0, 11, mur);
    baie(A, T, -1.9, 3.7, 0.7, 1.05); baie(A, T, 3.3, 1.5, 0.8, 1.2);
    // garage en avancée, avec son propre pignon et sa porte sectionnelle
    const gx = -1.0;
    A.box(5.4, 4.4, 1.6, gx, 0.2, 0.8, mur); toitPignon(A, T, gx, 5.4, 2.4, 3.8, 1.6, 1.6, mur);
    A.box(2.7, 2.1, 0.08, gx, 1.05, 1.63, T.mat(0x3a2f2c));
    for (let y = 0.42; y < 2.0; y += 0.42) A.box(2.7, 0.02, 0.012, gx, y, 1.677, T.mat(0x1f1a18));
    T.lanterne(A, gx + 1.8, 1.7, 1.6);
    A.box(0.3, 4.1, D * 0.6, W / 2 + 0.02, 2.05, -D * 0.35, T.mat(BOIS));
    descente(A, T, -W / 2 + 0.12, egout); descente(A, T, W / 2 - 0.12, egout);
  } },
  // Grande maison blanche à toit sombre : travée bois centrale, pignon blanc à droite, bardage étroit à gauche (150529).
  1249: { arete: 3, plan(A, S, W, D, T) {
    const mur = T.mat(ENDUIT), egout = 5.0, faite = 7.6, P = 8.2;
    T.corps(A, 0, W, egout, P, mur); toitLong(A, T, 0, W, egout, faite, 0, P, mur);
    travee(A, T, -5.6, 2.1, egout, 5.0, 6.7);
    travee(A, T, -1.0, 3.3, egout, 5.5, 7.2);
    baie(A, T, -1.0, 4.35, 1.0, 1.35, 0.18); baie(A, T, -1.0, 1.25, 1.9, 2.1, 0.18, false);
    A.box(3.0, 5.4, 0.1, 4.4, 2.7, 0.02, mur); toitPignon(A, T, 4.4, 3.0, 5.4, 6.9, 0.08, 2.2, mur);
    baie(A, T, 4.4, 4.2, 0.95, 1.3, 0.08); baie(A, T, 4.4, 1.35, 0.95, 1.2, 0.08);
    baie(A, T, 2.0, 3.95, 0.95, 0.55, 0, false);
    baie(A, T, -5.6, 3.9, 0.55, 1.25, 0.18); baie(A, T, -3.9, 1.3, 0.8, 1.5);
    descente(A, T, 2.75, egout); descente(A, T, W / 2 - 0.12, egout);
  } },
  // Maison à panneaux solaires : pignon à gauche, travée bois, auvent sur la porte, appentis brun contre le flanc gauche (150529, 150535).
  1250: { arete: 3, plan(A, S, W, D, T) {
    const mur = T.mat(ENDUIT), egout = 4.9, faite = 7.4, P = 8.6, gauche = -2.4;
    const larg = W / 2 - gauche, cx = (W / 2 + gauche) / 2;
    T.corps(A, cx, larg, egout, P, mur); toitLong(A, T, cx, larg, egout, faite, 0, P, mur);
    A.box(4.2, egout, 0.2, gauche + 2.1, egout / 2, 0.02, mur); toitPignon(A, T, gauche + 2.1, 4.2, egout, 7.1, 0.12, 3.6, mur);
    baie(A, T, gauche + 1.4, 3.6, 0.8, 1.25, 0.12);
    travee(A, T, 1.6, 2.1, egout, 5.1, 6.6); baie(A, T, 1.6, 4.0, 0.85, 1.3, 0.18);
    // bardage à droite et auvent sombre au-dessus de la porte
    A.box(1.5, 2.3, 0.08, 4.4, 3.6, 0.03, T.mat(BOIS));
    for (let x = 3.83; x < 5.1; x += 0.19) A.box(0.012, 2.3, 0.012, x, 3.6, 0.076, T.mat(RIVE));
    A.box(3.3, 0.14, 0.8, 4.0, 2.55, 0.4, T.mat(CADRE)); porte(A, T, 4.1);
    // panneaux solaires posés sur le pan côté rue, à droite
    const zm = -P / 2, pente = (faite - egout) / (P / 2);
    const pt = (x, z) => [x, faite + 0.26 - (z - zm) * pente, z];
    for (let i = 0; i < 4; i += 1) {
      const x0 = 2.9 + i * 0.68;
      A.quad(pt(x0, -0.7), pt(x0 + 0.62, -0.7), pt(x0 + 0.62, -3.3), pt(x0, -3.3), T.mat(0xc6d4e6, { roughness: 0.25, emissive: 0x2a3442 }));
      T.cable(A, pt(x0, -2.0), pt(x0 + 0.62, -2.0), 0.02, 0xdfe3e8);
    }
    // appentis bardé brun, toit à un pan
    const ax = (-W / 2 + gauche) / 2, aw = gauche + W / 2;
    A.box(aw, 4.2, 2.6, ax, 0.4, -0.7, T.mat(0x7a3f28));
    for (let x = -W / 2 + 0.2; x < gauche; x += 0.2) A.box(0.012, 2.5, 0.012, x, 1.25, 0.607, T.mat(0x4f2717));
    A.quad([-W / 2 - 0.2, 2.5, 1.0], [gauche, 2.5, 1.0], [gauche, 3.1, -2.1], [-W / 2 - 0.2, 3.1, -2.1], T.mat(TOIT));
    descente(A, T, W / 2 - 0.12, egout); descente(A, T, gauche + 0.12, egout, 0.2);
  } },
  // Pavillon à pignon : grand panneau bois central à deux fenêtres (150529, fond).
  1681: { arete: 3, plan(A, S, W, D, T) {
    const mur = T.mat(ENDUIT), egout = 4.6, faite = 7.6, P = 11;
    T.corps(A, 0, W, egout, P, mur); toitPignon(A, T, 0, W, egout, faite, 0, P, mur);
    const bois = T.mat(BOIS);
    A.box(4.6, 5.6, 0.1, -0.3, 2.8, 0.04, bois);
    A.tri([[-2.6, 5.6, 0.095], [2.0, 5.6, 0.095], [-0.3, 6.95, 0.095]], bois);
    for (let x = -2.4; x < 2.0; x += 0.2) A.box(0.012, 5.6, 0.012, x, 2.8, 0.097, T.mat(RIVE));
    for (const x of [-1.5, 0.9]) baie(A, T, x, 3.9, 0.75, 1.45, 0.09);
    baie(A, T, -1.5, 1.2, 0.9, 1.2, 0.09); porte(A, T, 0.9, 0.09);
    descente(A, T, -W / 2 + 0.12, egout); descente(A, T, W / 2 - 0.12, egout);
  } },
  // Garage en avancée (porte anthracite), maison à pignon 6,2 m en retrait, entrée à droite du garage (150529, 150535).
  1678: { arete: 4, plan(A, S, W, D, T) {
    const mur = T.mat(ENDUIT);
    T.corps(A, 0, W, 2.8, 6.2, mur); toitPignon(A, T, 0, W, 2.8, 4.4, 0, 6.2, mur, 0x2c2d31);
    A.box(3.0, 2.15, 0.08, -0.2, 1.08, 0.04, T.mat(0x34363b));
    for (let y = 0.43; y < 2.1; y += 0.43) A.box(3.0, 0.022, 0.012, -0.2, y, 0.087, T.mat(0x1f2023));
    A.box(3.16, 0.1, 0.12, -0.2, 2.2, 0.06, T.mat(CADRE));
    A.add(new T.THREE.SphereGeometry(0.09, 8, 6), T.mat(0xf4efd8, { emissive: 0x403a20 }), -0.2, 2.6, 0.08);
    const hx = 1.35, hw = 7.9, z0 = -6.2;
    T.corps(A, hx, hw, 4.6, 10.8, mur, z0); toitPignon(A, T, hx, hw, 4.6, 7.2, z0, 10.8, mur, 0x2c2d31);
    baie(A, T, -0.9, 4.8, 0.85, 1.1, z0);
    A.box(1.0, 1.05, 0.09, 3.1, 4.75, z0 + 0.05, T.mat(0xb27a45));
    porte(A, T, 4.1, z0);
    A.box(0.55, 0.6, 0.3, 3.0, 0.3, z0 + 0.2, T.mat(0xd5d7d9));
    descente(A, T, -W / 2 + 0.1, 2.8); descente(A, T, hx + hw / 2 - 0.12, 4.6, z0 + 0.1);
  } },
  // 671 : FAÇADE NON VISIBLE (arbres et haie sur 150442 et 150448, seules captures qui la regardent). Seul un bord de toit sombre à rive brun-rouge se voit :
  // volume d'après l'emprise et la hauteur, toit et gouttières, AUCUNE ouverture inventée. À compléter quand une photo la montrera.
  671: { arete: 4, plan(A, S, W, D, T) {
    const mur = T.mat(ENDUIT), egout = 4.0, faite = 6.6, P = 6.4;
    T.corps(A, 0, W, egout, P, mur); toitLong(A, T, 0, W, egout, faite, 0, P, mur, RIVE, 0x2f3035);
    T.corps(A, 2.35, 10.7, egout, 9.6, mur, -P); toitPignon(A, T, 2.35, 10.7, egout, 6.4, -P, 9.6, mur, RIVE, 0x2f3035);
    descente(A, T, -W / 2 + 0.12, egout); descente(A, T, W / 2 - 0.12, egout);
  } },
};
