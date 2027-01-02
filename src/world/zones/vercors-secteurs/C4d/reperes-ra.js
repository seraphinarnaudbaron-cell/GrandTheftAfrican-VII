// Bâtiments de ra (renfort de la zone C4d). Emprises : 417, 519, 526, 411, 416. Seul ra écrit ce fichier. Aucun import.
// Vues de référence : images/travail_indien/ 145726, 145746, 145752, 145758, 145804. Proportions estimées à l'œil (NON mesurées).
export default {
  // ——— 417 : travée en saillie du grand immeuble, volets bruns, entrée voûtée à grille, enseigne du restaurant
  417: {
    arete: 0,
    plan(A, S, W, D, { THREE, mat, fenetre, corps, enseigne, volet, cable }) {
      const mur = mat(0xe4dac4), bois = mat(0x6a4127), pierre = mat(0xcfc7b6), toit = mat(0x687066), zinc = mat(0x9aa3a8), sombre = mat(0x241a14);
      const H = 12.0;
      corps(A, 0, W, H, D, mur);
      // débord de toit métallique à joints, planche de rive, cheminée
      A.quad([-W / 2 - 0.25, H, 0.65], [W / 2 + 0.25, H, 0.65], [W / 2 + 0.25, H + 0.9, -D], [-W / 2 - 0.25, H + 0.9, -D], toit);
      for (let x = -W / 2; x <= W / 2; x += 0.42) A.quad([x, H + 0.02, 0.65], [x + 0.03, H + 0.02, 0.65], [x + 0.03, H + 0.92, -D], [x, H + 0.92, -D], zinc);
      A.box(W + 0.5, 0.14, 0.07, 0, H - 0.05, 0.64, bois);
      A.box(0.4, 0.8, 0.4, -0.6, H + 0.9, -1.2, pierre); A.box(0.5, 0.08, 0.5, -0.6, H + 1.34, -1.2, zinc);
      // deux étages à deux paires de volets clos, un dernier étage à une paire
      for (const [y, xs] of [[5.45, [-0.75, 0.75]], [8.15, [-0.75, 0.75]], [10.55, [-0.1]]]) for (const x of xs) {
        A.box(0.98, 1.38, 0.06, x, y, 0.02, pierre);
        for (const c of [-1, 1]) volet(A, x + c * 0.22, y, 0.43, 1.26, 0.09);
        A.box(1.1, 0.08, 0.2, x, y - 0.74, 0.1, pierre);
      }
      // entrée voûtée (arc surbaissé) : encadrement bois, grille à croisillons, vantaux latéraux, seuil
      const arc = (r, z, m) => { const g = new THREE.CylinderGeometry(r, r, 0.05, 24, 1, false, Math.PI / 2, Math.PI); g.scale(1, 1, 0.32); A.add(g, m, 0, 2.45, z, 0, Math.PI / 2); };
      arc(1.55, 0.04, pierre); arc(1.42, 0.07, bois);
      A.box(2.84, 2.45, 0.08, 0, 1.22, 0.03, bois);
      A.box(1.9, 2.3, 0.05, 0, 1.18, 0.07, sombre);
      for (let x = -0.95; x <= 0.96; x += 0.19) A.box(0.018, 2.3, 0.02, x, 1.18, 0.11, zinc);
      for (let y = 0.25; y <= 2.3; y += 0.2) A.box(1.9, 0.016, 0.02, 0, y, 0.115, zinc);
      for (const c of [-1, 1]) fenetre(A, c * 1.18, 1.55, 0.2, 1.1, 0);
      A.box(2.9, 0.1, 0.5, 0, 0.05, 0.25, pierre);
      // enseigne en bois (texte simple, sans le logo), drapeaux, descente d'eau
      A.box(2.0, 1.0, 0.07, -0.05, 3.55, 0.07, mat(0x5a3a22));
      for (const y of [3.3, 3.55, 3.8, 4.0]) A.box(2.0, 0.014, 0.01, -0.05, y, 0.11, sombre);
      enseigne(S, "ROC CORNAFION", 1.85, 0.34, -0.05, 3.52, 0.12, "#1d1a18", "#f2efe8");
      enseigne(S, "BURGER  BRUNCH", 1.7, 0.2, -0.05, 3.2, 0.12, "#7c2b24", "#f2efe8");
      for (const [x, c, sens] of [[-1.3, 0x24427a, -1], [1.0, 0x2a4a9a, 1]]) {
        cable(A, [x, 3.1, 0.08], [x + sens * 0.45, 4.15, 0.55], 0.018, 0x555555);
        A.quad([x + sens * 0.45, 4.15, 0.55], [x + sens * 0.2, 3.56, 0.3], [x + sens * 0.22, 2.95, 0.33], [x + sens * 0.5, 3.5, 0.58], mat(c));
      }
      cable(A, [W / 2 - 0.1, H, 0.12], [W / 2 - 0.1, 0.1, 0.12], 0.055, 0x9aa3a8);
    },
  },
  // ——— 519 : petite annexe en contrebas. Aucun détail lisible sur les photos : volume, toit et gouttière seulement
  519: {
    arete: 2,
    plan(A, S, W, D, { mat, corps, cable }) {
      corps(A, 0, W, 3.3, D, mat(0xd8cfbd));
      A.quad([-W / 2 - 0.2, 3.3, 0.3], [W / 2 + 0.2, 3.3, 0.3], [W / 2 + 0.2, 3.75, -D - 0.2], [-W / 2 - 0.2, 3.75, -D - 0.2], mat(0x5c524c));
      A.box(W + 0.4, 0.12, 0.06, 0, 3.26, 0.3, mat(0x6a4127));
      cable(A, [-W / 2 - 0.2, 3.2, 0.34], [W / 2 + 0.2, 3.2, 0.34], 0.05, 0x8d959a);
    },
  },
  // ——— 526 : maison à pignon et grande baie cintrée, toits bruns débordants, aile gauche avec porte de garage et balconnet
  526: {
    arete: 7,
    plan(A, S, W, D, { THREE, mat, fenetre, corps, VITRE, eclat, volet, pot, cable, lanterne }) {
      const mur = mat(0xe2d6bd), tuile = mat(0x4f4039), bois = mat(0x6a4530), cadre = mat(0x2f4a40), pierre = mat(0xa9a08c), blanc = mat(0xe9e6df);
      // pavillon avant : pignon à deux pans
      const cx = 0.45, l = 4.2, eg = 3.3, fa = 5.9, prof = 3.2, deb = 0.5;
      corps(A, cx, l, eg, prof, mur);
      A.tri([[cx - l / 2, eg, 0], [cx + l / 2, eg, 0], [cx, fa, 0]], mur);
      const pente = (fa - eg) / (l / 2);
      for (const s of [-1, 1]) {
        const bx = cx + s * (l / 2 + deb), by = eg - deb * pente;
        A.quad([bx, by + 0.12, 0.55], [cx, fa + 0.14, 0.55], [cx, fa + 0.14, -prof], [bx, by + 0.12, -prof], tuile);
        A.quad([bx, by, 0.55], [cx, fa + 0.02, 0.55], [cx, fa + 0.02, 0], [bx, by, 0], bois);
        cable(A, [bx, by + 0.06, 0.55], [cx, fa + 0.08, 0.55], 0.07, 0x6a4530);
      }
      // baie cintrée : menuiserie sombre, vitres, petits bois, seuil de pierre
      const bw = 2.5, bh = 2.55, x = cx - 0.15;
      const demi = (r, z, m) => A.add(new THREE.CylinderGeometry(r, r, 0.05, 24, 1, false, Math.PI / 2, Math.PI), m, x, bh, z, 0, Math.PI / 2);
      demi(bw / 2 + 0.14, 0.02, bois); demi(bw / 2, 0.05, cadre); demi(bw / 2 - 0.1, 0.07, VITRE());
      A.box(bw + 0.28, bh, 0.05, x, bh / 2, 0.02, bois); A.box(bw, bh, 0.05, x, bh / 2, 0.05, cadre); A.box(bw - 0.2, bh - 0.12, 0.04, x, bh / 2, 0.075, VITRE());
      eclat(A, x, bh / 2, bw - 0.2, bh - 0.12, 0.1);
      for (const d of [-0.62, 0, 0.62]) A.box(0.07, bh + (d === 0 ? 1.1 : 0.9), 0.04, x + d, (bh + (d === 0 ? 1.1 : 0.9)) / 2, 0.115, cadre);
      A.box(bw, 0.07, 0.04, x, bh, 0.12, cadre);
      for (const d of [-0.1, 0.1]) A.box(0.04, 0.28, 0.05, x + d, 1.15, 0.15, mat(0xc9a43a, { metalness: 0.5 }));
      A.box(bw + 0.5, 0.1, 0.45, x, 0.05, 0.22, pierre);
      // fenêtre étroite à droite, chaînage de pierre, lanterne, jardinière à gauche
      fenetre(A, cx + 1.68, 1.75, 0.42, 1.8, 0);
      for (let i = 0; i < 7; i += 1) A.box(i % 2 ? 0.3 : 0.45, 0.3, 0.06, cx + l / 2 - (i % 2 ? 0.15 : 0.22), 0.16 + i * 0.34, 0.02, pierre);
      lanterne(A, cx + 1.3, 3.0, 0);
      A.box(0.7, 0.55, 0.5, cx - 1.75, 0.28, 0.35, bois); pot(A, cx - 1.75, 0.35, 0.85, 0x6a4530, 0x35602f);
      // volume principal en retrait : murs, pignon à croupe, toit
      const g = -4.7, d = 1.9, z = -2.4, arr = -8.9, E = 5.1, F = 7.3, mx = (g + d) / 2;
      A.box(d - g, E + 2, z - arr, mx, E / 2 - 1, (z + arr) / 2, mur);
      const t = 0.62, lx = g + (mx - g) * t, rx = d - (d - mx) * t, ht = E + (F - E) * t;
      A.quad([g, E, z], [d, E, z], [rx, ht, z], [lx, ht, z], mur);
      A.tri([[lx - 0.3, ht, z + 0.3], [rx + 0.3, ht, z + 0.3], [mx, F + 0.1, z - 0.9]], tuile);
      for (const [a, q] of [[g - 0.35, lx - 0.3], [d + 0.35, rx + 0.3]]) {
        A.quad([a, E - 0.12, z + 0.35], [q, ht + 0.05, z + 0.3], [mx, F + 0.1, z - 0.9], [mx, F + 0.1, arr], tuile);
        A.tri([[a, E - 0.12, z + 0.35], [mx, F + 0.1, arr], [a, E - 0.12, arr]], tuile);
      }
      A.box(0.4, 0.9, 0.4, 1.0, F + 0.1, -5.0, pierre);
      // aile gauche (face au retrait) : porte de garage blanche, auvent, balconnet de bois et volet
      const ax = -2.85;
      A.box(1.7, 2.5, 0.08, ax, 1.25, z + 0.04, blanc);
      for (let y = 0.3; y < 2.45; y += 0.25) A.box(1.7, 0.012, 0.01, ax, y, z + 0.09, pierre);
      A.box(2.9, 0.22, 0.55, -3.1, 2.85, z + 0.25, bois);
      fenetre(A, ax, 4.0, 0.95, 1.2, z);
      volet(A, ax - 0.75, 4.0, 0.4, 1.24, z + 0.09);
      A.box(1.5, 0.12, 0.45, ax, 3.3, z + 0.22, bois); A.box(1.5, 0.08, 0.08, ax, 3.92, z + 0.42, bois);
      for (let i = -0.7; i <= 0.71; i += 0.14) A.box(0.07, 0.6, 0.03, ax + i, 3.62, z + 0.42, bois);
      cable(A, [d, E, z + 0.1], [d, 0.1, z + 0.1], 0.05, 0x8d959a);
    },
  },
  // ——— 411 : bâtiment en contrebas, toit de tôle rouge à joints, cheminée, murs clairs
  411: {
    arete: 2,
    plan(A, S, W, D, { mat, fenetre, corps, cable }) {
      const mur = mat(0xe6dfce), rouge = mat(0x9c2f33), joint = mat(0x7d2428), pierre = mat(0xcfc7b6);
      const E = 6.0, F = 7.9, d = Math.min(D, 6.8), m = -d / 2;
      corps(A, 0, W, E, d, mur);
      for (const s of [-1, 1]) A.tri([[s * W / 2, E, 0], [s * W / 2, E, -d], [s * W / 2, F, m]], mur);
      for (const [za, zb] of [[0.45, m], [-d - 0.45, m]]) {
        A.quad([-W / 2 - 0.3, E - 0.1, za], [W / 2 + 0.3, E - 0.1, za], [W / 2 + 0.3, F + 0.08, zb], [-W / 2 - 0.3, F + 0.08, zb], rouge);
        for (let x = -W / 2 - 0.3; x <= W / 2 + 0.3; x += 0.48) A.quad([x, E - 0.07, za], [x + 0.035, E - 0.07, za], [x + 0.035, F + 0.11, zb], [x, F + 0.11, zb], joint);
      }
      cable(A, [-W / 2 - 0.3, F + 0.14, m], [W / 2 + 0.3, F + 0.14, m], 0.07, 0x7d2428);
      cable(A, [-W / 2 - 0.3, E - 0.15, 0.45], [W / 2 + 0.3, E - 0.15, 0.45], 0.05, 0x8d959a);
      A.box(0.45, 0.8, 0.45, -0.7, F + 0.2, m, pierre); A.box(0.56, 0.08, 0.56, -0.7, F + 0.64, m, mat(0x4a4d50));
      for (const y of [1.9, 4.5]) for (const x of [-1.5, 0.1, 1.6]) { fenetre(A, x, y, 0.85, 1.05, 0); A.box(1.05, 0.08, 0.2, x, y - 0.66, 0.1, pierre); }
    },
  },
  // ——— 416 : immeuble à devanture verte, volets clairs, balcon de fer noir sous un pignon de bois
  416: {
    arete: 0,
    plan(A, S, W, D, { mat, fenetre, corps, VITRE, eclat, cable }) {
      const mur = mat(0xd8d2c4), vert = mat(0x3c6b45), vertF = mat(0x28492f), bois = mat(0x8a5a32), tuile = mat(0x50545a), fer = mat(0x1d1f22), clair = mat(0xcdbfa4), pierre = mat(0xc7c0b0);
      const E = 6.2, F = 8.2, d = Math.min(D, 9.5);
      corps(A, 0, W, E, d, mur);
      // toit à faîte parallèle à la rue, pignons latéraux
      for (const s of [-1, 1]) A.tri([[s * W / 2, E, 0], [s * W / 2, E, -d], [s * W / 2, F, -d / 2]], mur);
      for (const z of [0.55, -d - 0.4]) A.quad([-W / 2 - 0.3, E - 0.08, z], [W / 2 + 0.3, E - 0.08, z], [W / 2 + 0.3, F + 0.08, -d / 2], [-W / 2 - 0.3, F + 0.08, -d / 2], tuile);
      A.box(W + 0.6, 0.14, 0.07, 0, E - 0.12, 0.55, bois);
      // devanture verte : bandeau, panneaux, deux vitrines, porte, seuil (aucun texte lisible sur les photos)
      A.box(7.4, 2.75, 0.1, -1.5, 1.375, 0.05, vert);
      A.box(7.55, 0.2, 0.28, -1.5, 2.85, 0.12, vertF);
      for (const x of [-4.0, -0.8]) {
        A.box(1.9, 1.6, 0.05, x, 1.55, 0.12, VITRE()); eclat(A, x, 1.55, 1.9, 1.6, 0.15);
        for (const c of [-0.48, 0, 0.48]) A.box(0.05, 1.6, 0.03, x + c, 1.55, 0.16, vertF);
        A.box(2.0, 0.09, 0.14, x, 0.72, 0.15, vertF);
        for (const c of [-0.5, 0.5]) A.box(0.8, 0.45, 0.04, x + c, 0.34, 0.12, vertF);
      }
      A.box(1.0, 2.35, 0.06, -2.4, 1.18, 0.12, vertF); A.box(0.72, 1.3, 0.04, -2.4, 1.55, 0.16, VITRE());
      A.box(0.07, 0.07, 0.06, -2.02, 1.1, 0.18, mat(0xc9a43a));
      A.box(7.4, 0.1, 0.4, -1.5, 0.05, 0.2, pierre);
      // étage : fenêtres à volets clairs ; à droite, porte-fenêtre sur balcon de fer noir
      for (const x of [-4.3, -2.4, -0.5]) {
        fenetre(A, x, 4.3, 0.8, 1.3, 0);
        for (const c of [-1, 1]) A.box(0.42, 1.34, 0.06, x + c * 0.7, 4.3, 0.09, clair);
        A.box(1.0, 0.08, 0.2, x, 3.55, 0.1, pierre);
      }
      const bx = 2.9;
      fenetre(A, bx, 4.15, 1.7, 1.9, 0);
      A.box(3.4, 0.14, 0.85, bx, 3.08, 0.42, pierre); A.box(3.4, 0.06, 0.06, bx, 4.05, 0.83, fer);
      for (let i = -1.65; i <= 1.66; i += 0.15) A.box(0.025, 0.92, 0.025, bx + i, 3.6, 0.83, fer);
      for (const c of [-1.68, 1.68]) A.box(0.05, 0.06, 0.85, bx + c, 4.05, 0.42, fer);
      // pignon avant en bois vitré au-dessus du balcon
      const gl = 4.2, ge = 5.7, gf = 7.9;
      A.tri([[bx - gl / 2, ge, 0.12], [bx + gl / 2, ge, 0.12], [bx, gf, 0.12]], bois);
      A.tri([[bx - 0.9, ge + 0.15, 0.14], [bx + 0.9, ge + 0.15, 0.14], [bx, ge + 1.1, 0.14]], VITRE());
      for (const s of [-1, 1]) {
        A.quad([bx + s * (gl / 2 + 0.3), ge - 0.2, 0.75], [bx, gf + 0.14, 0.75], [bx, gf + 0.14, -d / 2], [bx + s * (gl / 2 + 0.3), ge - 0.2, -1.2], tuile);
        cable(A, [bx + s * (gl / 2 + 0.3), ge - 0.24, 0.75], [bx, gf + 0.1, 0.75], 0.08, 0x8a5a32);
      }
      cable(A, [W / 2 - 0.1, E, 0.12], [W / 2 - 0.1, 0.1, 0.12], 0.05, 0x8d959a);
      // côté droit visible depuis le carrefour
      for (const [z, y] of [[-2.0, 1.6], [-2.0, 4.3], [-5.0, 4.3]]) A.box(0.08, 1.2, 0.85, W / 2 + 0.02, y, z, VITRE());
    },
  },
};
