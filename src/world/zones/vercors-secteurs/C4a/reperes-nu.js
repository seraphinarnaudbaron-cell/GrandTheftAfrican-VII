// Bâtiments de nu (renfort de la zone C4a). Emprises : 553, 467, 501, 368. Seul nu écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489). Vus sur les captures du propriétaire (référence seulement) ; proportions estimées à l'œil, NON mesurées.
export default {
  // ——— La Taverne : enduit beige, chaînes d'angle claires, volets roses, deux balcons de fer à consoles, terrasse surélevée et escalier (145626, 145634, 145711)
  553: {
    arete: 3,
    plan(A, S, W, D, { mat, fenetre, corps, enseigne, VITRE, eclat, volet, lanterne, pot, cable }) {
      const enduit = mat(0xd9cfbc), pierre = mat(0xece7da), rose = 0xc58a80, fer = 0x34383c, vert = 0x2f4f46, bois = 0x6d6257, zinc = 0x9aa3a8;
      const egout = 10.5;
      corps(A, 0, W, egout, D, enduit);
      // toit à deux pans, faîte parallèle à la rue, avancée brune
      A.quad([-W / 2 - 0.4, egout, 0.7], [W / 2 + 0.4, egout, 0.7], [W / 2 + 0.4, 12.4, -D / 2], [-W / 2 - 0.4, 12.4, -D / 2], mat(0x50443e));
      A.quad([-W / 2 - 0.4, egout, -D - 0.4], [W / 2 + 0.4, egout, -D - 0.4], [W / 2 + 0.4, 12.4, -D / 2], [-W / 2 - 0.4, 12.4, -D / 2], mat(0x50443e));
      for (const s of [-1, 1]) A.tri([[s * W / 2, egout, 0], [s * W / 2, egout, -D], [s * W / 2, 12.4, -D / 2]], enduit);
      A.box(W + 0.8, 0.16, 0.7, 0, egout - 0.05, 0.35, mat(0x8a7260));
      // chaînes d'angle
      for (const s of [-1, 1]) for (let i = 0, y = 0.3; y < egout - 0.3; i += 1, y += 0.46) A.box(i % 2 ? 0.34 : 0.56, 0.4, 0.04, s * (W / 2 - (i % 2 ? 0.17 : 0.28)), y, 0.02, pierre);
      // porte-fenêtre de la terrasse : rideau de dentelle, volets roses
      const px = 0.3, pl = 1.5;
      A.box(pl + 0.14, 2.5, 0.06, px, 2.95, 0.02, mat(0x6b3f2c)); A.box(pl, 2.36, 0.05, px, 2.93, 0.06, VITRE()); eclat(A, px, 2.93, pl, 2.36, 0.09);
      A.box(pl * 0.46, 1.75, 0.02, px - pl * 0.25, 2.65, 0.1, mat(0xe9e6de));
      for (let y = 1.9; y < 3.4; y += 0.22) A.box(pl * 0.46, 0.015, 0.01, px - pl * 0.25, y, 0.115, mat(0xcfcabd));
      A.box(0.06, 2.36, 0.04, px, 2.93, 0.12, mat(0x6b3f2c)); A.box(pl, 0.06, 0.04, px, 3.62, 0.12, mat(0x6b3f2c));
      for (const c of [-1, 1]) volet(A, px + c * (pl / 2 + 0.33), 2.95, 0.54, 2.45, 0.08, rose);
      // étages : deux ouvertures par balcon, puis petites fenêtres sous le toit
      for (const y of [5.75, 8.4]) for (const x of [-2.0, 1.35]) {
        fenetre(A, x, y, 0.95, 1.95, 0); A.box(0.3, 1.8, 0.02, x + 0.24, y, 0.11, mat(0xe4ded2));
        for (const c of [-1, 1]) volet(A, x + c * 0.83, y, 0.48, 2.0, 0.08, rose);
      }
      for (const x of [-2.0, 1.35]) { fenetre(A, x, 9.98, 0.8, 0.75, 0); volet(A, x - 0.66, 9.98, 0.36, 0.8, 0.06, rose); }
      // balcons : dalle, garde-corps ouvragé (montants et losanges), consoles en S
      const garde = (x0, x1, y, z, couleur) => {
        for (const h of [0.08, 0.92, 1.02]) cable(A, [x0, y + h, z], [x1, y + h, z], h === 1.02 ? 0.035 : 0.018, couleur);
        const n = Math.round((x1 - x0) / 0.16);
        for (let i = 0; i <= n; i += 1) cable(A, [x0 + (i * (x1 - x0)) / n, y, z], [x0 + (i * (x1 - x0)) / n, y + 1.02, z], 0.012, couleur);
        const m = Math.max(1, Math.round((x1 - x0) / 0.8));
        for (let i = 0; i < m; i += 1) {
          const c = x0 + ((i + 0.5) * (x1 - x0)) / m;
          for (const s of [-1, 1]) { cable(A, [c, y + 0.14, z + 0.015], [c + s * 0.2, y + 0.5, z + 0.015], 0.014, couleur); cable(A, [c + s * 0.2, y + 0.5, z + 0.015], [c, y + 0.86, z + 0.015], 0.014, couleur); }
        }
      };
      for (const y of [4.55, 7.2]) {
        A.box(W - 0.3, 0.14, 0.95, 0, y, 0.47, mat(0xb9b2a4));
        garde(-W / 2 + 0.17, W / 2 - 0.17, y + 0.07, 0.92, fer);
        for (const x of [-2.9, -1.1, 0.7, 2.5]) for (const [a, b] of [[[0.04, -0.6], [0.3, -0.45]], [[0.3, -0.45], [0.32, -0.18]], [[0.32, -0.18], [0.75, -0.08]]]) cable(A, [x, y + a[1], a[0]], [x, y + b[1], b[0]], 0.032, fer);
      }
      // terrasse surélevée à droite, sur un mur clair avec l'enseigne et le disque de stationnement
      const tx0 = -0.9, tx1 = W / 2, tc = (tx0 + tx1) / 2, tl = tx1 - tx0;
      A.box(tl, 1.65, 1.5, tc, 0.82, 0.75, mat(0xd2cdc2)); A.box(tl + 0.1, 0.12, 1.6, tc, 1.68, 0.8, mat(0xa9a296));
      garde(tx0 + 0.05, tx1 - 0.05, 1.74, 1.55, vert);
      enseigne(S, "LA TAVERNE", 1.35, 0.4, tx1 - 0.85, 1.22, 1.52, "#4a2c1c", "#efe3c8");
      enseigne(S, "RESTAURANT · BAR", 1.35, 0.24, tx1 - 0.85, 0.9, 1.52, "#4a2c1c", "#efe3c8");
      enseigne(S, "P", 0.28, 0.28, 1.3, 2.35, 1.6, "#1f4fa3", "#ffffff");
      // escalier vers la gauche, rampe verte, palissade en bois, chaises empilées, bac
      for (let i = 0; i < 8; i += 1) A.box(0.3, 1.65 - i * 0.2, 1.1, tx0 - 0.15 - i * 0.3, (1.65 - i * 0.2) / 2, 0.6, mat(0xb4ada0));
      cable(A, [tx0, 2.75, 1.15], [tx0 - 2.3, 1.15, 1.15], 0.035, vert);
      for (let i = 0; i <= 10; i += 1) cable(A, [tx0 - i * 0.23, 1.65 - i * 0.16, 1.15], [tx0 - i * 0.23, 2.75 - i * 0.16, 1.15], 0.016, vert);
      for (let x = -W / 2; x < -W / 2 + 1.7; x += 0.17) A.box(0.13, 1.45, 0.05, x, 0.75, 1.65, mat(bois));
      for (const y of [0.35, 1.2]) A.box(1.75, 0.09, 0.04, -W / 2 + 0.78, y, 1.69, mat(0x574d44));
      for (let i = 0; i < 4; i += 1) A.box(0.55, 0.06, 0.55, -0.45, 0.45 + i * 0.13, 1.85, mat(0x2c5a44));
      A.box(0.55, 0.4, 0.45, 0.25, 0.2, 1.9, mat(0xd8d4c8)); pot(A, -1.3, 1.95, 0.35);
      // descente, lanterne et câbles
      cable(A, [W / 2 - 0.1, egout, 0.12], [W / 2 - 0.1, 0.1, 0.12], 0.055, zinc);
      lanterne(A, W / 2 - 0.45, 6.2, 0);
      cable(A, [-W / 2, 6.9, 0.08], [W / 2, 7.02, 0.08]);
    },
  },
  // ——— Crémerie du Vercors / La Maison de la Polaire : haut blanc à volets rouges, auvent d'ardoise, devantures en bois et deux stores clairs (145426, 145346, 145354)
  467: {
    arete: 4,
    plan(A, S, W, D, { THREE, mat, fenetre, corps, enseigne, VITRE, eclat, volet, pot, cable }) {
      const blanc = mat(0xeeebe4), tableau = mat(0xdcd8d0), rouge = 0x9e2b25, bois = mat(0x6f4326), joint = mat(0x4a2a17), ardoise = mat(0x4a4643), toile = mat(0xf2f0ea);
      const egout = 11.3;
      corps(A, 0, W, egout, D, blanc);
      A.box(W + 0.5, 0.18, 0.6, 0, egout + 0.05, 0.25, mat(0x6a5648));
      A.quad([-W / 2 - 0.3, egout, 0.5], [W / 2 + 0.3, egout, 0.5], [W / 2 + 0.3, 13.0, -D / 2], [-W / 2 - 0.3, 13.0, -D / 2], ardoise);
      A.quad([-W / 2 - 0.3, egout, -D - 0.3], [W / 2 + 0.3, egout, -D - 0.3], [W / 2 + 0.3, 13.0, -D / 2], [-W / 2 - 0.3, 13.0, -D / 2], ardoise);
      for (const s of [-1, 1]) A.tri([[s * W / 2, egout, 0], [s * W / 2, egout, -D], [s * W / 2, 13.0, -D / 2]], blanc);
      // étages : quatre fenêtres par rangée, volets roulants rouges ; au premier, la troisième est ouverte, la quatrième porte une affichette
      const xs = [-0.26, -0.11, 0.11, 0.26].map((k) => k * W);
      for (const [r, y] of [5.0, 7.55, 9.9].entries()) for (const [i, x] of xs.entries()) {
        A.box(1.14, 1.44, 0.04, x, y, 0.01, tableau);
        if (r === 0 && i === 2) { fenetre(A, x, y, 0.92, 1.22, 0); volet(A, x + 0.42, y, 0.16, 1.24, 0.14, rouge); continue; }
        A.box(0.94, 1.24, 0.06, x, y, 0.05, mat(rouge));
        for (let dy = -0.54; dy < 0.6; dy += 0.12) A.box(0.94, 0.018, 0.012, x, y + dy, 0.085, mat(0x74201b));
      }
      enseigne(S, "À VENDRE", 0.55, 0.3, xs[3], 4.8, 0.1, "#f4f2ec", "#8a1f1a");
      // rez-de-chaussée en bois à lames verticales
      A.box(W, 3.0, 0.1, 0, 1.5, 0.03, bois);
      for (let x = -W / 2 + 0.2; x < W / 2; x += 0.2) A.box(0.015, 3.0, 0.012, x, 1.5, 0.085, joint);
      // auvent d'ardoise sur toute la largeur et petit pignon au-dessus de l'entrée
      A.quad([-W / 2 - 0.25, 3.0, 0.95], [W / 2 + 0.25, 3.0, 0.95], [W / 2 + 0.25, 3.8, 0.02], [-W / 2 - 0.25, 3.8, 0.02], ardoise);
      for (let y = 3.12; y < 3.75; y += 0.14) A.box(W + 0.45, 0.02, 0.025, 0, y, 0.02 + (3.8 - y) * 1.16, mat(0x34312f));
      A.box(W + 0.5, 0.09, 0.08, 0, 2.98, 0.96, joint);
      const ex = -0.02 * W;
      A.tri([[ex - 0.85, 3.05, 1.05], [ex + 0.85, 3.05, 1.05], [ex, 4.05, 1.05]], bois);
      for (const s of [-1, 1]) { A.quad([ex + s * 1.05, 2.98, 1.15], [ex, 4.2, 1.15], [ex, 4.2, 0.02], [ex + s * 1.05, 2.98, 0.02], ardoise); cable(A, [ex + s * 1.05, 2.98, 1.16], [ex, 4.2, 1.16], 0.04, 0x4a2a17); }
      // entrée : porte en retrait, encadrement, petits volets rabattables
      A.box(1.15, 2.6, 0.04, ex, 1.3, 0.1, mat(0x1f1712)); A.box(0.5, 2.45, 0.05, ex + 0.22, 1.25, 0.14, mat(0x553019));
      for (const s of [-1, 1]) A.box(0.14, 2.75, 0.14, ex + s * 0.66, 1.37, 0.14, joint);
      for (const x of [ex + 0.95, ex + 1.45]) A.add(new THREE.BoxGeometry(0.5, 0.04, 0.26), bois, x, 1.55, 0.2, 0, 0.5);
      enseigne(S, "MIELS du Vercors", 0.7, 0.3, ex - 1.05, 1.85, 0.11, "#3f2414", "#f0e6d2");
      // crémerie : vitrine, store, étals chargés
      const cx = -0.28 * W, cl = 0.34 * W;
      A.box(cl, 1.9, 0.06, cx, 1.35, 0.09, VITRE()); eclat(A, cx, 1.35, cl, 1.9, 0.123);
      for (const dx of [-cl / 2, -cl / 6, cl / 6, cl / 2]) A.box(0.07, 1.9, 0.07, cx + dx, 1.35, 0.13, joint);
      enseigne(S, "FROMAGERIE", 1.9, 0.24, cx, 2.82, 0.11, "#6f4326", "#f0e6d2");
      for (const [x, l, texte] of [[cx - 0.1, 0.47 * W, "CRÉMERIE DU VERCORS"], [0.3 * W, 0.37 * W, "LA MAISON DE LA POLAIRE"]]) {
        A.quad([x - l / 2, 2.55, 1.45], [x + l / 2, 2.55, 1.45], [x + l / 2, 2.85, 0.1], [x - l / 2, 2.85, 0.1], toile);
        A.box(l, 0.34, 0.04, x, 2.38, 1.45, toile);
        enseigne(S, texte, l - 0.15, 0.3, x, 2.38, 1.48, "#f2f0ea", "#33291f");
      }
      for (const [x, z] of [[-0.4 * W, 0.75], [-0.25 * W, 1.0], [-0.13 * W, 1.0]]) {
        A.box(1.0, 0.06, 0.55, x, 0.78, z, mat(x < -0.3 * W ? 0x8a5a34 : 0xe6e4de));
        for (const s of [-1, 1]) cable(A, [x + s * 0.42, 0, z], [x - s * 0.42, 0.76, z], 0.018, 0xd0ceca);
        for (let i = 0; i < 9; i += 1) A.add(new THREE.CylinderGeometry(0.05, 0.06, 0.1 + (i % 3) * 0.07, 8), mat([0xd9b24c, 0x8e3b32, 0xe8e4da, 0x4a6b3a][i % 4]), x - 0.4 + i * 0.1, 0.88 + (i % 3) * 0.035, z + (i % 2) * 0.12 - 0.06);
      }
      // à droite : boutique de bois, porte et volets
      A.box(1.0, 2.2, 0.06, 0.36 * W, 1.1, 0.1, mat(0x57331d)); A.box(0.55, 0.9, 0.04, 0.24 * W, 1.6, 0.11, VITRE());
      enseigne(S, "17", 0.2, 0.14, ex, 2.82, 0.14, "#f2efe6", "#222222");
      pot(A, 0.46 * W, 0.5, 0.35);
    },
  },
  // ——— Le Daim Bleu : colombages sombres sur fond blanc, deux balcons de bois blanc, grand toit débordant, tabac et maroquinerie (145531, 145539, 145448)
  501: {
    arete: 5,
    plan(A, S, W, D, { THREE, mat, fenetre, corps, enseigne, VITRE, eclat, pot, cable }) {
      const blanc = mat(0xecebe6), poutre = mat(0x2f3034), toit = mat(0x3b3d42), balconBlanc = mat(0xd9d8d2), rouge = mat(0x7a2f28), turquoise = mat(0x4f9a96);
      const egout = 9.0, faite = 11.2, deb = 0.8;
      corps(A, 0, W, egout, D, blanc);
      // pignon sur rue : deux grands pans débordants
      for (const z of [0, -D]) A.tri([[-W / 2, egout, z], [W / 2, egout, z], [0, faite, z]], blanc);
      const by = egout - deb * (faite - egout) / (W / 2);
      for (const s of [-1, 1]) {
        const bx = s * (W / 2 + deb);
        A.quad([bx, by + 0.14, 0.95], [0, faite + 0.22, 0.95], [0, faite + 0.22, -D - 0.4], [bx, by + 0.14, -D - 0.4], toit);
        cable(A, [bx, by + 0.02, 0.95], [0, faite + 0.1, 0.95], 0.07, 0x2f3034);
        for (const t of [0.15, 0.55]) cable(A, [s * W / 2 * (1 - t), egout + t * (faite - egout) - 0.6, 0.05], [s * W / 2 * (1 - t), egout + t * (faite - egout), 0.9], 0.06, 0x2f3034);
      }
      // colombages : lisses, poteaux et écharpes
      for (const y of [3.45, 6.05, 6.3, 8.85]) A.box(W, 0.14, 0.05, 0, y, 0.03, poutre);
      for (let i = 0; i <= 8; i += 1) A.box(0.13, 5.45, 0.05, -W / 2 + 0.07 + (i * (W - 0.14)) / 8, 6.18, 0.03, poutre);
      for (const s of [-1, 1]) for (const [y0, y1] of [[3.5, 6.0], [6.35, 8.8]]) cable(A, [s * (W / 2 - 0.1), y0, 0.05], [s * (W / 2 - 1.2), y1, 0.05], 0.06, 0x2f3034);
      for (const x of [-1.2, 0, 1.2]) cable(A, [x, egout, 0.05], [x, egout + (faite - egout) * (1 - Math.abs(x) / (W / 2)) - 0.15, 0.05], 0.06, 0x2f3034);
      // fenêtres à petits carreaux
      const croisee = (x, y, w, h) => { fenetre(A, x, y, w, h, 0); A.box(w, 0.04, 0.04, x, y + h * 0.18, 0.13, blanc); A.box(w, 0.04, 0.04, x, y - h * 0.18, 0.13, blanc); };
      for (const x of [-0.33 * W, -0.11 * W, 0.11 * W, 0.33 * W]) croisee(x, 4.95, 0.95, 1.35);
      for (const x of [-0.14 * W, 0.14 * W]) croisee(x, 7.5, 0.95, 1.25);
      for (const x of [-0.37 * W, 0.37 * W]) croisee(x, 7.45, 0.7, 1.0);
      // balcons de bois blanc à planches découpées, ornements rouges et verts
      for (const [y, l, x] of [[3.45, W + 0.1, 0], [6.2, 0.56 * W, 0]]) {
        A.box(l, 0.16, 0.85, x, y, 0.42, balconBlanc); A.box(l, 0.1, 0.14, x, y + 0.98, 0.82, balconBlanc); A.box(l, 0.07, 0.08, x, y + 0.2, 0.82, balconBlanc);
        for (let px = -l / 2 + 0.1; px < l / 2; px += 0.2) { A.box(0.11, 0.8, 0.05, x + px, y + 0.55, 0.82, balconBlanc); A.box(0.17, 0.2, 0.052, x + px, y + 0.55, 0.822, balconBlanc); }
        for (const s of [-1, 1]) A.box(0.1, 1.0, 0.85, x + s * l / 2, y + 0.5, 0.42, balconBlanc);
      }
      for (const x of [-0.36 * W, -0.12 * W, 0.12 * W, 0.36 * W]) { A.add(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 6), rouge, x, 4.0, 0.87, 0, Math.PI / 2); A.box(0.3, 0.07, 0.04, x, 3.78, 0.87, mat(0x3f6b4a)); }
      // rez-de-chaussée : porte cintrée en bois, fenêtre, bandeau orangé, stores turquoise, vitrine garnie
      const porte = -0.39 * W;
      A.box(1.15, 2.05, 0.08, porte, 1.02, 0.03, mat(0xcfc9bb)); A.add(new THREE.CylinderGeometry(0.575, 0.575, 0.08, 16, 1, false, Math.PI / 2, Math.PI), mat(0xcfc9bb), porte, 2.05, 0.03, 0, Math.PI / 2);
      A.box(0.9, 2.0, 0.1, porte, 1.0, 0.07, mat(0x7a4a2a)); A.add(new THREE.CylinderGeometry(0.45, 0.45, 0.1, 16, 1, false, Math.PI / 2, Math.PI), mat(0x7a4a2a), porte, 2.0, 0.07, 0, Math.PI / 2);
      A.box(0.07, 0.07, 0.06, porte + 0.28, 1.05, 0.15, mat(0xc9a43a));
      croisee(-0.22 * W, 1.6, 0.9, 1.4);
      enseigne(S, "Le Daim Bleu    TABAC", 0.58 * W, 0.48, 0.14 * W, 3.0, 0.08, "#c8713a", "#1d3f8f");
      const vx = 0.14 * W, vl = 0.46 * W;
      A.box(vl, 2.0, 0.06, vx, 1.2, 0.05, VITRE()); eclat(A, vx, 1.2, vl, 2.0, 0.083);
      for (const dx of [-vl / 2, -vl / 6, vl / 6, vl / 2]) A.box(0.08, 2.0, 0.08, vx + dx, 1.2, 0.09, turquoise);
      for (let i = 0; i < 14; i += 1) A.box(0.2, 0.18 + (i % 3) * 0.06, 0.12, vx - vl / 2 + 0.25 + i * (vl - 0.5) / 13, 0.55 + (i % 2) * 0.38, 0.14, mat([0x7a3d2a, 0x3a3a3f, 0xc9b98e, 0x355f7a][i % 4]));
      for (const [x, l, texte] of [[vx, vl + 0.3, "MAROQUINERIE  CADEAUX"], [0.44 * W, 0.2 * W, "PAPETERIE"]]) {
        A.quad([x - l / 2, 2.35, 1.2], [x + l / 2, 2.35, 1.2], [x + l / 2, 2.78, 0.1], [x - l / 2, 2.78, 0.1], turquoise);
        A.box(l, 0.28, 0.04, x, 2.2, 1.2, turquoise);
        enseigne(S, texte, l - 0.2, 0.24, x, 2.2, 1.23, "#4f9a96", "#ffffff");
      }
      enseigne(S, "TABAC", 0.75, 0.28, W / 2 - 0.15, 3.9, 0.98, "#b7261b", "#ffffff");
      A.box(0.45, 0.9, 0.35, 0.3 * W, 0.45, 0.75, mat(0x8d857a));
      A.box(0.55, 0.85, 0.06, -0.3 * W, 0.45, 1.0, mat(0xf0eee8)); pot(A, -0.49 * W, 0.45, 0.4);
    },
  },
  // ——— Sport Vercors : mur de pierres apparentes, vitrine à cadre rouge, porte à grille, enseignes noires (145656, 145648)
  // Au-dessus du premier étage : non visible sur les captures ; le toit est posé juste au-dessus de la fenêtre.
  368: {
    arete: 1,
    plan(A, S, W, D, { mat, fenetre, corps, enseigne, VITRE, eclat, lanterne, cable }) {
      const joint = mat(0xc9c0ae), rouge = mat(0x8e2a27), noir = "#1d1d20", fer = 0x4a4d50;
      const egout = 6.2;
      corps(A, 0, W, egout, D, joint);
      // pierres : tirage fixe (mêmes pierres à chaque partie), trois teintes, hors des ouvertures
      let g = 368; const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
      const teintes = [mat(0xd8d2c4), mat(0xbdb4a2), mat(0xe6e1d5)];
      const trou = (x, y) => (y < 2.75 && x > -W / 2 + 0.3 && x < -W / 2 + 4.9) || (y < 2.8 && x > 1.35 && x < 3.55) || (Math.abs(x - 2.6) < 1.0 && Math.abs(y - 4.6) < 0.9);
      for (let y = 0.14; y < egout - 0.15; y += 0.24) for (let x = -W / 2 + 0.05 + h() * 0.2; x < W / 2 - 0.1;) {
        const l = 0.18 + h() * 0.28, cx = x + l / 2;
        if (cx + l / 2 < W / 2 && !trou(cx, y)) A.box(l, 0.17 + h() * 0.06, 0.05 + h() * 0.05, cx, y + (h() - 0.5) * 0.05, 0.02, teintes[Math.floor(h() * 3)]);
        x += l + 0.04;
      }
      // toit
      A.quad([-W / 2 - 0.3, egout, 0.6], [W / 2 + 0.3, egout, 0.6], [W / 2 + 0.3, 8.6, -D / 2], [-W / 2 - 0.3, 8.6, -D / 2], mat(0x4b4f55));
      A.quad([-W / 2 - 0.3, egout, -D - 0.3], [W / 2 + 0.3, egout, -D - 0.3], [W / 2 + 0.3, 8.6, -D / 2], [-W / 2 - 0.3, 8.6, -D / 2], mat(0x4b4f55));
      for (const s of [-1, 1]) A.tri([[s * W / 2, egout, 0], [s * W / 2, egout, -D], [s * W / 2, 8.6, -D / 2]], joint);
      A.box(W + 0.5, 0.18, 0.55, 0, egout, 0.3, mat(0x6b4632));
      // fenêtre à encadrement blanc, rideaux, petites attaches sous l'appui
      A.box(1.75, 1.6, 0.1, 2.6, 4.6, 0.04, mat(0xf0ede4)); fenetre(A, 2.6, 4.6, 1.35, 1.2, 0.03);
      for (const s of [-1, 1]) A.box(0.4, 1.1, 0.02, 2.6 + s * 0.42, 4.6, 0.14, mat(0xe9e6dc));
      for (const dx of [-0.6, -0.2, 0.2, 0.6]) A.box(0.12, 0.2, 0.14, 2.6 + dx, 3.7, 0.12, mat(0xf4f2ec));
      // vitrine vélo : cadre rouge, linteau de bois, vélo en silhouette
      const vx = -W / 2 + 2.6;
      A.box(4.5, 2.45, 0.08, vx, 1.22, 0.03, rouge); A.box(4.15, 2.1, 0.05, vx, 1.2, 0.08, VITRE()); eclat(A, vx, 1.2, 4.15, 2.1, 0.11);
      A.box(4.9, 0.16, 0.14, vx, 3.1, 0.07, mat(0x8a6a4a));
      enseigne(S, "RELAIS  mondovélo", 4.7, 0.55, vx, 2.72, 0.17, noir, "#ffffff");
      const roue = (x) => { for (let i = 0; i < 16; i += 1) { const a = (i / 16) * Math.PI * 2, b = ((i + 1) / 16) * Math.PI * 2; cable(A, [x + 0.38 * Math.cos(a), 0.62 + 0.38 * Math.sin(a), 0.16], [x + 0.38 * Math.cos(b), 0.62 + 0.38 * Math.sin(b), 0.16], 0.035, 0x222222); } };
      roue(vx - 0.75); roue(vx + 0.75);
      for (const [a, b] of [[[-0.75, 0.62], [-0.05, 0.6]], [[-0.05, 0.6], [-0.3, 1.2]], [[-0.3, 1.2], [-0.75, 0.62]], [[-0.3, 1.2], [0.5, 1.22]], [[0.5, 1.22], [-0.05, 0.6]], [[0.5, 1.22], [0.75, 0.62]], [[0.5, 1.22], [0.55, 1.45]], [[-0.3, 1.2], [-0.38, 1.36]]])
        cable(A, [vx + a[0], a[1], 0.17], [vx + b[0], b[1], 0.17], 0.028, 0x3fb3a3);
      // porte en retrait à grille en losanges, boîte aux lettres, seuil et grille au sol
      const px = 2.45;
      A.box(2.05, 2.6, 0.08, px, 1.3, 0.03, rouge); A.box(1.2, 2.3, 0.05, px - 0.25, 1.15, 0.09, mat(0x26211f));
      for (let i = -6; i <= 6; i += 1) for (const c of [-1, 1]) {
        const x0 = i * 0.2, t0 = Math.max(0, (c > 0 ? -0.58 - x0 : x0 - 0.58) / 1.1), t1 = Math.min(1, (c > 0 ? 0.58 - x0 : x0 + 0.58) / 1.1);
        if (t1 > t0) cable(A, [px - 0.25 + x0 + c * 1.1 * t0, 0.15 + 2.1 * t0, 0.13], [px - 0.25 + x0 + c * 1.1 * t1, 0.15 + 2.1 * t1, 0.13], 0.01, 0x9ba0a4);
      }
      A.box(0.26, 0.34, 0.08, px + 0.7, 1.35, 0.11, mat(0xe8e6e0));
      enseigne(S, "SPORTVERCORS", 2.4, 0.34, px, 2.78, 0.12, noir, "#ffffff");
      A.box(1.4, 0.1, 0.5, px - 0.25, 0.05, 0.3, mat(0x8d857a)); A.box(0.9, 0.02, 0.5, px - 0.25, 0.02, 0.85, mat(0x2b2b2e));
      // panneau vertical à gauche de la porte
      A.box(0.72, 2.3, 0.08, 1.0, 1.25, 0.1, mat(0x2a2a2e));
      for (const [texte, y, ht] of [["SPORT", 2.15, 0.24], ["VERCORS", 1.85, 0.24], ["LOCATION VÉLO", 1.45, 0.16], ["OUVERT 7/7", 1.2, 0.16], ["VTT ÉLECTRIQUE", 0.95, 0.14]]) enseigne(S, texte, 0.66, ht, 1.0, y, 0.15, "#2a2a2e", "#ffffff");
      lanterne(A, W / 2 - 0.3, 5.3, 0);
      cable(A, [-W / 2, 3.45, 0.14], [W / 2, 3.55, 0.14]);
    },
  },
};
