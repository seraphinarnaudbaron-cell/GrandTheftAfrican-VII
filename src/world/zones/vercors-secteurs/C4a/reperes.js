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
};
