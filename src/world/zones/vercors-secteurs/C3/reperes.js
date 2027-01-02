// Bâtiments repères de la zone de Ma (voir claude/vercors-zones/C3.md). Seul Ma écrit ce fichier. Aucun import : les outils arrivent en paramètre.
// Clé = numéro de l'emprise dans villard-5m.bati.json : { arete, largeur?, profMax?, plan(A, S, W, D, O) { … } }

/** Toit à quatre pans (croupes) avec débord. */
function croupe(A, W, D, egout, faite, m, deb = 0.5) {
  const l = -W / 2 - deb, r = W / 2 + deb, av = deb, ar = -D - deb, c = -D / 2, f = Math.max(0.6, W / 2 - D / 2);
  A.quad([l, egout, av], [r, egout, av], [f, faite, c], [-f, faite, c], m);
  A.quad([r, egout, ar], [l, egout, ar], [-f, faite, c], [f, faite, c], m);
  A.tri([[l, egout, ar], [l, egout, av], [-f, faite, c]], m);
  A.tri([[r, egout, av], [r, egout, ar], [f, faite, c]], m);
}

// Contour de l'emprise 676 dans le repère de son arête 13 (x à droite, z vers la rue).
const C676 = [[-14.9,-24.5],[-9,-22],[-3,-19.5],[2.9,-16.9],[4.6,-16.2],[5.7,-5.2],[5.8,-4.1],[6,-3.4],[5.8,-2.4],[5.4,-1.3],[4.8,-0.6],[4.1,-0.2],[3.4,-0.1],[3,0],[-3,0],[-7.3,0],[-9.5,0],[-15,0.1],[-15,-0.9],[-15,-5.2],[-14.9,-7.4],[-15,-13],[-15,-16.3],[-13.7,-16.3],[-13.7,-12.8],[-10.5,-12.6],[-8.9,-12],[-7.2,-12.5],[-7.4,-16],[-8.6,-16.6],[-10.7,-17.3],[-11.6,-18.1],[-11.9,-19.3],[-14.9,-20.3]];

export default {
  // ——— Immeuble blanc à 5 travées : Groupama à gauche, restaurant à droite (photos 144940-144957)
  743: {
    arete: 8,
    plan(A, S, W, D, { mat, fenetre, balcon, corps, enseigne, VITRE, eclat, pot, cable, lanterne }) {
      const blanc = mat(0xe9e7e0), moulure = mat(0xd3d0c6), ardoise = mat(0x55595f), vert = mat(0x2f8f57), brun = mat(0x6e2f36);
      const egout = 10.6, xs = [-0.34, -0.17, 0, 0.17, 0.34].map((k) => k * W);
      corps(A, 0, W, egout, D, blanc);
      croupe(A, W, D, egout, egout + 3, ardoise);
      A.box(W + 0.3, 0.22, 0.45, 0, egout - 0.05, 0.18, moulure);
      A.box(W, 0.14, 0.18, 0, 3.55, 0.08, moulure); A.box(W, 0.1, 0.12, 0, 6.65, 0.05, moulure);
      for (const [i, x] of xs.entries()) {
        for (const [y, h] of [[5.0, 1.9], [8.45, 1.75]]) {
          A.box(1.3, 0.14, 0.22, x, y + h / 2 + 0.2, 0.1, moulure);
          const ferme = y < 6 ? i === 2 : i === 2 || i === 3;
          if (ferme) { fenetre(A, x, y, 1.0, h, 0); A.box(1.0, h, 0.06, x, y, 0.15, mat(0xc9c9c4)); for (let l = -h / 2 + 0.1; l < h / 2; l += 0.14) A.box(0.9, 0.035, 0.03, x, y + l, 0.195, mat(0xa9a9a4)); A.box(0.03, h, 0.035, x, y, 0.2, moulure); }
          else { fenetre(A, x, y, 1.0, h, 0); A.box(0.3, h - 0.1, 0.02, x - 0.26, y, 0.105, mat(0xece9e0)); }
          A.box(0.7, 0.45, 0.04, x, y - h / 2 - 0.5, 0.03, moulure);
        }
      }
      for (const x of [xs[0], xs[4]]) balcon(A, x, 7.4, 2.3, 0, 0x2b2d30, 0.7, 0.13);
      for (const x of [xs[0], xs[1], xs[3], xs[4]]) { // lucarnes
        A.box(0.95, 0.9, 1.0, x, egout + 0.85, -0.7, blanc); fenetre(A, x, egout + 0.82, 0.55, 0.6, -0.22); A.box(1.2, 0.16, 1.25, x, egout + 1.38, -0.65, ardoise);
      }
      // rez-de-chaussée : agence à gauche, porte, restaurant à droite
      const g = -0.24 * W, d = 0.27 * W;
      A.box(W * 0.5, 0.75, 0.14, g, 3.05, 0.07, mat(0xf2f2ee));
      enseigne(S, "Groupama", 3.4, 0.6, g + 0.6, 3.05, 0.15, "#f2f2ee", "#1f7a48");
      A.box(0.6, 0.6, 0.04, g - 1.9, 3.05, 0.16, vert);
      A.box(W * 0.42, 0.75, 0.14, d, 3.05, 0.07, brun);
      enseigne(S, "RESTAURANT", 4.6, 0.62, d, 3.05, 0.15, "#6e2f36", "#f1e6d0");
      for (const [x, w, cadre] of [[g - 1.7, 2.3, vert], [g + 1.3, 2.3, vert], [d - 1.4, 2.2, brun], [d + 1.4, 2.2, brun]]) {
        A.box(w + 0.2, 2.45, 0.08, x, 1.3, 0.02, cadre); A.box(w, 2.2, 0.06, x, 1.3, 0.07, VITRE()); eclat(A, x, 1.3, w, 2.2, 0.105);
        for (const dx of [-w / 4, w / 4]) A.box(0.06, 2.2, 0.05, x + dx, 1.3, 0.12, cadre);
        A.box(w, 0.22, 0.14, x, 0.16, 0.1, cadre);
      }
      for (const dx of [-2.1, -1.5, -0.9]) { A.box(0.42, 0.56, 0.015, g + dx, 1.35, 0.11, mat(0xf6f4ee)); A.box(0.36, 0.2, 0.016, g + dx, 1.5, 0.115, mat(0x6f93a8)); }
      A.box(1.25, 2.7, 0.1, 0.04 * W, 1.35, 0.03, moulure); A.box(1.0, 2.5, 0.12, 0.04 * W, 1.25, 0.06, mat(0x6a4128));
      A.box(0.8, 0.5, 0.02, 0.04 * W, 2.05, 0.13, VITRE()); A.box(0.07, 0.07, 0.07, 0.04 * W + 0.34, 1.1, 0.15, mat(0xc9a43a));
      A.box(1.4, 0.12, 0.45, 0.04 * W, 0.06, 0.25, moulure);
      enseigne(S, "134", 0.34, 0.24, 0.04 * W, 2.85, 0.1, "#1c2f5c", "#ffffff");
      for (const s of [-1, 1]) cable(A, [s * (W / 2 - 0.12), egout, 0.12], [s * (W / 2 - 0.12), 0.1, 0.12], 0.05, 0x9aa3a8);
      cable(A, [-W / 2, 3.75, 0.12], [W / 2, 3.68, 0.12]);
      lanterne(A, W / 2 - 0.5, 2.3, 0); pot(A, d - 2.9, 0.5, 0.5); pot(A, d + 2.9, 0.5, 0.5, 0x8a4a3a);
    },
  },
  // ——— Maison en pierre enduite : agence « Lamy » et porte en bois (photos 145039-145053)
  679: {
    arete: 4,
    plan(A, S, W, D, { mat, fenetre, corps, enseigne, VITRE, eclat, pot, cable, lanterne }) {
      const enduit = mat(0xc4b597), pierre = mat(0xddd8cb), bois = mat(0x6b3a22), noir = mat(0x1f2023), zinc = mat(0x8f969b), tuile = mat(0x57504c);
      const egout = 8.8;
      corps(A, 0, W, egout, D, enduit);
      croupe(A, W, D, egout, egout + 2.6, tuile, 0.4);
      A.box(W + 0.3, 0.2, 0.4, 0, egout - 0.05, 0.15, mat(0x6a5646));
      for (const x of [-2.75, -0.95, 1.15, 2.95]) {
        for (const [y, h] of [[4.55, 1.25], [7.3, 1.0]]) {
          fenetre(A, x, y, 0.72, h, 0);
          A.box(0.05, h, 0.05, x, y, 0.13, bois); A.box(0.72, 0.05, 0.05, x, y + h * 0.15, 0.13, bois);
          for (const s of [-1, 1]) { A.box(0.07, h, 0.06, x + s * 0.36, y, 0.13, bois); for (let i = 0; i < 4; i += 1) A.box(i % 2 ? 0.2 : 0.32, h / 4 - 0.02, 0.05, x + s * (0.5 + (i % 2 ? 0 : 0.05)), y - h / 2 + h / 8 + i * h / 4, 0.04, pierre); }
          A.box(1.1, 0.24, 0.07, x, y + h / 2 + 0.2, 0.05, pierre); A.box(1.05, 0.12, 0.24, x, y - h / 2 - 0.14, 0.12, pierre);
        }
      }
      // chaîne d'angle en pierre à gauche
      for (let i = 0; i < 14; i += 1) A.box(i % 2 ? 0.34 : 0.55, 0.42, 0.06, -W / 2 + (i % 2 ? 0.17 : 0.28), 0.25 + i * 0.46, 0.03, pierre);
      // agence : bandeau noir, deux vitrines garnies d'annonces, porte vitrée
      const a = -1.5;
      A.box(4.3, 3.0, 0.12, a, 1.5, 0.04, noir);
      enseigne(S, "Lamy", 1.3, 0.45, a - 1.35, 2.68, 0.12, "#1f2023", "#ffffff");
      enseigne(S, "VENDRE  ACHETER  LOUER  GÉRER", 2.5, 0.2, a + 0.75, 2.62, 0.12, "#1f2023", "#d8d8d8");
      for (const [x, w] of [[a - 1.3, 1.45], [a + 0.1, 0.95], [a + 1.35, 1.25]]) { A.box(w, 2.15, 0.05, x, 1.18, 0.11, VITRE()); eclat(A, x, 1.18, w, 2.15, 0.14); }
      for (const x of [a - 1.6, a - 1.05, a + 1.2, a + 1.6]) for (let j = 0; j < 4; j += 1) { A.box(0.3, 0.26, 0.012, x, 0.7 + j * 0.38, 0.145, mat(0xf4f1ea)); A.box(0.26, 0.11, 0.013, x, 0.74 + j * 0.38, 0.15, mat([0x7d9a6a, 0x6f93a8, 0xa98d6b, 0x9a6f6f][j])); }
      A.box(0.035, 0.5, 0.04, a + 0.45, 1.1, 0.19, zinc);
      A.box(1.6, 0.02, 0.7, a + 0.1, 0.02, 0.6, mat(0x4a4a4a));
      // porte en bois sous auvent
      const p = 2.25;
      A.box(1.55, 2.75, 0.1, p, 1.37, 0.03, bois); A.box(1.05, 2.3, 0.08, p + 0.1, 1.15, 0.1, mat(0x8a4a2a));
      for (const y of [0.55, 1.6]) A.box(0.7, 0.75, 0.03, p + 0.1, y, 0.15, bois);
      A.box(0.07, 0.07, 0.07, p + 0.5, 1.05, 0.18, mat(0xc9a43a));
      A.box(0.2, 0.8, 0.03, p - 0.6, 1.6, 0.1, mat(0xe8e4da));
      A.box(2.5, 0.16, 1.0, p + 0.3, 2.95, 0.5, mat(0xd8d6d0)); A.box(2.5, 0.22, 0.05, p + 0.3, 2.82, 1.0, mat(0xc9c6bf));
      cable(A, [W / 2 - 0.15, egout, 0.12], [W / 2 - 0.15, 0.1, 0.12], 0.05, 0x8f969b);
      cable(A, [-W / 2, 3.35, 0.1], [W / 2, 3.5, 0.1]);
      lanterne(A, -W / 2 + 0.2, 5.6, 0);
      A.box(0.45, 0.85, 0.4, 0.95, 0.45, 0.4, mat(0x4c5650)); A.box(0.5, 0.1, 0.45, 0.95, 0.92, 0.4, noir);
      pot(A, p + 1.35, 0.4, 0.4);
    },
  },
  // ——— Office de tourisme : maison blanche, haut toit d'ardoise à croupes, verrière verticale (photos 145109-145117)
  607: {
    arete: 0,
    plan(A, S, W, D, { mat, fenetre, corps, enseigne, VITRE, eclat, pot, cable }) {
      const blanc = mat(0xefede6), ardoise = mat(0x4a5058), acier = mat(0x6f777e), bois = mat(0x8a5a3a), corniche = mat(0xc9b79a);
      const egout = 8.6, v = -W * 0.14, lv = 5.2;
      corps(A, 0, W, egout, D, blanc);
      croupe(A, W, D, egout, egout + 6.4, ardoise, 0.65);
      A.box(W + 0.5, 0.3, 0.55, 0, egout - 0.2, 0.2, corniche);
      for (let x = -W / 2 + 0.3; x < W / 2; x += 0.6) A.box(0.14, 0.3, 0.45, x, egout - 0.45, 0.22, bois);
      // verrière : cage en saillie, montants et traverses d'acier
      A.box(lv, 8.0, 1.1, v, 4.0, 0.55, VITRE()); eclat(A, v, 4.0, lv, 8.0, 1.12);
      for (let i = 0; i <= 5; i += 1) A.box(0.09, 8.0, 0.1, v - lv / 2 + i * lv / 5, 4.0, 1.14, acier);
      for (const y of [0.05, 1.5, 2.9, 4.35, 5.8, 7.2, 8.0]) A.box(lv + 0.12, 0.1, 0.12, v, y, 1.14, acier);
      A.box(lv + 0.35, 0.22, 1.4, v, 8.12, 0.62, acier);
      for (const x of [W * 0.2, W * 0.36]) for (const y of [1.6, 4.3, 6.8]) {
        fenetre(A, x, y, 0.9, 1.1, 0);
        A.box(0.05, 1.1, 0.05, x, y, 0.13, bois); A.box(0.9, 0.05, 0.05, x, y, 0.13, bois);
        for (const s of [-1, 1]) A.box(0.09, 1.2, 0.07, x + s * 0.49, y, 0.11, bois);
        A.box(1.15, 0.09, 0.2, x, y + 0.66, 0.1, corniche);
      }
      for (const y of [1.6, 4.3, 6.8]) fenetre(A, -W * 0.41, y, 0.8, 1.1, 0);
      A.box(1.4, 2.5, 0.1, v, 1.25, 1.18, acier); A.box(1.2, 2.3, 0.05, v, 1.17, 1.24, VITRE()); A.box(0.05, 2.3, 0.05, v, 1.17, 1.28, acier);
      A.box(2.2, 0.12, 0.8, v, 0.06, 1.6, mat(0xbdb8ae));
      enseigne(S, "OFFICE DE TOURISME", 3.6, 0.45, W * 0.28, 2.85, 0.12, "#efede6", "#2a3f66");
      for (const s of [-1, 1]) cable(A, [s * (W / 2 - 0.15), egout - 0.3, 0.12], [s * (W / 2 - 0.15), 0.1, 0.12], 0.06, 0x6f777e);
      pot(A, v - 2.0, 1.7, 0.55); pot(A, v + 2.0, 1.7, 0.55);
      A.box(0.6, 1.8, 0.12, v + 3.6, 0.9, 1.8, mat(0x26303a)); enseigne(S, "i", 0.4, 0.4, v + 3.6, 1.45, 1.87, "#26303a", "#ffffff");
    },
  },
  // ——— Grand immeuble blanc à angle arrondi et balcons filants au bout de la rue (photos 144933, 145053, 145102)
  676: {
    arete: 13,
    plan(A, S, W, D, { THREE, mat, VITRE, cable }) {
      const blanc = mat(0xe7e4dc), dalle = mat(0xcfcbc1), garde = mat(0x5d646b), ardoise = mat(0x55595f);
      const H = 22, n = 7, pas = H / n;
      for (let i = 0; i < C676.length; i += 1) {
        const [ax, az] = C676[i], [bx, bz] = C676[(i + 1) % C676.length];
        A.quad([ax, -2, az], [bx, -2, bz], [bx, H, bz], [ax, H, az], blanc);
        A.tri([[-5, H + 2.4, -8], [ax, H, az], [bx, H, bz]], ardoise);
        const L = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax);
        if (L < 0.3) continue;
        let nx = -(bz - az) / L, nz = (bx - ax) / L; // le contour tourne à droite : normale vers l'extérieur
        const mx = (ax + bx) / 2, mz = (az + bz) / 2, rue = mz > -7 && mx > -9;
        for (let e = 0; e < n; e += 1) {
          const y = e * pas + pas * 0.52;
          const k = Math.floor(L / 2.2);
          for (let j = 0; j < k; j += 1) {
            const t = (j + 0.5) / k, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
            A.box(1.1, 1.7, 0.08, x + nx * 0.04, y, z + nz * 0.04, VITRE(), ry);
          }
          if (rue && e > 0) {
            A.box(L + 0.25, 0.18, 0.9, mx + nx * 0.45, e * pas, mz + nz * 0.45, dalle, ry);
            A.box(L + 0.2, 0.85, 0.06, mx + nx * 0.88, e * pas + 0.55, mz + nz * 0.88, garde, ry);
          }
        }
        A.box(L + 0.15, 0.35, 0.35, mx, H, mz, dalle, ry);
      }
      A.add(new THREE.CylinderGeometry(3.4, 3.6, 2.6, 16), blanc, 0, H + 2.2, -5);
      A.add(new THREE.ConeGeometry(4.0, 2.0, 16), ardoise, 0, H + 4.5, -5);
      cable(A, [0, H + 5.5, -5], [0, H + 8, -5], 0.04);
    },
  },
};
