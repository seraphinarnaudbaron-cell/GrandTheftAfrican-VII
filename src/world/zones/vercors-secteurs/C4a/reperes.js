// Bâtiments repères de la zone de Vo (voir claude/vercors-zones/C4a.md). Seul Vo écrit ce fichier. Aucun import : les outils arrivent en paramètre.
// Clé = numéro de l'emprise dans villard-5m.bati.json : { arete, largeur?, profMax?, plan(A, S, W, D, O) { … } }
export default {
  // ——— « Beau Site » (témoin du chef) : pignon blanc à débord de bois, volets bruns, agence verte à gauche, porte, boutique à grille à droite
  489: {
    arete: 3,
    plan(A, S, W, D, { THREE, mat, fenetre, corps, enseigne, VITRE, eclat, volet, lanterne, pot, cable }) {
      const blanc = mat(0xf0ede4), bois = mat(0x7a4a2a), tuile = mat(0x5a4a44), vert = mat(0x2f6b4f), fer = mat(0x4a4d50);
      const k = W / 10.8, egout = 7.0, faite = 10.3, deb = 0.55;
      corps(A, 0, W, egout, D, blanc);
      A.tri([[-W / 2, egout, 0], [W / 2, egout, 0], [0, faite, 0]], blanc);
      A.tri([[W / 2, egout, -D], [-W / 2, egout, -D], [0, faite, -D]], blanc);
      const by = egout - deb * (faite - egout) / (W / 2);
      for (const s of [-1, 1]) {
        const bx = s * (W / 2 + deb);
        A.quad([bx, by + 0.12, 0.8], [0, faite + 0.2, 0.8], [0, faite + 0.2, -D - 0.3], [bx, by + 0.12, -D - 0.3], tuile);
        A.quad([bx, by, 0.8], [0, faite + 0.08, 0.8], [0, faite + 0.08, 0], [bx, by, 0], bois);
        for (const t of [0.12, 0.6]) A.box(0.16, 0.34, 0.7, s * W / 2 * (1 - t), egout + t * (faite - egout) - 0.2, 0.35, bois);
      }
      A.box(0.16, 0.6, 0.7, 0, faite - 0.3, 0.35, bois);
      const pierre = mat(0xd5cfc2), cadre = mat(0xf7f5ef), sombre = mat(0x3a2a20);
      for (const x of [-2.9 * k, -0.2 * k, 2.7 * k]) {
        // étage du haut : volets fermés ; étage du milieu : fenêtres à petits bois, volets ouverts, rideau
        fenetre(A, x, 6.75, 0.85, 1.32, 0);
        for (const c of [-1, 1]) volet(A, x + c * 0.215, 6.75, 0.42, 1.34, 0.17);
        fenetre(A, x, 4.3, 0.9, 1.5, 0);
        for (const c of [-1, 1]) volet(A, x + c * 0.77, 4.3, 0.5, 1.56, 0.08);
        A.box(0.9, 0.05, 0.03, x, 4.55, 0.14, cadre);
        A.box(0.3, 1.36, 0.02, x + 0.22, 4.3, 0.105, mat(0xe8e2d4));
        for (const y of [6.02, 3.47]) A.box(1.2, 0.09, 0.22, x, y, 0.12, pierre);
      }
      // gouttière en zinc, descente, câbles, lanterne, ancienne corniche
      const zinc = mat(0x9aa3a8);
      A.box(W - 0.4, 0.05, 0.05, 0, 7.85, 0.04, pierre);
      cable(A, [W / 2 - 0.12, 6.9, 0.1], [W / 2 - 0.12, 0.1, 0.1], 0.05, 0x9aa3a8);
      for (const c of [-1, 1]) cable(A, [c * (W / 2 + deb), by + 0.08, 0.8], [c * (W / 2 + deb), by + 0.08, -D * 0.5], 0.07, 0x9aa3a8);
      cable(A, [-W / 2, 5.85, 0.09], [W / 2, 6.0, 0.09]); cable(A, [-W / 2, 3.55, 0.09], [-0.9 * k, 3.7, 0.09]);
      lanterne(A, W / 2 - 0.55, 6.15, 0);
      A.box(0.22, 0.3, 0.08, W / 2 - 0.55, 4.9, 0.05, zinc);
      enseigne(S, "· BEAU   SITE ·", 4.4, 0.45, 0, 5.62, 0.06, "#f0ede4", "#9a958a");
      // agence (devanture verte) : corniche, vitrine avec affiches, porte vitrée, ballons, médaillon
      const creme = "#e6dcc0";
      A.box(4.0 * k, 3.3, 0.16, -3.25 * k, 1.65, 0.06, vert);
      A.box(4.15 * k, 0.14, 0.34, -3.25 * k, 3.33, 0.15, mat(0x25563f));
      A.box(2.4 * k, 2.3, 0.08, -3.05 * k, 1.2, 0.17, VITRE());
      eclat(A, -3.05 * k, 1.2, 2.4 * k, 2.3, 0.213);
      for (const x of [-4.25, -3.05, -2.45, -1.85]) A.box(0.07, 2.3, 0.06, x * k, 1.2, 0.23, fer);
      A.box(2.4 * k, 0.07, 0.06, -3.05 * k, 2.32, 0.23, fer); A.box(2.4 * k, 0.2, 0.06, -3.05 * k, 0.12, 0.23, fer);
      for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2; j += 1) {
        const x = (-3.95 + j * 0.52) * k, y = 0.6 + i * 0.42;
        A.box(0.4, 0.3, 0.015, x, y, 0.22, mat(0xf4f1ea)); A.box(0.34, 0.15, 0.016, x, y + 0.05, 0.224, mat([0x6f93a8, 0xa98d6b, 0x7d9a6a, 0x9a6f6f][(i + j) % 4]));
      }
      for (const x of [-2.55, -2.35]) A.box(0.035, 0.42, 0.04, x * k, 1.15, 0.27, zinc);
      for (const [dx, dy] of [[0, 0], [0.16, 0.1], [0.05, 0.2], [-0.1, 0.13]]) A.add(new THREE.SphereGeometry(0.1, 8, 6), mat(0xc4232b, { roughness: 0.3 }), -4.0 * k + dx, 2.05 + dy, 0.33);
      enseigne(S, "PC IMMO", 2.6, 0.55, -3.25 * k, 2.92, 0.16, "#2f6b4f", creme);
      enseigne(S, "ACHAT · VENTE · LOCATION · SYNDIC", 3.0, 0.2, -2.75 * k, 2.52, 0.245, "#2f6b4f", creme);
      pot(A, -1.6 * k, 0.45, 0.55, 0x55585c); pot(A, -1.2 * k, 0.45, 0.42, 0x55585c, 0x6d7f45);
      // porte en bois : encadrement de pierre, imposte, panneaux, poignée, seuil, numéro
      const porte = -0.2 * k;
      A.box(1.36, 2.56, 0.08, porte, 1.28, 0.02, pierre);
      A.box(1.1, 2.4, 0.12, porte, 1.2, 0.05, bois);
      A.add(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 20, 1, false, Math.PI / 2, Math.PI), VITRE(), porte, 1.9, 0.12, 0, Math.PI / 2);
      for (const a of [-0.8, 0, 0.8]) A.add(new THREE.BoxGeometry(0.025, 0.36, 0.02), bois, porte - Math.sin(a) * 0.18, 1.9 + Math.cos(a) * 0.18, 0.16, 0, 0, a);
      for (const c of [-0.24, 0.24]) for (const [y, h] of [[1.38, 0.62], [0.55, 0.7]]) { A.box(0.36, h, 0.03, porte + c, y, 0.12, sombre); A.box(0.27, h - 0.1, 0.04, porte + c, y, 0.13, bois); }
      A.box(0.07, 0.07, 0.07, porte + 0.4, 1.05, 0.16, mat(0xc9a43a, { metalness: 0.6 }));
      A.box(1.5, 0.12, 0.45, porte, 0.06, 0.25, pierre); A.box(1.1, 0.02, 0.6, porte, 0.02, 0.8, mat(0x4b3a30));
      A.box(0.26, 0.18, 0.03, porte, 2.74, 0.05, mat(0xc9a43a));
      // boutique de cadeaux : bandeau à trois lampes, store roulé, grille à croisillons, vitrines garnies, jardinières
      const bx = 2.8 * k;
      A.box(4.7 * k, 0.66, 0.1, bx, 2.95, 0.06, mat(0x8d8588));
      enseigne(S, "Cadeaux · Artisanat", 4.4 * k, 0.5, bx, 2.95, 0.12, "#8d8588", "#ffffff");
      for (const x of [1.0, 2.8, 4.6]) { A.box(0.04, 0.04, 0.36, x * k, 3.42, 0.18, fer); A.add(new THREE.CylinderGeometry(0.05, 0.11, 0.14, 10), zinc, x * k, 3.36, 0.36); }
      cable(A, [bx - 2.3 * k, 2.52, 0.2], [bx + 2.3 * k, 2.52, 0.2], 0.08, 0xd8d4cc);
      A.box(2.4 * k, 2.3, 0.06, bx, 1.15, 0.04, mat(0x2b2b2e));
      for (let i = -12; i <= 12; i += 2) for (const c of [-1, 1]) {
        const x0 = i * 0.1 * k, x1 = x0 + c * 1.0, t0 = Math.max(0, c > 0 ? -1.2 * k - x0 : x0 - 1.2 * k), t1 = Math.min(1, c > 0 ? 1.2 * k - x0 : x0 + 1.2 * k);
        if (t1 > t0) cable(A, [bx + x0 + c * t0, 0.55 + 1.7 * t0, 0.1], [bx + x0 + c * t1, 0.55 + 1.7 * t1, 0.1], 0.009, 0x9ba0a4);
      }
      for (let y = 0.1; y < 0.55; y += 0.11) A.box(2.4 * k, 0.085, 0.05, bx, y, 0.1, zinc);
      A.box(0.36, 0.5, 0.02, bx + 0.45, 1.35, 0.13, mat(0xf4f1ea));
      for (const x of [1.05, 4.6]) {
        A.box(0.85, 1.35, 0.18, x * k, 1.5, 0.08, fer); A.box(0.68, 1.15, 0.05, x * k, 1.5, 0.17, VITRE()); eclat(A, x * k, 1.5, 0.68, 1.15, 0.2);
        for (const [i, y] of [1.15, 1.55, 1.95].entries()) {
          A.box(0.66, 0.025, 0.08, x * k, y - 0.1, 0.22, zinc);
          for (const [j, dx] of [-0.2, 0.02, 0.22].entries()) A.add(new THREE.CylinderGeometry(0.05, 0.07, 0.1 + ((i + j) % 3) * 0.05, 8), mat([0xc7603f, 0x4f7f9d, 0xd9b24c, 0xe8e4da][(i * 2 + j) % 4]), x * k + dx, y, 0.22);
        }
        A.add(new THREE.ConeGeometry(0.62, 0.22, 4), zinc, x * k, 2.29, 0.12, Math.PI / 4);
        A.box(0.8, 0.42, 0.4, x * k, 0.21, 0.3, mat(0x8a8d90));
        for (const dx of [-0.24, 0, 0.24]) A.add(new THREE.IcosahedronGeometry(0.16, 1), mat(0x4a7a3a), x * k + dx, 0.5, 0.3);
      }
    },
  },
  // ——— « La Bergerie » (photos 145419, 145403) : rez en pierre, enseigne cintrée, porte et fenêtres en bois, bûches ; étages crème à volets brun-rouge
  496: {
    arete: 1,
    plan(A, S, W, D, { THREE, mat, fenetre, corps, enseigne, VITRE, volet, lanterne, pot, cable }) {
      const creme = mat(0xe6dccb), pierre = mat(0xb4a48d), taille = mat(0xd8cfbd), bois = mat(0x7a4f2c), brun = mat(0x5a3830), ardoise = mat(0x55565a), zinc = mat(0x9aa3a8);
      const egout = 11.4, x0 = -W / 2 + 3.9;
      corps(A, 0, W, egout, D, creme);
      A.quad([-W / 2 - 0.2, egout, 0.45], [W / 2 + 0.2, egout, 0.45], [W / 2 + 0.2, egout + 2.4, -D / 2], [-W / 2 - 0.2, egout + 2.4, -D / 2], ardoise);
      A.quad([W / 2 + 0.2, egout, -D - 0.45], [-W / 2 - 0.2, egout, -D - 0.45], [-W / 2 - 0.2, egout + 2.4, -D / 2], [W / 2 + 0.2, egout + 2.4, -D / 2], ardoise);
      for (const sx of [-W / 2, W / 2]) A.tri([[sx, egout, 0], [sx, egout + 2.4, -D / 2], [sx, egout, -D]], creme);
      // rez-de-chaussée en pierres apparentes
      A.box(W, 3.5, 0.08, 0, 1.75, 0.02, pierre);
      for (let j = 0; j < 9; j += 1) for (let x = -W / 2 + 0.3 + (j % 2) * 0.25; x < W / 2 - 0.2; x += 0.55)
        A.box(0.3 + ((j + Math.round(x * 3) + 90) % 3) * 0.06, 0.2, 0.03, x, 0.25 + j * 0.38, 0.07, (j + Math.round(x * 2) + 90) % 3 ? taille : mat(0x93846f));
      // étages : fenêtres, volets ouverts, appuis
      for (let x = -W / 2 + 1.5; x < W / 2 - 1; x += 2.8) for (const y of [4.9, 7.5, 10.0]) {
        fenetre(A, x, y, 0.95, 1.5, 0);
        for (const c of [-1, 1]) volet(A, x + c * 0.8, y, 0.5, 1.56, 0.08);
        A.box(1.2, 0.09, 0.22, x, y - 0.82, 0.12, taille);
      }
      // enseigne cintrée et bandeau
      A.add(new THREE.CylinderGeometry(1.35, 1.35, 0.08, 24, 1, false, Math.PI / 2, Math.PI), brun, x0, 3.3, 0.14, 0, Math.PI / 2);
      A.box(6.4, 0.5, 0.1, x0, 3.05, 0.12, brun);
      enseigne(S, "La Bergerie", 1.7, 0.36, x0, 4.2, 0.2, "#5a3830", "#f4eee2");
      enseigne(S, "RESTAURANT", 2.2, 0.36, x0, 3.77, 0.2, "#5a3830", "#ffffff");
      enseigne(S, "MONTAGNARD", 2.4, 0.36, x0, 3.38, 0.2, "#5a3830", "#ffffff");
      enseigne(S, "Crêperie", 1.7, 0.4, x0 - 2.3, 3.05, 0.2, "#5a3830", "#f4eee2");
      enseigne(S, "Pizzeria", 1.5, 0.4, x0 + 2.4, 3.05, 0.2, "#5a3830", "#f4eee2");
      // devanture : deux fenêtres à croisillons, deux portes, menus, seuils
      for (const dx of [-1.9, 0.35]) {
        const x = x0 + dx;
        A.box(1.2, 1.7, 0.1, x, 1.75, 0.1, bois); A.box(1.0, 1.45, 0.04, x, 1.78, 0.17, VITRE());
        A.box(0.06, 1.45, 0.04, x, 1.78, 0.2, bois); A.box(1.0, 0.06, 0.04, x, 2.0, 0.2, bois);
        A.box(1.35, 0.1, 0.24, x, 0.88, 0.16, bois);
        A.box(0.36, 0.3, 0.01, x - 0.22, 1.6, 0.2, mat(0xf4f1ea));
      }
      for (const dx of [-0.75, 1.55]) {
        const x = x0 + dx;
        A.box(0.95, 2.35, 0.1, x, 1.18, 0.1, bois); A.box(0.6, 0.75, 0.04, x, 1.75, 0.16, VITRE());
        A.box(0.66, 0.7, 0.03, x, 0.65, 0.16, brun); A.box(0.07, 0.07, 0.07, x + 0.34, 1.1, 0.19, zinc);
        A.box(1.15, 0.12, 0.4, x, 0.06, 0.25, taille);
      }
      for (const dx of [-2.9, 0.98, 2.35]) { A.box(0.4, 1.0, 0.05, x0 + dx, 1.55, 0.14, brun); A.box(0.3, 0.7, 0.01, x0 + dx, 1.55, 0.17, mat(0xe9e2d0)); }
      for (const [i, j] of [[0, 0], [1, 0], [2, 0], [3, 0], [0.5, 1], [1.5, 1], [2.5, 1], [1, 2]])
        A.add(new THREE.CylinderGeometry(0.15, 0.15, 0.55, 9), mat(j % 2 ? 0x8b6a45 : 0x9c7a52), x0 - 2.35 + i * 0.32, 0.16 + j * 0.27, 0.38, 0, Math.PI / 2);
      // porte cintrée à droite, gouttière, descente, câble, lanterne
      const porte = W / 2 - 2.0;
      A.add(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 20, 1, false, Math.PI / 2, Math.PI), taille, porte, 2.2, 0.09, 0, Math.PI / 2);
      A.box(1.9, 2.2, 0.08, porte, 1.1, 0.09, taille); A.box(1.5, 2.2, 0.06, porte, 1.1, 0.13, mat(0x4a3022));
      A.box(W, 0.09, 0.12, 0, egout - 0.02, 0.45, zinc);
      cable(A, [-W / 2 + 0.12, egout, 0.14], [-W / 2 + 0.12, 0.1, 0.14], 0.05, 0x8a5a44);
      cable(A, [-W / 2, 4.55, 0.09], [W / 2, 4.65, 0.09]);
      lanterne(A, x0 + 3.45, 2.6, 0);
    },
  },
  // ——— Emprise 365 (photo 145656) : mur de pierres apparentes, « Relais mondovélo » à gauche, « Sportvercors » à droite (grille)
  365: {
    arete: 2,
    plan(A, S, W, D, { mat, fenetre, corps, enseigne, VITRE, eclat, lanterne, cable }) {
      const joint = mat(0xcfc6b4), rouge = mat(0x8c2f2c), noir = mat(0x222326), fer = mat(0x8f9498), tuile = mat(0x6a4a40), blanc = mat(0xf2f0ea);
      const egout = 7.4, k = W / 10;
      corps(A, 0, W, egout, D, joint);
      A.quad([-W / 2 - 0.2, egout, 0.45], [W / 2 + 0.2, egout, 0.45], [W / 2 + 0.2, egout + 1.9, -D / 2], [-W / 2 - 0.2, egout + 1.9, -D / 2], tuile);
      A.quad([W / 2 + 0.2, egout, -D - 0.45], [-W / 2 - 0.2, egout, -D - 0.45], [-W / 2 - 0.2, egout + 1.9, -D / 2], [W / 2 + 0.2, egout + 1.9, -D / 2], tuile);
      for (const x of [-W / 2, W / 2]) A.tri([[x, egout, 0], [x, egout + 1.9, -D / 2], [x, egout, -D]], joint);
      for (let j = 0; j < 24; j += 1) for (let x = -W / 2 + 0.2 + (j % 3) * 0.13; x < W / 2 - 0.2; x += 0.42) {
        const n = (j * 7 + Math.round(x * 11) + 500) % 5;
        A.box(0.22 + n * 0.035, 0.17 + (n % 2) * 0.05, 0.03 + (n % 3) * 0.012, x, 0.18 + j * 0.3, 0.02, mat([0xe4ddcd, 0xb9ae98, 0xd8cfbc, 0xa89d89, 0xece7da][n]));
      }
      for (const x of [-2.8, 0.6, 3.3]) for (const y of [4.6, 6.4]) { A.box(1.15, 1.45, 0.08, x * k, y, 0.05, blanc); fenetre(A, x * k, y, 0.9, 1.2, 0.08); A.box(1.3, 0.09, 0.22, x * k, y - 0.78, 0.14, blanc); }
      // vélociste : poutre, bandeau noir, grande vitrine à cadre rouge, vélo exposé
      const v = -2.7 * k;
      A.box(4.3 * k, 0.14, 0.14, v, 3.42, 0.1, mat(0x8a6a4a));
      enseigne(S, "RELAIS mondovélo", 4.3 * k, 0.65, v, 2.95, 0.16, "#222326", "#ffffff");
      A.box(3.8 * k, 2.45, 0.1, v, 1.32, 0.07, rouge); A.box(3.5 * k, 2.15, 0.05, v, 1.38, 0.13, VITRE()); eclat(A, v, 1.38, 3.5 * k, 2.15, 0.16);
      for (const dx of [-0.6, 0.6]) for (let i = 0; i < 16; i += 1) { const a = (i / 16) * Math.PI * 2, b = ((i + 1) / 16) * Math.PI * 2;
        cable(A, [v + dx + Math.cos(a) * 0.38, 0.75 + Math.sin(a) * 0.38, 0.2], [v + dx + Math.cos(b) * 0.38, 0.75 + Math.sin(b) * 0.38, 0.2], 0.03, 0x111111); }
      for (const [a, b] of [[[-0.6, 0.75], [-0.15, 1.3]], [[-0.15, 1.3], [0.45, 1.3]], [[0.45, 1.3], [0.6, 0.75]], [[-0.15, 1.3], [0.05, 0.75]], [[0.05, 0.75], [0.45, 1.3]], [[-0.6, 0.75], [0.05, 0.75]]])
        cable(A, [v + a[0], a[1], 0.2], [v + b[0], b[1], 0.2], 0.035, 0x3fb6b0);
      // magasin de sport : encadrement rouge, porte à grille, panneau d'affichage, seuil, boîtier
      const m = 2.5 * k;
      enseigne(S, "SPORTVERCORS", 2.7 * k, 0.42, m, 2.8, 0.14, "#2a2a2e", "#ffffff");
      A.box(2.5 * k, 2.6, 0.08, m, 1.3, 0.05, rouge); A.box(1.25, 2.3, 0.05, m - 0.3, 1.2, 0.11, noir);
      for (let i = -6; i <= 6; i += 1) for (const c of [-1, 1]) {
        const x0 = i * 0.2, t0 = Math.max(0, c > 0 ? -0.6 - x0 : x0 - 0.6), t1 = Math.min(1.9, c > 0 ? 0.6 - x0 : x0 + 0.6);
        if (t1 > t0) cable(A, [m - 0.3 + x0 + c * t0, 0.15 + t0, 0.16], [m - 0.3 + x0 + c * t1, 0.15 + t1, 0.16], 0.007, 0x8f9498);
      }
      enseigne(S, "LOCATION VÉLO", 0.6, 1.9, m - 1.4, 1.45, 0.14, "#f4f1ea", "#222326");
      A.box(0.26, 0.34, 0.1, m + 0.75, 1.35, 0.13, blanc);
      A.box(1.5, 0.1, 0.45, m - 0.3, 0.05, 0.25, fer);
      lanterne(A, W / 2 - 0.3, 3.5, 0);
    },
  },
  // ——— Emprise 459 (photo 145539) : maison beige de l'angle, volets vert-bleu, portes en bois sombre, soubassement en galets
  459: {
    arete: 0,
    plan(A, S, W, D, { mat, fenetre, corps, volet, lanterne, cable }) {
      const enduit = mat(0xc2ad8c), cadre = mat(0xe6e0d2), bois = mat(0x4a3022), pierre = mat(0xa9957a), tuile = mat(0x55504d), zinc = mat(0x8d9397);
      const egout = 10.4, vert = 0x3f6b6a;
      corps(A, 0, W, egout, D, enduit);
      A.quad([-W / 2 - 0.15, egout, 0.35], [W / 2 + 0.15, egout, 0.35], [W / 2 + 0.15, egout + 1.6, -D / 2], [-W / 2 - 0.15, egout + 1.6, -D / 2], tuile);
      A.quad([W / 2 + 0.15, egout, -D - 0.35], [-W / 2 - 0.15, egout, -D - 0.35], [-W / 2 - 0.15, egout + 1.6, -D / 2], [W / 2 + 0.15, egout + 1.6, -D / 2], tuile);
      for (const x of [-W / 2, W / 2]) A.tri([[x, egout, 0], [x, egout + 1.6, -D / 2], [x, egout, -D]], enduit);
      for (const x of [-W * 0.33, 0, W * 0.3]) for (const y of [5.0, 8.2]) {
        A.box(1.1, 1.55, 0.06, x, y, 0.03, cadre); fenetre(A, x, y, 0.85, 1.35, 0.05);
        for (const c of [-1, 1]) volet(A, x + c * 0.76, y, 0.45, 1.45, 0.08, vert);
        A.box(1.25, 0.09, 0.2, x, y - 0.82, 0.1, pierre);
      }
      for (const x of [-W * 0.38, -W * 0.16, W * 0.1, W * 0.36]) {
        A.box(1.15, 2.45, 0.06, x, 1.22, 0.03, cadre); A.box(0.9, 2.3, 0.08, x, 1.15, 0.06, bois);
        for (const dx of [-0.22, 0.22]) A.box(0.03, 2.2, 0.02, x + dx, 1.15, 0.11, mat(0x2f1e15));
        A.box(0.06, 0.06, 0.05, x + 0.3, 1.1, 0.13, zinc); A.box(1.2, 0.1, 0.35, x, 0.05, 0.18, pierre);
      }
      A.box(1.5, 0.06, 0.7, W * 0.1, 2.75, 0.35, tuile);
      for (let x = -W / 2 + 0.2; x < -W / 2 + 2.6; x += 0.3) for (const [j, y] of [0.18, 0.45, 0.72].entries()) A.box(0.24, 0.2, 0.05, x + (j % 2) * 0.12, y, 0.03, pierre);
      // pignon gauche (côté rue) : chaîne d'angle et volets
      for (let y = 0.3; y < egout; y += 0.6) A.box(0.05, 0.28, 0.5 + (Math.round(y / 0.6) % 2) * 0.25, -W / 2 - 0.02, y, -0.4, cadre);
      for (const y of [5.0, 8.2]) { A.box(0.05, 1.35, 0.8, -W / 2 - 0.03, y, -D / 2, mat(vert)); A.box(0.06, 1.25, 0.04, -W / 2 - 0.05, y, -D / 2, cadre); }
      A.box(W + 0.2, 0.08, 0.12, 0, egout - 0.02, 0.36, zinc);
      for (const x of [-W * 0.46, W * 0.2]) cable(A, [x, egout, 0.1], [x, 0.1, 0.1], 0.045, 0x8d9397);
      cable(A, [-W / 2, 3.3, 0.08], [W / 2, 3.45, 0.08]);
      lanterne(A, -W / 2 + 0.35, 6.6, 0);
    },
  },
};
