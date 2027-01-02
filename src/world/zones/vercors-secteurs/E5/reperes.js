// Bâtiments repères de la zone de Li (voir claude/vercors-zones/E5.md). Seul Li écrit ce fichier. Aucun import : les outils arrivent en paramètre.
// Clé = numéro de l'emprise dans villard-5m.bati.json : { arete, largeur?, profMax?, plan(A, S, W, D, O) { … } }
// Repère local : x = largeur de façade (vers la droite du passant), y = hauteur, z = vers la rue (façade à z = 0).

/** Maison à pignon sur rue : murs, toit à deux pans débordant, planches de rive, cheminée, gouttières. */
function pignonSurRue(A, { corps, mat, cable }, W, D, egout, faite, mur, haut, toit, rive) {
  corps(A, 0, W, egout, D, mur);
  for (const z of [0, -D]) A.tri([[-W / 2, egout, z], [W / 2, egout, z], [0, faite, z]], haut);
  const d = 0.6, by = egout - d * (faite - egout) / (W / 2);
  for (const s of [-1, 1]) {
    const bx = s * (W / 2 + d);
    A.quad([bx, by + 0.1, 0.6], [0, faite + 0.16, 0.6], [0, faite + 0.16, -D - 0.4], [bx, by + 0.1, -D - 0.4], toit);
    A.quad([bx, by - 0.08, 0.6], [0, faite - 0.02, 0.6], [0, faite + 0.16, 0.6], [bx, by + 0.1, 0.6], rive);
    cable(A, [bx, by, 0.6], [bx, by, -D - 0.4], 0.06, 0x8f979c);
    cable(A, [s * (W / 2 - 0.1), by, 0.08], [s * (W / 2 - 0.1), 0.1, 0.08], 0.045, 0x8f979c);
  }
  A.box(0.45, 1.0, 0.45, W * 0.2, faite - 0.2, -D * 0.4, mat(0xcfc8bb));
}

/** Fenêtre sur un mur latéral (s = -1 gauche, 1 droit), à la profondeur z. */
function laterale(A, { mat, VITRE }, W, s, y, z, volet) {
  const x = s * W / 2;
  A.box(0.1, 1.15, 0.95, x + s * 0.02, y, z, mat(0xe9e4da));
  A.box(0.1, 1.0, 0.8, x + s * 0.04, y, z, VITRE());
  for (const c of [-1, 1]) A.box(0.08, 1.12, 0.42, x + s * 0.07, y, z + c * 0.69, mat(volet));
}

export default {
  // Ferme sur talus rocheux : logis clair à balcon de bois, auvent sur poteaux devant, grange bardée à gauche (151213, 151208)
  1717: {
    arete: 3,
    plan(A, S, W, D, O) {
      const { mat, fenetre, balcon } = O;
      const creme = mat(0xd9cfae), bois = mat(0x5a4030), vieux = mat(0x4a3b30), toit = mat(0x453a36);
      pignonSurRue(A, O, W, D, 5.4, 7.4, creme, creme, toit, bois);
      for (const x of [-W * 0.26, 0, W * 0.26]) fenetre(A, x, 4.3, 0.75, 1.1, 0);
      balcon(A, 0, 3.3, W * 0.8, 0, 0x6a472e, 0.8, 0.22);
      for (let x = -W / 2; x <= W / 2; x += W / 4) A.box(0.18, 2.6, 0.18, x, 1.3, 2.4, bois);
      A.quad([-W / 2 - 0.5, 3.0, 0], [W / 2 + 0.5, 3.0, 0], [W / 2 + 0.5, 2.45, 2.8], [-W / 2 - 0.5, 2.45, 2.8], toit);
      const g = 6.5, gx = -W / 2 - g / 2;
      A.box(g, 3.4, 3.2, gx, 0.9, -1.4, vieux);
      for (let x = gx - g / 2 + 0.3; x < gx + g / 2; x += 0.35) A.box(0.04, 2.5, 0.04, x, 1.35, 0.22, mat(0x2e251e));
      A.quad([gx - g / 2 - 0.3, 2.55, 0.8], [gx + g / 2, 2.55, 0.8], [gx + g / 2, 3.35, -3.2], [gx - g / 2 - 0.3, 3.35, -3.2], toit);
    },
  },
  // Chalet : soubassement enduit, pignon bardé de bois, volets bruns, garage ; porte et bois empilé côté gauche (151138, 151142)
  1763: {
    arete: 2,
    plan(A, S, W, D, O) {
      const { mat, fenetre } = O;
      const enduit = mat(0xd8cdb6), bois = mat(0x9a6438), brun = 0x8a5530, toit = mat(0x3f4246);
      pignonSurRue(A, O, W, D, 4.0, 7.0, enduit, bois, toit, mat(0x6a432a));
      A.box(W, 0.9, 0.06, 0, 4.45, 0.02, bois);
      for (let x = -W / 2 + 0.3; x < W / 2; x += 0.3) A.box(0.025, 0.9 + 2.0 * (1 - Math.abs(x) / (W / 2)), 0.02, x, 4.0 + (0.9 + 2.0 * (1 - Math.abs(x) / (W / 2))) / 2, 0.07, mat(0x6a432a));
      for (const x of [-W * 0.23, W * 0.23]) fenetre(A, x, 2.55, 0.95, 1.15, 0, brun);
      fenetre(A, 0, 5.2, 0.7, 0.85, 0.06, brun);
      A.box(2.5, 1.7, 0.12, W * 0.2, 0.85, 0.03, mat(0x2c2420));
      A.box(2.9, 0.1, 0.9, W * 0.2, 1.85, 0.45, toit);
      laterale(A, O, W, -1, 2.3, -D * 0.75, brun);
      A.box(0.12, 2.1, 1.0, -W / 2 - 0.03, 1.05, -D * 0.45, mat(brun));
      for (let i = 0; i < 4; i += 1) for (let j = 0; j < 7 - i; j += 1) A.box(0.45, 0.22, 0.22, -W / 2 - 0.3, 0.12 + i * 0.23, -1.0 - j * 0.24 - i * 0.12, mat((i + j) % 2 ? 0xb98a58 : 0x8a623e));
    },
  },
  // Longue maison blanche derrière les haies : toit gris à faîte parallèle à la rue, volets bruns, deux cheminées, une lucarne (151044, 151142)
  1766: {
    arete: 4,
    plan(A, S, W, D, O) {
      const { corps, mat, fenetre, cable } = O;
      const blanc = mat(0xe9e5da), toit = mat(0x6a6c70), rive = mat(0x4d3a2c), zinc = 0x8f979c;
      const egout = 5.6, faite = 8.6, m = -D / 2, d = 0.55;
      corps(A, 0, W, egout, D, blanc);
      for (const s of [-1, 1]) A.tri([[s * W / 2, egout, 0], [s * W / 2, egout, -D], [s * W / 2, faite, m]], blanc);
      const l = -W / 2 - 0.4, r = W / 2 + 0.4;
      A.quad([l, egout - 0.1, d], [r, egout - 0.1, d], [r, faite + 0.1, m], [l, faite + 0.1, m], toit);
      A.quad([r, egout - 0.1, -D - d], [l, egout - 0.1, -D - d], [l, faite + 0.1, m], [r, faite + 0.1, m], toit);
      A.box(r - l, 0.14, 0.1, 0, egout - 0.14, d, rive);
      cable(A, [l, egout - 0.08, d + 0.08], [r, egout - 0.08, d + 0.08], 0.06, zinc);
      for (const x of [-W / 2 + 0.12, W / 2 - 0.12]) cable(A, [x, egout - 0.1, 0.09], [x, 0.1, 0.09], 0.045, zinc);
      const n = Math.max(3, Math.round(W / 3.2));
      for (let i = 0; i < n; i += 1) {
        const x = -W / 2 + (i + 0.5) * W / n;
        for (const y of [1.55, 4.0]) fenetre(A, x, y, 0.8, 1.15, 0, 0x5a3424);
      }
      for (const x of [-W * 0.3, W * 0.25]) A.box(0.5, 1.2, 0.5, x, faite - 0.1, m, mat(0xc9c2b4));
      A.box(1.3, 0.9, 1.0, W * 0.05, egout + 1.2, -D * 0.18, blanc);
      A.box(1.6, 0.1, 1.2, W * 0.05, egout + 1.72, -D * 0.18, toit);
      fenetre(A, W * 0.05, egout + 1.2, 0.7, 0.6, -D * 0.18 + 0.5);
    },
  },
  // Grand bâtiment clair de la rue de Tintaine : trois niveaux, haut du pignon en bois, balcon à gauche (151001)
  1779: {
    arete: 5, // la fiche indiquait 4, vue de profil depuis 151001
    plan(A, S, W, D, O) {
      const { mat, fenetre, balcon } = O;
      const clair = mat(0xdedbd2), bois = mat(0x6e5846), toit = mat(0x57524f);
      pignonSurRue(A, O, W, D, 7.4, 11.0, clair, bois, toit, mat(0x4d3a2c));
      for (const x of [-3.6, -1.2, 1.2, 3.6]) for (const y of [1.6, 4.2, 6.4]) fenetre(A, x, y, 0.8, y > 6 ? 0.8 : 1.1, 0);
      for (const x of [-1.0, 1.0]) fenetre(A, x, 8.5, 0.8, 0.9, 0);
      balcon(A, -W / 2 + 1.4, 3.3, 2.8, 0, 0x6b6e72, 0.9, 0.18);
    },
  },
};
