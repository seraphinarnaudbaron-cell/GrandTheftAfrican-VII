// Bâtiments de jade (renfort de la zone C4b). Emprises : 700, 704, 30, 39. Seul jade écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489). Photos : images/travail_indien, captures 145311 (700), 145212 (704), 145256 (30, 39).
// Les proportions (hauteurs d'égout, travées) sont estimées à l'œil sur les captures, pas mesurées. Enseignes en texte simple, sans logo.

/** Toit à deux pans (faîte parallèle à la rue), pignons fermés, gouttière et descente. */
function toit(A, o, W, D, egout, faite, mur, tuile) {
  const { mat, cable } = o, w = W / 2 + 0.15, zinc = 0x8d949a;
  A.quad([-w, egout, 0.55], [w, egout, 0.55], [w, faite, -D / 2], [-w, faite, -D / 2], tuile);
  A.quad([w, egout, -D - 0.3], [-w, egout, -D - 0.3], [-w, faite, -D / 2], [w, faite, -D / 2], tuile);
  for (const s of [-1, 1]) A.tri([[s * W / 2, egout, 0], [s * W / 2, egout, -D], [s * W / 2, faite, -D / 2]], mur);
  A.box(W + 0.3, 0.14, 0.12, 0, egout - 0.04, 0.55, mat(0x6b5a48));
  cable(A, [W / 2 - 0.1, egout - 0.1, 0.12], [W / 2 - 0.1, 0.05, 0.12], 0.045, zinc);
}
/** Porte-fenêtre ou fenêtre : cadre, vitre, meneau, rideaux, appui. */
function baie(A, o, x, y, w, h, cadre, z = 0, rideau = true) {
  const { mat, VITRE } = o;
  A.box(w + 0.14, h + 0.14, 0.08, x, y, z + 0.03, mat(cadre));
  A.box(w, h, 0.05, x, y, z + 0.08, VITRE());
  A.box(0.07, h, 0.04, x, y, z + 0.12, mat(cadre));
  A.box(w, 0.05, 0.04, x, y + h * 0.18, z + 0.12, mat(cadre));
  if (rideau) for (const s of [-1, 1]) A.box(w * 0.26, h * 0.92, 0.012, x + s * w * 0.3, y, z + 0.108, mat(0xe9e6de));
  A.box(w + 0.3, 0.08, 0.2, x, y - h / 2 - 0.09, z + 0.1, mat(0xbdb5a6));
}
/** Garde-corps en fer : barreaux et lisses (`croisillons` = quadrillage des balcons du 700). */
function grille(A, o, x, y, w, prof, h = 0.95, pas = 0.14, croisillons = false) {
  const fer = o.mat(0x24262a);
  A.box(w, 0.12, prof, x, y - 0.06, prof / 2, o.mat(0xc9c0aa));
  for (const dy of croisillons ? [0.06, 0.36, 0.66, h] : [0.08, h]) A.box(w, 0.045, 0.045, x, y + dy, prof, fer);
  const n = Math.max(2, Math.round(w / pas));
  for (let i = 0; i <= n; i += 1) A.box(0.028, h, 0.028, x - w / 2 + (i * w) / n, y + h / 2, prof, fer);
  for (const s of [-1, 1]) A.box(0.045, 0.045, prof, x + (s * w) / 2, y + h, prof / 2, fer);
}
const cheminee = (A, o, x, y, z) => { A.box(0.45, 1.3, 0.45, x, y, z, o.mat(0x8a6a52)); A.box(0.6, 0.12, 0.6, x, y + 0.7, z, o.mat(0x4a4440)); };

export default {
  // ——— 700 : immeuble à trois étages de balcons, volets vert sombre, pâtisserie à deux arcades de pierre (145311)
  700: {
    arete: 0,
    plan(A, S, W, D, o) {
      const { THREE, mat, corps, enseigne, VITRE, eclat, volet, lanterne, pot, cable } = o;
      const creme = mat(0xd9ccab), egout = 12.3, faite = 14.6, k = W / 11.9, pierre = mat(0xa79f8f), joint = mat(0x8a8274), bois = 0x7a3f2c, vert = 0x24392c;
      corps(A, 0, W, egout, D, creme);
      toit(A, o, W, D, egout, faite, creme, mat(0x4a4648));
      cheminee(A, o, -W / 2 + 1.0, 14.2, -D * 0.35); cheminee(A, o, W * 0.22, 14.7, -D * 0.45);
      // trois étages : balcon filant, quatre portes-fenêtres, volets ouverts
      for (const [i, sol] of [4.45, 7.05, 9.65].entries()) {
        for (const x of [-4.35, -1.5, 1.45, 4.3]) {
          baie(A, o, x * k, sol + 1.08, 1.1, 1.95, bois);
          for (const s of [-1, 1]) volet(A, x * k + s * 0.9, sol + 1.08, 0.55, 2.02, 0.09, vert);
        }
        if (i > 0) grille(A, o, 0, sol, W - 0.15, 0.7, 0.95, 0.42, true);
      }
      A.box(W - 0.2, 0.26, 0.1, 0, 9.33, 0.05, mat(0xb8934f));   // frise sous le dernier étage
      for (let x = -W / 2 + 0.3; x < W / 2 - 0.2; x += 0.36) A.box(0.17, 0.1, 0.04, x, 9.2, 0.09, mat(0xb8934f));
      for (const x of [-W / 2 + 0.55, -0.02, W / 2 - 0.55]) A.box(0.08, 2.35, 0.08, x, 10.9, 0.68, mat(0xeeeade));
      // bandeau du premier balcon : panneaux à carreaux blancs de part et d'autre de la grande enseigne
      A.box(W, 0.14, 0.75, 0, 3.78, 0.36, mat(0xc9c0aa)); A.box(W - 0.15, 0.95, 0.06, 0, 4.42, 0.7, mat(0x2b2b2d));
      for (const x0 of [-W / 2 + 0.25, W / 2 - 3.35]) for (let i = 0; i < 9; i += 1) for (let j = 0; j < 3; j += 1) A.box(0.27, 0.23, 0.02, x0 + i * 0.35, 4.13 + j * 0.3, 0.74, mat(0xf1efe8));
      enseigne(S, 'Pâtissier · Salon de thé · Pain · Snacking · Glacier', 5.4, 0.85, 0, 4.42, 0.75, '#c9ad80', '#2a211a');
      // rez-de-chaussée en pierre, bandeau noir, deux arcades vitrées, porte en bois à droite
      A.box(W, 3.7, 0.16, 0, 1.85, 0.05, pierre);
      for (let y = 0.25; y < 3.1; y += 0.42) for (let x = -W / 2 + 0.3 + (Math.round(y / 0.42) % 2) * 0.3; x < W / 2 - 0.3; x += 0.62) A.box(0.54, 0.34, 0.03, x, y, 0.14, (Math.round(x * 3 + y * 7) % 3) ? joint : pierre);
      enseigne(S, 'PÂTISSERIE · CHOCOLATIER · GLACIER', 5.6, 0.34, -2.4 * k, 3.45, 0.18, '#1c1a19', '#e8e2d4');
      enseigne(S, 'SALON DE THÉ · La Tomba', 3.2, 0.34, 2.5 * k, 3.45, 0.18, '#1c1a19', '#e8e2d4');
      for (const [x, w] of [[-2.6, 4.0], [2.2, 3.4]]) {
        const cx = x * k, r = w / 2, h = 1.3;
        A.box(w, h, 0.08, cx, h / 2, 0.17, VITRE());
        A.add(new THREE.CylinderGeometry(r, r, 0.08, 28, 1, false, Math.PI / 2, Math.PI), VITRE(), cx, h, 0.17, 0, Math.PI / 2);
        A.add(new THREE.TorusGeometry(r + 0.1, 0.17, 8, 28, Math.PI), mat(0x6f6557), cx, h, 0.22);
        for (const s of [-1, 1]) A.box(0.34, h, 0.12, cx + s * (r + 0.1), h / 2, 0.2, mat(0x6f6557));
        for (const t of [-0.5, 0, 0.5]) A.box(0.07, h + r * 0.75, 0.04, cx + t * r, (h + r * 0.75) / 2, 0.24, mat(0x2a2320));
        A.box(w, 0.07, 0.04, cx, h, 0.24, mat(0x2a2320));
        eclat(A, cx, 0.7, w * 0.9, 1.3, 0.215);
      }
      A.box(1.15, 2.6, 0.1, 4.95 * k, 1.3, 0.2, mat(0x5a2e22));
      for (const y of [0.55, 1.35, 2.1]) for (const x of [-0.25, 0.25]) A.box(0.34, 0.55, 0.03, 4.95 * k + x, y, 0.27, mat(0x74402e));
      A.box(0.07, 0.07, 0.07, 4.95 * k - 0.42, 1.15, 0.3, mat(0xc9a43a, { metalness: 0.6 }));
      // ardoises-menus et jardinières posées devant
      for (const x of [-4.9, -3.9, -0.4, 0.5]) { A.box(0.62, 0.95, 0.06, x * k, 0.55, 0.85, mat(0x6a4a30)); A.box(0.5, 0.75, 0.02, x * k, 0.6, 0.89, mat(0x23231f)); }
      for (const x of [-5.5, -1.4, 4.0]) pot(A, x * k, 0.55, 0.5, 0x6a4a30);
      for (const x of [-0.25, 3.9]) lanterne(A, x * k, 2.55, 0.1);
      cable(A, [-W / 2 + 0.08, 12.0, 0.12], [-W / 2 + 0.08, 0.05, 0.12], 0.05, 0xd9d4c4);
    },
  },
  // ——— 704 : étroite façade crème d'angle, volets bruns, « le dauphiné », librairie-cadeaux (145212)
  704: {
    arete: 2,
    plan(A, S, W, D, o) {
      const { mat, corps, enseigne, VITRE, eclat, volet, lanterne } = o;
      const creme = mat(0xe3d9bd), egout = 11.0, faite = 13.0, bois = 0x6b3d28;
      corps(A, 0, W, egout, D, creme);
      toit(A, o, W, D, egout, faite, creme, mat(0x55504c));
      for (const y of [6.05, 8.9]) {
        baie(A, o, 0.15, y, 0.95, 1.55, bois);
        for (const s of [-1, 1]) volet(A, 0.15 + s * 0.83, y, 0.52, 1.62, 0.09, bois);
      }
      enseigne(S, 'le dauphiné', 1.6, 0.46, -0.35, 4.3, 0.1, '#b3262b', '#ffffff');
      // devanture : bandeau bleu nuit, auvent, vitrine et porte, présentoirs
      A.box(W, 3.45, 0.14, 0, 1.72, 0.04, mat(0x1d2430));
      A.quad([-W / 2, 3.7, 0.1], [W / 2, 3.7, 0.1], [W / 2, 3.4, 0.75], [-W / 2, 3.4, 0.75], mat(0x34405a));
      enseigne(S, 'LIBRAIRIE CADEAUX', W - 0.2, 0.38, 0, 3.18, 0.14, '#1d2430', '#e9e4d6');
      A.box(W - 1.4, 2.25, 0.08, -0.55, 1.45, 0.13, VITRE()); eclat(A, -0.55, 1.45, W - 1.4, 2.25, 0.175);
      for (const x of [-W / 2 + 0.2, -0.55, W / 2 - 1.3]) A.box(0.07, 2.3, 0.05, x, 1.45, 0.19, mat(0x4a5266));
      A.box(0.9, 2.45, 0.08, W / 2 - 0.65, 1.25, 0.14, VITRE()); A.box(0.05, 0.4, 0.05, W / 2 - 0.95, 1.15, 0.2, mat(0xc0c4c8));
      for (let i = 0; i < 5; i += 1) for (let j = 0; j < 3; j += 1) A.box(0.26, 0.34, 0.03, -W / 2 + 0.45 + i * 0.4, 0.75 + j * 0.55, 0.2, mat([0x8fb4c9, 0xd8c27a, 0xb96a5a, 0x86a873, 0xe4ddd0][(i + j) % 5]));
      lanterne(A, -W / 2 + 0.25, 5.0, 0.05);
      A.box(0.7, 0.34, 0.05, -W / 2 + 0.5, 4.75, 0.05, mat(0x1f4f9c));   // plaque de rue
    },
  },
  // ——— 30 : maison blanche aux quatre balcons, volets bruns et bleus, agence immobilière bleu nuit (145256)
  30: {
    arete: 5,
    plan(A, S, W, D, o) {
      const { mat, corps, enseigne, VITRE, eclat, volet, pot } = o;
      const blanc = mat(0xeceae2), egout = 9.4, faite = 11.6, bois = 0x8a4f30, brun = 0x5b4a3c, bleu = 0x7f9bb8, k = W / 5.1, nuit = 0x1f2f55;
      corps(A, 0, W, egout, D, blanc);
      toit(A, o, W, D, egout, faite, blanc, mat(0x5a5450));
      const xg = -1.15 * k, xd = 1.2 * k;
      // gauche : volets bruns ; droite : volets bleus
      for (const [x, y, c] of [[xg, 5.15, brun], [xd, 4.95, bleu], [xg, 7.7, brun], [xd, 7.5, bleu]]) {
        baie(A, o, x, y, 0.85, 1.75, c === bleu ? 0xeeeae0 : bois, 0, false);
        for (const s of [-1, 1]) volet(A, x + s * 0.72, y, 0.44, 1.82, 0.09, c);
      }
      grille(A, o, xg, 4.0, 2.55 * k, 0.55, 0.95, 0.09);
      grille(A, o, xd, 3.9, 2.2 * k, 0.6, 0.95);
      grille(A, o, xg, 6.75, 1.6 * k, 0.5, 0.9);
      grille(A, o, xd, 6.5, 1.6 * k, 0.55, 0.9);
      for (const [x, y] of [[xd - 0.65, 4.82], [xd, 4.82], [xd + 0.65, 4.82], [xd - 0.4, 7.4], [xd + 0.4, 7.4]]) { A.box(0.5, 0.16, 0.2, x, y, 0.7, mat(0xb8432f)); A.box(0.4, 0.1, 0.14, x, y + 0.12, 0.7, mat(0x4f7a3a)); }
      // devanture
      A.box(W - 0.15, 3.15, 0.12, 0, 1.57, 0.03, mat(0xbdb8ac));
      A.box(W - 0.25, 0.62, 0.1, 0, 2.93, 0.11, mat(nuit));
      enseigne(S, 'SYNDIC · VENTE · LOCATION · GESTION', 2.2 * k, 0.26, xg - 0.05, 2.9, 0.18, '#1f2f55', '#eef0f4');
      enseigne(S, '- BERNOLE - IMMOBILIER', 2.1 * k, 0.5, xd, 2.93, 0.18, '#1f2f55', '#ffffff');
      for (const [x, w] of [[xg, 1.95 * k], [xd, 1.8 * k]]) {
        A.box(w + 0.24, 2.55, 0.08, x, 1.3, 0.1, mat(nuit)); A.box(w, 2.3, 0.05, x, 1.3, 0.15, VITRE()); eclat(A, x, 1.3, w, 2.3, 0.178);
      }
      A.box(1.6 * k, 0.6, 0.02, xg, 0.35, 0.19, mat(0x6a6e74));
      for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) A.box(0.28, 0.2, 0.012, xg - 0.51 + i * 0.34, 0.85 + j * 0.3, 0.185, mat(0xf1f1ee));
      A.box(0.06, 2.3, 0.05, xd, 1.3, 0.2, mat(nuit)); for (const s of [-1, 1]) A.box(0.04, 0.5, 0.05, xd + s * 0.1, 1.2, 0.23, mat(0xc0c4c8));
      A.box(0.32, 2.75, 0.1, 0.08, 1.37, 0.12, mat(nuit)); A.box(0.16, 0.24, 0.05, 0.42, 1.25, 0.2, mat(0x3a3d42));
      A.box(1.9 * k, 0.1, 0.5, xd, 0.05, 0.35, mat(0x8a877f));
      pot(A, -W / 2 + 0.15, 0.35, 0.22, 0x8a877f);
    },
  },
  // ——— 39 : immeuble en pierre apparente, volets bruns, store rouge du Café des Sports (145256)
  39: {
    arete: 3,
    plan(A, S, W, D, o) {
      const { mat, corps, enseigne, VITRE, eclat, volet, lanterne } = o;
      const fond = mat(0xb9b2a2), egout = 10.7, faite = 13.4, bois = 0x6e3a2a, blanc = mat(0xe9e6dc);
      const pierres = [0xcfc8b8, 0xa9a292, 0xbdb4a0, 0x969083].map((c) => mat(c));
      corps(A, 0, W, egout, D, fond);
      toit(A, o, W, D, egout, faite, fond, mat(0x4d4a4b));
      for (let r = 0, y = 3.95; y < egout - 0.2; y += 0.27, r += 1) {
        for (let i = 0, x = -W / 2 + 0.22 + (r % 2) * 0.2; x < W / 2 - 0.18; x += 0.43, i += 1) A.box(0.3 + ((i + r) % 3) * 0.04, 0.2, 0.04, x, y, 0.025, pierres[(i * 7 + r * 5) % 4]);
      }
      for (const [y, c] of [[5.55, bois], [8.6, null]]) for (const x of [-1.65, 1.65]) {
        baie(A, o, x, y, 1.05, 1.65, bois, 0.02, false);
        A.box(1.5, 0.22, 0.12, x, y + 1.02, 0.08, blanc);
        if (c) for (const s of [-1, 1]) volet(A, x + s * 0.86, y, 0.55, 1.76, 0.12, c);
      }
      // store rouge, devanture et entrée
      A.box(W, 3.35, 0.12, 0, 1.67, 0.03, mat(0x5c3a28));
      A.box(0.55, 3.35, 0.16, -W / 2 + 0.28, 1.67, 0.06, mat(0xa9a292));
      A.quad([-W / 2 + 0.3, 3.65, 0.12], [W / 2, 3.65, 0.12], [W / 2, 3.05, 1.45], [-W / 2 + 0.3, 3.05, 1.45], mat(0xa8242c));
      A.box(W - 0.3, 0.34, 0.05, 0.15, 2.9, 1.45, mat(0xa8242c));
      enseigne(S, 'CAFÉ DES SPORTS', 3.3, 0.3, 0.2, 2.9, 1.49, '#a8242c', '#f4ece0');
      for (const [x, w] of [[-1.55, 2.0], [0.65, 1.9], [2.6, 1.2]]) {
        A.box(w, 2.35, 0.05, x, 1.25, 0.12, VITRE()); eclat(A, x, 1.25, w, 2.35, 0.148);
        for (const s of [-1, 0, 1]) A.box(0.07, 2.4, 0.05, x + (s * w) / 2, 1.25, 0.16, mat(0x3a241a));
      }
      // potences du store (les tables et les chaises de la terrasse sont des « objets » : au chef de zone)
      for (const x of [-1.5, 1.7]) { A.box(0.11, 2.6, 0.11, x, 1.3, 2.35, mat(0x8a2a22)); A.box(1.9, 0.09, 0.09, x, 2.62, 2.35, mat(0x8a2a22)); }
      lanterne(A, -W / 2 + 0.3, 6.6, 0.1);
    },
  },
};
