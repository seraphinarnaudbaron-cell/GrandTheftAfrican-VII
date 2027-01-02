// Bâtiments repères de la zone de Bo (voir claude/vercors-zones/C4b.md). Seul Bo écrit ce fichier. Aucun import : les outils arrivent en paramètre.
// Clé = numéro de l'emprise dans villard-5m.bati.json : { arete, largeur?, profMax?, plan(A, S, W, D, O) { … } }
// Références : captures du propriétaire (regardées seulement) ; enseignes en texte simple, aucun logo recopié.

// Toit à pente vers la rue (débord), bord de bois et gouttière.
function toit(A, W, D, y, haut, tuile, mat) {
  const d = Math.min(D, 6), x = W / 2 + 0.25;
  A.quad([-x, y, 0.55], [x, y, 0.55], [x, y + haut, -d / 2], [-x, y + haut, -d / 2], tuile);
  A.quad([x, y, -d], [-x, y, -d], [-x, y + haut, -d / 2], [x, y + haut, -d / 2], tuile);
  A.box(2 * x, 0.14, 0.1, 0, y - 0.04, 0.52, mat(0x5a3d2a));
  A.box(2 * x, 0.06, 0.08, 0, y + 0.02, 0.6, mat(0x9aa3a8));
}
// Une rangée de fenêtres : volets fermés (ferme = true) ou ouverts, appui de pierre, garde-corps éventuel.
function rangee(A, O, W, y, n, couleurVolet, { ferme = false, h = 1.35, fer = false } = {}) {
  const pas = W / n;
  for (let i = 0; i < n; i += 1) {
    const x = -W / 2 + pas * (i + 0.5), w = Math.min(0.95, pas * 0.45);
    O.fenetre(A, x, y, w, h, 0);
    for (const c of [-1, 1]) O.volet(A, x + c * (ferme ? w / 4 : w / 2 + w / 4 + 0.03), y, w / 2, h + 0.04, ferme ? 0.17 : 0.08, couleurVolet);
    A.box(w + 0.3, 0.09, 0.22, x, y - h / 2 - 0.08, 0.12, O.mat(0xd5cfc2));
    if (fer) { for (let k = -4; k <= 4; k += 1) A.box(0.025, 0.55, 0.025, x + k * w / 8, y - h / 2 + 0.25, 0.26, O.mat(0x2b2d30)); A.box(w + 0.1, 0.05, 0.05, x, y - h / 2 + 0.55, 0.26, O.mat(0x2b2d30)); }
  }
}
// Devanture : encadrement, vitrine à montants, porte avec poignée et seuil.
function devanture(A, O, x, w, couleur, porteX) {
  const { mat, VITRE, eclat } = O;
  A.box(w, 2.55, 0.12, x, 1.28, 0.04, mat(couleur));
  A.box(w - 0.4, 2.0, 0.06, x, 1.3, 0.11, VITRE()); eclat(A, x, 1.3, w - 0.4, 2.0, 0.145);
  for (let k = 0; k <= 4; k += 1) A.box(0.07, 2.05, 0.06, x - (w - 0.4) / 2 + k * (w - 0.4) / 4, 1.3, 0.15, mat(couleur));
  A.box(1.0, 2.3, 0.08, porteX, 1.15, 0.17, mat(couleur)); A.box(0.76, 1.6, 0.04, porteX, 1.35, 0.22, VITRE());
  A.box(0.06, 0.18, 0.08, porteX + 0.32, 1.05, 0.26, mat(0xc9a43a, { metalness: 0.6 }));
  A.box(1.2, 0.1, 0.4, porteX, 0.05, 0.3, mat(0xb9b2a4));
}

export default {
  // Immeuble de pierre grise, supérette au rez-de-chaussée (145246, 145311)
  478: { arete: 1, plan(A, S, W, D, O) {
    const { mat, corps, enseigne, lanterne, cable, pot } = O, pierre = mat(0x99948a);
    corps(A, 0, W, 8.4, D, pierre); toit(A, W, D, 8.4, 2.2, mat(0x55524f), mat);
    for (let i = 0; i < 46; i += 1) A.box(0.34 + (i % 3) * 0.12, 0.18, 0.02, -W / 2 + 0.4 + ((i * 2.37) % (W - 0.8)), 3.55 + ((i * 1.13) % 4.6), 0.011, mat([0x8a857b, 0xa8a298, 0x7f7a71][i % 3]));
    rangee(A, O, W * 0.92, 4.55, 4, 0x8d8f8c, { ferme: true });
    A.box(W, 1.5, 0.1, 0, 7.1, 0.03, mat(0x4a362a)); rangee(A, O, W * 0.92, 7.1, 5, 0x5a3d2a, { h: 1.0 });
    A.box(W * 0.9, 0.7, 0.14, -0.1, 2.95, 0.09, mat(0x5e1620));
    enseigne(S, 'Casino shop', W * 0.36, 0.55, -W * 0.22, 2.95, 0.18, '#5e1620', '#ffffff');
    enseigne(S, 'VILLARD DE LANS', W * 0.34, 0.3, W * 0.2, 2.9, 0.18, '#5e1620', '#e8d9c0');
    devanture(A, O, 0, W * 0.86, 0x2b2b2e, W * 0.12);
    A.box(W * 0.86, 0.12, 0.5, 0, 2.5, 0.28, mat(0x3a1016));
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) A.box(0.34, 0.22, 0.34, -W * 0.44 + i * 0.38, 0.45 + j * 0.3, 0.75 - j * 0.12, mat([0xd9772a, 0x8a3b2e, 0x6d8f3a, 0xd9b24c][(i + j) % 4]));
    lanterne(A, W / 2 - 0.3, 4.9, 0); cable(A, [-W / 2, 3.55, 0.09], [W / 2, 3.62, 0.09]); cable(A, [W / 2 - 0.1, 8.3, 0.1], [W / 2 - 0.1, 0.1, 0.1], 0.05, 0x9aa3a8);
    pot(A, -W / 2 + 0.3, 1.3, 0.55, 0x55585c); pot(A, -W * 0.22, 1.4, 0.5, 0x8a3b2e);
  } },
  // Maison enduite de blanc, boucherie-traiteur rouge (145246, 145256)
  469: { arete: 1, plan(A, S, W, D, O) {
    const { mat, corps, enseigne, cable } = O, blanc = mat(0xe9e5da);
    corps(A, 0, W, 9.0, D, blanc); toit(A, W, D, 9.0, 2.0, mat(0x6a6a68), mat);
    rangee(A, O, W * 0.95, 4.5, 3, 0x6b4a33, { fer: true }); rangee(A, O, W * 0.95, 7.0, 3, 0x6b4a33, { h: 1.2 });
    devanture(A, O, 0, W * 0.92, 0xb3202a, -W * 0.22);
    A.box(W * 0.94, 0.62, 0.14, 0, 2.95, 0.09, mat(0xb3202a));
    enseigne(S, 'BOUCHERIE CHARCUTERIE TRAITEUR', W * 0.88, 0.4, 0, 2.95, 0.18, '#b3202a', '#ffffff');
    for (const [x, y] of [[W * 0.12, 1.55], [W * 0.27, 1.15]]) A.box(0.34, 0.45, 0.02, x, y, 0.2, mat(0xf4f1ea));
    cable(A, [-W / 2, 3.45, 0.09], [W / 2, 3.5, 0.09]); cable(A, [-W / 2 + 0.1, 8.9, 0.1], [-W / 2 + 0.1, 0.1, 0.1], 0.05, 0x9aa3a8);
    A.box(0.3, 0.22, 0.03, W / 2 - 0.25, 2.5, 0.03, mat(0x2a4a8a));
  } },
  // « Piste Verte » : enseigne verte, rideau baissé, volets bruns, enseigne verticale (145327)
  29: { arete: 5, plan(A, S, W, D, O) {
    const { mat, corps, enseigne, lanterne, cable } = O, creme = mat(0xe4ded0), pierre = mat(0xb4ada0);
    corps(A, 0, W, 9.6, D, creme); toit(A, W, D, 9.6, 1.8, mat(0x6a5a50), mat);
    const n = Math.max(2, Math.round(W / 2.2));
    rangee(A, O, W * 0.95, 4.7, n, 0x8a5a34, { ferme: true, h: 1.7 }); rangee(A, O, W * 0.95, 7.6, n, 0x8a5a34, { ferme: true });
    for (const s of [-1, 1]) { A.box(0.55, 2.6, 0.14, s * (W / 2 - 0.28), 1.3, 0.05, pierre); for (let j = 0; j < 7; j += 1) A.box(0.5, 0.04, 0.02, s * (W / 2 - 0.28), 0.3 + j * 0.34, 0.13, mat(0x8d877c)); }
    A.box(W * 0.6, 2.3, 0.08, 0.1, 1.15, 0.04, mat(0x8b9094)); for (let y = 0.15; y < 2.25; y += 0.14) A.box(W * 0.6, 0.03, 0.02, 0.1, y, 0.09, mat(0x6f7478));
    A.box(W * 0.96, 0.85, 0.16, 0, 2.95, 0.1, mat(0x2c4a36));
    enseigne(S, 'PISTE VERTE', W * 0.7, 0.45, 0, 3.08, 0.2, '#2c4a36', '#f0ede4');
    enseigne(S, 'LE MAGASIN DE LA NATURE', W * 0.6, 0.2, 0, 2.7, 0.2, '#2c4a36', '#f0ede4');
    A.box(0.55, 2.3, 0.1, -W / 2 + 0.15, 5.9, 0.55, mat(0xe2b93b));
    for (const [i, l] of [...'MEUBLES'].entries()) enseigne(S, l, 0.4, 0.28, -W / 2 + 0.15, 6.85 - i * 0.31, 0.61, '#e2b93b', '#3a2a10');
    A.box(0.04, 0.04, 0.55, -W / 2 + 0.15, 7.05, 0.28, mat(0x2b2d30));
    lanterne(A, -W / 2 + 0.9, 3.9, 0); cable(A, [-W / 2, 3.45, 0.09], [W / 2, 3.55, 0.09]); A.box(0.4, 0.3, 0.12, W / 2 - 0.35, 3.9, 0.06, mat(0xb9bcbe));
  } },
  // Immeuble crème à balcons de bois, crêperie et store rouge (145311)
  702: { arete: 3, plan(A, S, W, D, O) {
    const { mat, corps, enseigne, cable, pot } = O, mur = mat(0xddd0b4), bois = mat(0x4a362a);
    corps(A, 0, W, 11.6, D, mur); toit(A, W, D, 11.6, 2.4, mat(0x5a5450), mat);
    for (const y of [4.6, 7.3, 10.0]) {
      rangee(A, O, W * 0.9, y, 3, 0x3d5a45, { h: 1.5 });
      A.box(W * 0.94, 0.14, 0.9, 0, y - 1.0, 0.45, bois); A.box(W * 0.94, 0.08, 0.08, 0, y - 0.1, 0.86, bois);
      for (let x = -W * 0.46; x <= W * 0.46; x += 0.22) A.box(0.07, 0.85, 0.04, x, y - 0.52, 0.86, bois);
    }
    devanture(A, O, 0, W * 0.92, 0x5a3d2a, W * 0.25);
    A.quad([-W * 0.48, 2.95, 0.1], [W * 0.48, 2.95, 0.1], [W * 0.48, 2.45, 1.4], [-W * 0.48, 2.45, 1.4], mat(0xa3242c));
    A.box(W * 0.96, 0.3, 0.04, 0, 2.3, 1.4, mat(0xa3242c));
    enseigne(S, 'CRÊPERIE', W * 0.5, 0.26, 0, 2.3, 1.45, '#a3242c', '#ffffff');
    cable(A, [W / 2 - 0.1, 11.5, 0.1], [W / 2 - 0.1, 0.1, 0.1], 0.05, 0x9aa3a8);
    for (const x of [-W * 0.4, -W * 0.1]) pot(A, x, 1.6, 0.5, 0x55585c);
  } },
};
