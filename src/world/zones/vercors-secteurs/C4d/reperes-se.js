// Bâtiments de se (renfort de la zone C4d). Emprises : 361, 521, 415, 414. Seul se écrit ce fichier. Aucun import.
// Photos (référence) : 145726, 145746, 145804. De gauche à droite face à la résidence : 414, 415, (417, de ra), 361.
const CREME = 0xe3d8c4, BOIS = 0x8a5230, BOIS_F = 0x5c3a26, TOIT = 0x6f7a70, ZINC = 0x8f979c;

function outils(A, o) {
  const { THREE, mat, volet, cable } = o;
  // arche : baie sombre à sommet cintré (flèche f), encadrement crème
  const arche = (x, l, h, f, fond, z = 0.03) => {
    A.box(l, h - f, 0.04, x, (h - f) / 2, z, fond);
    const g = new THREE.CylinderGeometry(l / 2, l / 2, 0.04, 24, 1, false, Math.PI / 2, Math.PI); g.scale(1, 1, f / (l / 2));
    A.add(g, fond, x, h - f, z, 0, Math.PI / 2);
  };
  // balcon : dalle crème, lisse et barreaux de bois
  const balcon = (x, y, l, p = 0.75) => {
    A.box(l, 0.2, p, x, y, p / 2, mat(CREME));
    A.box(l, 0.09, 0.08, x, y + 1.0, p - 0.04, mat(BOIS_F));
    for (let i = 0; i <= Math.floor(l / 0.17); i += 1) A.box(0.08, 0.9, 0.04, x - l / 2 + 0.04 + i * ((l - 0.08) / Math.floor(l / 0.17)), y + 0.55, p - 0.04, mat(BOIS));
    for (const s of [-1, 1]) { A.box(0.06, 0.09, p, x + s * (l / 2 - 0.03), y + 1.0, p / 2, mat(BOIS_F)); A.box(0.05, 0.9, 0.05, x + s * (l / 2 - 0.03), y + 0.55, p / 2, mat(BOIS)); }
  };
  // fenêtre fermée par deux volets à renforts, sur appui
  const volets = (x, y, l, h) => {
    for (const s of [-1, 1]) volet(A, x + s * l / 4, y, l / 2 - 0.02, h, 0.07);
    for (const dy of [-h * 0.32, h * 0.32]) A.box(l, 0.07, 0.03, x, y + dy, 0.12, mat(BOIS_F));
    A.box(l + 0.14, 0.07, 0.16, x, y - h / 2 - 0.05, 0.08, mat(0xcfc6b4));
  };
  // toit à faible pente avec débord en sous-face bois
  const toit = (W, egout, D, haut = 0.9) => {
    const d = 0.55, m = mat(TOIT);
    A.quad([-W / 2, egout, d], [W / 2, egout, d], [W / 2, egout + haut, -D / 2], [-W / 2, egout + haut, -D / 2], m);
    A.quad([W / 2, egout, -D], [-W / 2, egout, -D], [-W / 2, egout + haut, -D / 2], [W / 2, egout + haut, -D / 2], m);
    A.box(W, 0.1, d, 0, egout - 0.06, d / 2, mat(BOIS)); A.box(W, 0.07, 0.1, 0, egout, d + 0.03, mat(ZINC));
    for (const s of [-1, 1]) A.tri(s < 0 ? [[-W / 2, egout, -D], [-W / 2, egout, 0], [-W / 2, egout + haut, -D / 2]] : [[W / 2, egout, 0], [W / 2, egout, -D], [W / 2, egout + haut, -D / 2]], mat(CREME));
  };
  const descente = (x, h) => cable(A, [x, h, 0.1], [x, 0.05, 0.1], 0.055, ZINC);
  return { arche, balcon, volets, toit, descente };
}

export default {
  // Aile gauche : entrée cintrée du loueur de vélos, loggia, grand balcon, toit plus bas
  414: {
    arete: 4,
    plan(A, S, W, D, o) {
      const { mat, corps, enseigne, fenetre } = o, t = outils(A, o), k = W / 6.5, egout = 8.6;
      corps(A, 0, W, egout, D, mat(CREME));
      t.arche(0.1 * k, 4.6 * k, 2.95, 0.55, mat(0x3b342d));
      A.box(1.7 * k, 2.2, 0.05, 1.2 * k, 1.1, 0.07, mat(0xbdb5a6)); A.box(0.07, 2.2, 0.06, 0.38 * k, 1.1, 0.1, mat(0xc9962e));
      enseigne(S, "VÉLOS LOCATION", 1.7 * k, 0.45, -1.25 * k, 1.75, 0.09, "#26392c", "#e8e4d8");
      enseigne(S, "RÉPARATION · VENTE", 1.7 * k, 0.28, -1.25 * k, 1.3, 0.09, "#26392c", "#b9d08a");
      A.box(1.75 * k, 0.55, 0.03, -1.25 * k, 0.8, 0.07, mat(0x26392c));
      // niveau 1 : volet à gauche, loggia à droite
      t.volets(-2.0 * k, 4.15, 0.85 * k, 1.35);
      A.box(3.0 * k, 1.9, 0.05, 0.85 * k, 4.3, 0.03, mat(0x4a4036)); A.box(3.0 * k, 0.07, 0.1, 0.85 * k, 3.75, 0.08, mat(BOIS));
      // niveau 2 : porte-fenêtre, store et balcon
      t.volets(-1.85 * k, 7.0, 0.95 * k, 2.0);
      A.box(2.5 * k, 2.1, 0.05, 1.0 * k, 6.95, 0.04, mat(BOIS_F)); A.box(2.7 * k, 0.3, 0.14, 1.0 * k, 8.1, 0.09, mat(0xb06a3c));
      t.balcon(0.45 * k, 5.85, 5.0 * k);
      t.toit(W, egout, D); t.descente(-W / 2 + 0.1, egout);
      A.box(0.24, 0.32, 0.22, 2.9 * k, 0.16, 0.35, mat(0x8a8378));
    },
  },
  // Partie étroite : restaurant au rez-de-chaussée, deux colonnes de volets sur trois niveaux
  415: {
    arete: 0,
    plan(A, S, W, D, o) {
      const { mat, corps, enseigne, cable, lanterne, VITRE } = o, t = outils(A, o), k = W / 4.8, egout = 11.2;
      corps(A, 0, W, egout, D, mat(CREME));
      t.arche(0.25 * k, 3.5 * k, 2.85, 0.35, mat(BOIS));
      A.box(2.7 * k, 2.25, 0.04, 0.25 * k, 1.13, 0.07, mat(0x2d2a28));
      for (let i = -7; i <= 7; i += 1) A.box(0.02, 2.25, 0.02, (0.25 + i * 0.18) * k, 1.13, 0.1, mat(0x6d6a66));
      for (let j = 1; j < 9; j += 1) A.box(2.7 * k, 0.02, 0.02, 0.25 * k, j * 0.25, 0.1, mat(0x6d6a66));
      A.box(0.5, 0.7, 0.06, -1.95 * k, 1.75, 0.05, VITRE());
      A.box(2.3 * k, 1.1, 0.1, 0.2 * k, 3.45, 0.07, mat(0x4a3424));
      enseigne(S, "ROC CORNAF", 2.1 * k, 0.5, 0.2 * k, 3.6, 0.14, "#4a3424", "#f2ede2");
      enseigne(S, "BURGER · BRUNCH", 1.9 * k, 0.26, 0.2 * k, 3.14, 0.14, "#8d2f28", "#f2ede2");
      // trois petits drapeaux au-dessus de l'entrée et enseigne ronde
      for (const [x, c] of [[-1.35, 0x1f3f8f], [-0.95, 0x9fc4e8], [1.6, 0x1f3f8f]]) { cable(A, [x * k, 3.0, 0.08], [(x - 0.25) * k, 3.9, 0.55], 0.015, 0xdddddd); A.box(0.3, 0.6, 0.02, (x - 0.1) * k, 3.35, 0.45, mat(c)); }
      A.add(new o.THREE.CylinderGeometry(0.26, 0.26, 0.06, 20), mat(0x7a3028), -2.1 * k, 3.05, 0.25, 0, Math.PI / 2); cable(A, [-2.1 * k, 3.35, 0.02], [-2.1 * k, 3.35, 0.4], 0.02, 0x222222);
      for (const y of [4.95, 7.35]) for (const x of [-0.75, 0.95]) t.volets(x * k, y, 0.9 * k, 1.35);
      t.volets(0.15 * k, 9.95, 0.85 * k, 1.1);
      lanterne(A, -2.15 * k, 2.55, 0);
      t.toit(W, egout, D); A.box(0.45, 1.1, 0.45, -0.9 * k, egout + 0.9, -1.0, mat(0xcfc6b4)); A.box(0.55, 0.12, 0.55, -0.9 * k, egout + 1.5, -1.0, mat(ZINC));
      for (const x of [-1.6, 0.9]) A.add(new o.THREE.CylinderGeometry(0.16, 0.2, 0.42, 10), mat(0x8a8378), x * k, 0.21, 0.9);
    },
  },
  // Corps aux grands balcons : deux arches, loggias à stores, long balcon, pignon avec petit balcon, banc
  361: {
    arete: 0,
    plan(A, S, W, D, o) {
      const { mat, corps, fenetre, cable, VITRE, eclat } = o, t = outils(A, o), k = W / 7.1, egout = 11.2;
      corps(A, 0, W, egout, D, mat(CREME));
      t.arche(-2.15 * k, 2.25 * k, 2.8, 0.25, mat(0x3a302a)); A.box(0.75 * k, 2.2, 0.05, -2.75 * k, 1.1, 0.07, mat(BOIS));
      t.arche(1.2 * k, 4.1 * k, 3.05, 0.55, mat(0x2b2a29));
      for (const x of [0.1, 1.05, 2.0]) { A.box(0.85 * k, 2.2, 0.04, x * k, 1.1, 0.06, VITRE()); A.box(0.06, 2.3, 0.06, (x + 0.47) * k, 1.15, 0.1, mat(0x55585c)); }
      eclat(A, 1.05 * k, 1.1, 2.7 * k, 2.2, 0.09);
      A.box(0.8, 0.85, 0.3, -0.35 * k, 0.43, 0.2, mat(0x9aa0a2));
      // banc
      A.box(1.7, 0.08, 0.45, 1.4 * k, 0.48, 0.85, mat(BOIS_F)); A.box(1.7, 0.4, 0.07, 1.4 * k, 0.78, 0.62, mat(BOIS_F));
      for (const s of [-0.75, 0.75]) A.box(0.08, 0.48, 0.42, 1.4 * k + s, 0.24, 0.85, mat(0x2d2d2d));
      // niveaux 1 et 2 : deux grandes baies par niveau, stores bois-orangé
      for (const y of [4.6, 7.25]) for (const x of [-1.6, 1.55]) {
        A.box(2.85 * k, 1.75, 0.04, x * k, y, 0.03, mat(BOIS_F));
        for (const c of [-0.7, 0, 0.7]) fenetre(A, (x + c) * k, y - 0.1, 0.62 * k, 1.35, 0.03);
        A.box(2.95 * k, 0.28, 0.14, x * k, y + 0.98, 0.09, mat(0xb87444));
      }
      A.box(6.3 * k, 0.07, 0.1, 0, 4.15, 0.12, mat(BOIS));
      t.balcon(0, 5.95, 6.7 * k);
      // niveau 3 : volets à gauche, petit balcon sous le pignon
      t.volets(-2.45 * k, 9.8, 0.55 * k, 1.1); fenetre(A, -1.7 * k, 9.8, 0.75 * k, 1.1, 0);
      A.box(2.3 * k, 1.9, 0.04, 1.5 * k, 9.75, 0.03, mat(BOIS_F)); for (const c of [-0.55, 0.55]) fenetre(A, (1.5 + c) * k, 9.7, 0.95 * k, 1.5, 0.03);
      t.balcon(1.5 * k, 8.75, 3.0 * k, 0.65);
      t.toit(W, egout, D);
      // pignon en avancée au-dessus du petit balcon
      const g0 = -0.3 * k, g1 = 3.3 * k, gm = (g0 + g1) / 2, f = 12.45;
      A.tri([[g0, egout - 0.35, 0.06], [g1, egout - 0.35, 0.06], [gm, f - 0.15, 0.06]], mat(CREME));
      for (const x of [g0 - 0.25, g1 + 0.25]) {
        const p = [[x, egout - 0.45, 0.8], [gm, f, 0.8], [gm, f, -1.6], [x, egout - 0.45, -1.6]];
        A.quad(...(x < gm ? p : [p[1], p[0], p[3], p[2]]), mat(TOIT)); cable(A, [x, egout - 0.52, 0.8], [gm, f - 0.07, 0.8], 0.06, BOIS);
      }
      t.descente(-W / 2 + 0.08, egout);
      for (const x of [-0.4, 2.9]) A.add(new o.THREE.CylinderGeometry(0.05, 0.22, 0.14, 10), mat(0x333333), x * k, 0.07, 1.5);
    },
  },
  // Maison basse : pignon à grande porte vitrée cintrée (menuiserie verte), aile à store blanc et petit balcon de bois, tuiles brunes
  521: {
    arete: 1,
    plan(A, S, W, D, o) {
      const { THREE, mat, corps, cable, VITRE, eclat, pot } = o, t = outils(A, o), k = W / 7.7;
      const mur = mat(0xe6d5b8), tuile = mat(0x4a3a33), bois = mat(0x6e4030), vert = mat(0x1f3a30);
      corps(A, 0, W, 2.9, D, mur);
      // pignon droit (entrée) et pignon gauche plus haut, avec leurs rampants
      const pignon = (x0, x1, egout, faite, z) => {
        const xm = (x0 + x1) / 2;
        A.tri([[x0, egout, z], [x1, egout, z], [xm, faite, z]], mur);
        for (const [x, inv] of [[x0 - 0.3, false], [x1 + 0.3, true]]) {
          const p = [[x, egout - 0.2, z + 0.45], [xm, faite + 0.12, z + 0.45], [xm, faite + 0.12, -D], [x, egout - 0.2, -D]];
          A.quad(...(inv ? [p[1], p[0], p[3], p[2]] : p), tuile); cable(A, [x, egout - 0.27, z + 0.45], [xm, faite + 0.05, z + 0.45], 0.07, 0x6e4030);
        }
      };
      pignon(-0.9 * k, 3.85 * k, 2.9, 5.0, 0.04);
      corps(A, -2.35 * k, 3.0 * k, 4.5, D * 0.6, mur); pignon(-3.85 * k, -0.85 * k, 4.5, 5.7, -0.02);
      // grande porte vitrée cintrée
      t.arche(0.95 * k, 2.6 * k, 3.45, 0.95, vert, 0.07);
      for (const x of [0.05, 0.65, 1.25, 1.85]) A.box(0.5 * k, 2.35, 0.03, x * k, 1.2, 0.11, VITRE());
      A.box(2.5 * k, 0.09, 0.05, 0.95 * k, 2.45, 0.13, vert); eclat(A, 0.95 * k, 1.2, 2.3 * k, 2.3, 0.14);
      for (const x of [0.88, 1.02]) A.box(0.04, 0.3, 0.05, x * k, 1.1, 0.15, mat(0xb9b9b9));
      // fenêtre haute et étroite, boîte aux lettres, angle en pierres
      A.box(0.72 * k, 2.0, 0.06, 2.95 * k, 1.5, 0.05, vert); A.box(0.6 * k, 1.85, 0.03, 2.95 * k, 1.5, 0.09, VITRE());
      A.box(0.34, 0.4, 0.1, 3.55 * k, 1.3, 0.07, mat(0x2e4a36));
      for (let i = 0; i < 14; i += 1) A.box(0.22 + (i % 3) * 0.06, 0.16, 0.05, (3.45 + (i % 2) * 0.22) * k, 0.12 + Math.floor(i / 2) * 0.17, 0.04, mat([0xb5a893, 0x9c9180, 0xc4b9a5][i % 3]));
      // aile gauche : auvent brun, store roulant blanc, balcon de bois
      A.box(3.1 * k, 0.5, 0.45, -2.35 * k, 2.85, 0.2, bois);
      A.box(1.45 * k, 2.3, 0.05, -1.75 * k, 1.15, 0.05, mat(0xf0eee6)); for (let y = 0.2; y < 2.3; y += 0.2) A.box(1.45 * k, 0.015, 0.02, -1.75 * k, y, 0.08, mat(0xc9c6bc));
      A.box(0.55 * k, 2.3, 0.05, -3.15 * k, 1.15, 0.05, mat(0xbcae98));
      A.box(1.35 * k, 0.9, 0.08, -2.2 * k, 3.65, 0.08, mat(0xb98a55)); for (let i = -4; i <= 4; i += 1) A.box(0.03, 0.9, 0.02, (-2.2 + i * 0.15) * k, 3.65, 0.13, bois);
      A.box(1.6 * k, 0.16, 0.12, -2.2 * k, 4.3, 0.06, mat(0x3a2a22));
      // cheminée inox, parabole, bac à sapin, banc
      A.add(new THREE.CylinderGeometry(0.13, 0.13, 0.7, 10), mat(0xb8bcbf, { metalness: 0.5 }), 2.2 * k, 5.0, -1.2); A.add(new THREE.SphereGeometry(0.34, 14, 8, 0, Math.PI * 2, 0, Math.PI / 3), mat(0xcfd2d4), 2.9 * k, 4.9, -1.6, 0, Math.PI / 2);
      A.box(0.75, 0.55, 0.55, -0.55 * k, 0.28, 0.55, bois); A.add(new THREE.ConeGeometry(0.28, 0.85, 9), mat(0x3f6a3a), -0.55 * k, 0.97, 0.55);
      A.box(1.45, 0.08, 0.4, 2.75 * k, 0.45, 0.85, mat(0xd9d9d6)); A.box(1.45, 0.38, 0.06, 2.75 * k, 0.76, 0.64, mat(0xd9d9d6));
      for (const s of [-0.66, 0.66]) A.box(0.07, 0.75, 0.45, 2.75 * k + s, 0.37, 0.82, mat(0x2b2b2b));
      pot(A, 0 - 3.6 * k, 0.4, 0.4, 0x8a5a3c, 0x7a3b4a);
    },
  },
};
