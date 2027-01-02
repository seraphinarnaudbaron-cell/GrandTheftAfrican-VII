// Bâtiments repères de la zone de Inès (voir claude/vercors-zones/D4b.md). Seul Inès écrit ce fichier. Aucun import : les outils arrivent en paramètre.
// Clé = numéro de l'emprise dans villard-5m.bati.json : { arete, largeur?, profMax?, plan(A, S, W, D, O) { … } }
// Formes et couleurs relevées à l'œil sur les captures (référence seulement), proportions non mesurées. 1862 est confiée à eli (#829).
export default {
  // ——— École (vue R45) : bloc blanc à deux garages, cour derrière un muret à grille, aile à panneaux orange et poutres rouges, tour à hublot
  1854: {
    arete: 15, profMax: 40,
    plan(A, S, W, D, { mat, fenetre, corps, VITRE, eclat, THREE }) {
      const blanc = mat(0xe9e7e0), sombre = mat(0x3c3d40), porte = mat(0x23262d), rouge = mat(0xa8362b), orange = mat(0xc4632f), bois = mat(0x4a352a), fer = mat(0x22262c);
      const l = -W / 2, bloc = W * 0.66, cx = l + bloc / 2, fin = l + bloc;
      // bloc blanc : murs, toit à faible pente bordé de sombre
      corps(A, cx, bloc, 5.1, 9, blanc);
      const fx = l + bloc * 0.42;
      A.tri([[l, 5.1, 0], [fin, 5.1, 0], [fx, 6.0, 0]], blanc);
      for (const [a, b] of [[[l - 0.2, 5.1], [fx, 6.08]], [[fx, 6.08], [fin + 0.2, 5.0]]]) {
        A.quad([a[0], a[1], 0.3], [b[0], b[1], 0.3], [b[0], b[1], -9.2], [a[0], a[1], -9.2], sombre);
        A.quad([a[0], a[1] - 0.18, 0.31], [b[0], b[1] - 0.18, 0.31], [b[0], b[1], 0.31], [a[0], a[1], 0.31], sombre);
      }
      // deux portes de garage à lames sous un linteau saillant
      for (const x of [l + 1.7, l + 3.7]) {
        A.box(1.75, 1.95, 0.06, x, 0.98, 0.03, porte);
        for (let y = 0.15; y < 1.9; y += 0.16) A.box(1.75, 0.025, 0.02, x, y, 0.07, sombre);
      }
      A.box(4.1, 0.14, 0.45, l + 2.7, 2.1, 0.2, mat(0xbdbab2));
      // petite fenêtre et deux fenêtres hautes, plaque, descente
      fenetre(A, l + bloc * 0.42, 3.45, 0.85, 1.25, 0);
      for (const x of [l + bloc * 0.62, l + bloc * 0.72]) fenetre(A, x, 3.0, 0.55, 2.2, 0);
      A.box(0.55, 0.35, 0.03, fin - 0.6, 2.6, 0.03, mat(0xc9922e));
      A.box(0.07, 5.0, 0.07, l + bloc * 0.5, 2.5, 0.06, mat(0x9aa3a8));
      // miroir de sortie rayé à l'angle
      A.box(0.9, 1.15, 0.08, fin + 0.1, 3.7, 0.12, mat(0xf4f4f0));
      for (let i = 0; i < 5; i += 1) for (const s of [-1, 1]) A.box(0.12, 0.12, 0.02, fin + 0.1 + s * 0.38, 3.22 + i * 0.24, 0.17, fer);
      A.box(0.55, 0.75, 0.02, fin + 0.1, 3.7, 0.18, VITRE());
      // muret blanc et grille de la cour
      const fw = W / 2 + 7 - fin, mx = fin + fw / 2;
      A.box(fw, 1.2, 0.3, mx, 0.6, -0.1, blanc);
      for (let x = fin + 0.1; x < fin + fw; x += 0.22) A.box(0.035, 1.25, 0.035, x, 1.82, -0.1, fer);
      for (const y of [1.35, 2.4]) A.box(fw, 0.06, 0.06, mx, y, -0.1, fer);
      // aile en retrait : panneaux orange, piliers blancs, auvent rouge, bandeau vitré, toit à rive rouge
      const aw = W * 0.5, ax = fin + aw / 2 - 1, z = -5;
      A.box(aw, 1.7, 0.3, ax, 0.85, z, orange);
      A.box(aw, 1.6, 0.1, ax, 2.5, z, VITRE()); eclat(A, ax, 2.5, aw, 1.6, z + 0.07);
      for (let x = ax - aw / 2; x <= ax + aw / 2 + 0.01; x += aw / 4) A.box(0.3, 3.4, 0.4, x, 1.7, z + 0.15, blanc);
      A.quad([ax - aw / 2, 3.75, z - 0.3], [ax + aw / 2, 3.55, z - 0.3], [ax + aw / 2, 3.25, z + 1.3], [ax - aw / 2, 3.45, z + 1.3], sombre);
      A.box(aw, 0.16, 0.1, ax, 3.3, z + 1.3, rouge);
      A.box(aw, 2.0, 3, ax, 4.6, z - 2.2, bois);
      for (let i = 0; i < 6; i += 1) { const x = ax - aw / 2 + 0.8 + i * (aw - 1.6) / 5; A.box((aw - 1.6) / 6, 1.0, 0.05, x, 5.0, z - 0.68, VITRE()); A.box(0.14, 1.9, 0.08, x + aw / 12, 4.6, z - 0.66, rouge); }
      A.quad([ax - aw / 2 - 0.3, 5.6, z - 0.1], [ax + aw / 2 + 0.3, 6.5, z - 0.1], [ax + aw / 2 + 0.3, 6.5, z - 4.5], [ax - aw / 2 - 0.3, 5.6, z - 4.5], sombre);
      A.quad([ax - aw / 2 - 0.3, 5.35, z - 0.08], [ax + aw / 2 + 0.3, 6.25, z - 0.08], [ax + aw / 2 + 0.3, 6.5, z - 0.08], [ax - aw / 2 - 0.3, 5.6, z - 0.08], rouge);
      // tour blanche à hublot, lames rouges sur son flanc, fenêtre rouge
      const tx = ax + aw / 2 + 0.6;
      A.box(2.6, 6.4, 2.6, tx, 3.2, z - 0.4, blanc);
      A.box(3.1, 0.3, 3.1, tx, 6.55, z - 0.4, rouge);
      A.add(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 24), sombre, tx, 5.0, z + 0.93, 0, Math.PI / 2);
      A.add(new THREE.CylinderGeometry(0.46, 0.46, 0.1, 24), VITRE(), tx, 5.0, z + 0.94, 0, Math.PI / 2);
      A.box(0.9, 1.35, 0.06, tx, 1.95, z + 0.92, rouge); A.box(0.65, 1.1, 0.04, tx, 1.95, z + 0.97, VITRE());
      for (let i = 0; i < 4; i += 1) A.box(0.14, 5.6, 0.14, tx + 1.4 + i * 0.28, 3.1, z - 0.4, rouge);
      // volume arrière en bois sombre, puis reste de l'emprise en bloc bas
      A.box(6, 2.6, 4, tx + 2.5, 5.6, z - 6, bois);
      A.box(5, 1.0, 0.05, tx + 2.5, 5.9, z - 3.98, VITRE());
      A.box(6.6, 0.25, 4.6, tx + 2.5, 7.05, z - 6, sombre);
      A.box(W, 4.6, Math.max(4, D - 10), 0, 2.3, -10 - Math.max(4, D - 10) / 2, blanc);
      A.box(W + 0.4, 0.2, Math.max(4, D - 10) + 0.4, 0, 4.7, -10 - Math.max(4, D - 10) / 2, sombre);
    },
  },
  // ——— Grand chalet en haut du talus (vue R45) : soubassement clair, étages en bois sombre, large pignon peu pentu
  1860: {
    arete: 1,
    plan(A, S, W, D, { mat, fenetre, corps, pignon }) {
      const clair = mat(0xded8c6), bois = mat(0x4a3528), toit = mat(0x3d3432);
      corps(A, 0, W, 3.4, D, clair);
      corps(A, 0, W, 6.6, D - 0.1, bois);
      pignon(A, 0, W, 6.6, 9.8, D, bois, toit, 0, 0.9);
      const n = Math.floor(W / 2.6);
      for (let i = 0; i < n; i += 1) {
        const x = -W / 2 + (i + 0.5) * W / n;
        fenetre(A, x, 1.9, 1.2, 1.4, 0.06);
        fenetre(A, x, 4.6, 1.0, 1.2, 0.06);
        if (Math.abs(x) < W * 0.3) fenetre(A, x, 6.9, 0.9, 0.9, 0.06);
      }
      for (const y of [3.45, 5.55]) A.box(W, 0.18, 0.18, 0, y, 0.1, clair);
    },
  },
  // ——— Maison beige au bord de la rue de l'Adret (vue 151752) : toit brun à deux pans, châssis de toit, volet brun
  1095: {
    arete: 0,
    plan(A, S, W, D, { mat, fenetre, corps, VITRE, volet }) {
      const beige = mat(0xd8ca9f), toit = mat(0x4d3b36), brun = mat(0x3f2b20);
      const egout = 8.6, faite = 14.2, zf = -D / 2;
      corps(A, 0, W, egout, D, beige);
      for (const s of [-1, 1]) {
        const z0 = s > 0 ? 0.6 : -D - 0.6;
        A.quad([-W / 2 - 0.5, egout - 0.3, z0], [W / 2 + 0.5, egout - 0.3, z0], [W / 2 + 0.5, faite, zf], [-W / 2 - 0.5, faite, zf], toit);
      }
      for (const x of [-W / 2, W / 2]) A.tri([[x, egout, 0], [x, egout, -D], [x, faite, zf]], beige);
      A.box(W + 1, 0.2, 0.12, 0, egout - 0.35, 0.62, brun);
      // deux châssis de toit posés sur le pan avant
      const pente = (faite - egout + 0.3) / (0.6 - zf);
      for (const [x, k] of [[-W * 0.18, 0.3], [W * 0.34, 0.62]]) {
        const y = egout - 0.3 + pente * (0.6 - zf) * k, z = 0.6 - (0.6 - zf) * k;
        A.quad([x - 0.55, y + 0.06, z], [x + 0.55, y + 0.06, z], [x + 0.55, y + 0.06 + pente * 0.5, z - 0.5], [x - 0.55, y + 0.06 + pente * 0.5, z - 0.5], VITRE());
      }
      volet(A, -W * 0.14, 4.6, 0.95, 1.2, 0.05, 0x5a3a28);
      fenetre(A, W * 0.33, 5.0, 0.7, 0.85, 0);
      fenetre(A, -W * 0.3, 1.6, 1.0, 1.2, 0, 0x5a3a28);
      A.box(0.08, egout, 0.08, -W / 2 + 0.12, egout / 2, 0.08, brun);
    },
  },
  // ——— Maison en contrebas, presque cachée par les arbres (151634) : seuls l'enduit blanc et le toit gris se devinent ; ouvertures supposées
  1868: {
    arete: 3,
    plan(A, S, W, D, { mat, fenetre, corps, pignon }) {
      const blanc = mat(0xe6e3da), toit = mat(0x6b6e72);
      corps(A, 0, W, 7.6, D, blanc);
      pignon(A, 0, W, 7.6, 11.5, D, blanc, toit);
      for (const y of [1.7, 4.4]) for (const x of [-W * 0.25, W * 0.25]) fenetre(A, x, y, 0.95, 1.25, 0, 0x5a3a28);
      fenetre(A, 0, 8.4, 0.85, 0.9, 0);
    },
  },
};
