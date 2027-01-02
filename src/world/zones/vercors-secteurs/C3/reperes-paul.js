// Bâtiments de paul (renfort de la zone C3). Emprises : 197, 207, 678, 201. Seul paul écrit ce fichier. Aucun import.
// D'après les captures 145039/145046 (678), 145933 (201), 145933/145939 (197), 145907 (207). Proportions estimées à l'œil.
export default {
  // ——— Partie droite de l'immeuble de pierre enduite : porte bois sous store, galerie à colonnes du marchand de chaussures.
  // La partie gauche (agence « Lamy ») est sur l'emprise 679, à Ma : enduit 0xb3a58c, pierre 0xd9d5ca, fenêtres à y = 4.75 et 7.35.
  678: {
    arete: 1,
    plan(A, S, W, D, { THREE, mat, corps, enseigne, VITRE, eclat, cable }) {
      const enduit = mat(0xb3a58c), pierre = mat(0xd9d5ca), bois = mat(0x8a4a2c), sombre = mat(0x2c2b2c), toile = mat(0xeeece6), gris = mat(0x8a8a86);
      const X = (f) => -W / 2 + f * W, h = 9.7;
      // rez-de-chaussée en retrait sous la galerie à droite : deux corps à gauche, l'étage plein au-dessus
      corps(A, X(0.3), W * 0.6, 3.2, D, enduit);
      A.box(W, h - 3.2, D, 0, 3.2 + (h - 3.2) / 2, -D / 2, enduit);
      corps(A, X(0.8), W * 0.4, 3.2, D - 1.8, sombre, -1.8);
      for (const f of [0.66, 0.76, 0.87, 0.975]) A.add(new THREE.CylinderGeometry(0.11, 0.13, 2.9, 12), pierre, X(f), 1.45, -0.2);
      A.box(W * 0.41, 0.16, 0.12, X(0.795), 2.98, 0.03, bois);
      // fenêtres à encadrement de pierre (chaînage irrégulier), deux étages
      for (const y of [4.75, 7.35]) for (const f of [0.26, 0.74]) {
        const x = X(f);
        A.box(0.64, 1.34, 0.05, x, y, 0.02, pierre);
        for (let i = 0; i < 4; i += 1) for (const c of [-1, 1]) A.box(i % 2 ? 0.14 : 0.24, 0.26, 0.06, x + c * (0.36 + (i % 2 ? 0 : 0.04)), y - 0.5 + i * 0.33, 0.03, pierre);
        A.box(0.8, 0.14, 0.08, x, y + 0.75, 0.04, pierre); A.box(0.84, 0.1, 0.18, x, y - 0.72, 0.08, pierre);
        A.box(0.54, 1.2, 0.05, x, y, 0.06, bois); A.box(0.42, 1.08, 0.04, x, y, 0.08, VITRE()); A.box(0.05, 1.08, 0.03, x, y, 0.11, bois);
        eclat(A, x, y, 0.42, 1.08, 0.135);
        A.box(0.17, 1.02, 0.015, x - 0.11, y, 0.104, toile);
      }
      // porte en bois dans son encadrement, panneau clair, poignée, seuil
      const px = X(0.33);
      A.box(1.2, 2.55, 0.1, px, 1.28, 0.03, bois); A.box(0.96, 2.4, 0.04, px, 1.2, 0.06, mat(0x6e3820));
      A.box(0.6, 2.2, 0.05, px - 0.1, 1.12, 0.09, bois); A.box(0.14, 1.3, 0.02, px - 0.28, 1.35, 0.12, toile);
      A.box(0.05, 0.18, 0.05, px + 0.12, 1.05, 0.14, mat(0xc9a43a, { metalness: 0.6 })); A.box(1.2, 0.08, 0.35, px, 0.04, 0.18, gris);
      // stores clairs (porte et boutique), enseigne en toile, lambrequins
      for (const [cx, w] of [[px, W * 0.4], [X(0.79), W * 0.44]]) {
        A.quad([cx - w / 2, 3.35, 0.05], [cx + w / 2, 3.35, 0.05], [cx + w / 2, 3.05, 0.75], [cx - w / 2, 3.05, 0.75], toile);
        A.box(w, 0.06, 0.06, cx, 3.37, 0.06, gris); A.box(w, 0.28, 0.03, cx, 2.9, 0.75, toile);
      }
      enseigne(S, "“WEISS”  Chaussures - Vêtements de sport", W * 0.43, 0.32, X(0.79), 2.9, 0.775, "#eeece6", "#333333");
      // chaînage d'angle, lanterne sur potence à gauche, descente et câble
      for (let y = 3.5; y < h - 0.3; y += 0.42) A.box(Math.round(y / 0.42) % 2 ? 0.22 : 0.34, 0.36, 0.04, W / 2 - 0.14, y, 0.02, pierre);
      cable(A, [W / 2, 3.9, 0.02], [W / 2 + 0.55, 3.9, 0.02], 0.02, 0x222222);
      cable(A, [X(0.995), h - 0.2, 0.06], [X(0.995), 3.4, 0.06], 0.05, 0x777a7d); cable(A, [-W / 2, 3.75, 0.06], [W / 2, 3.9, 0.06]);
      // toit (hors cadre des photos : deux pans simples, débord)
      const t = mat(0x6b6460);
      A.quad([-W / 2 - 0.2, h, 0.35], [W / 2 + 0.2, h, 0.35], [W / 2 + 0.2, h + 1.6, -D / 2], [-W / 2 - 0.2, h + 1.6, -D / 2], t);
      A.quad([-W / 2 - 0.2, h + 1.6, -D / 2], [W / 2 + 0.2, h + 1.6, -D / 2], [W / 2 + 0.2, h, -D - 0.2], [-W / 2 - 0.2, h, -D - 0.2], t);
      for (const x of [-W / 2, W / 2]) A.tri([[x, h, 0], [x, h + 1.6, -D / 2], [x, h, -D]], enduit);
    },
  },
  // ——— Ancien transformateur à tour : panneaux clairs, aile basse en appentis, tour à six ouïes, abribus en bois devant
  201: {
    arete: 0,
    plan(A, S, W, D, { THREE, mat, corps, enseigne, VITRE, cable }) {
      const beton = mat(0xe6e3d8, { emissive: 0x1c1b18 }), joint = mat(0xaaa79c), socle = mat(0xb4b0a4), porte = mat(0xbdb6a6), fer = mat(0x3c3f42), bord = mat(0x8a5a40), tuile = mat(0x57504c), bois = mat(0x5a4334), ardoise = mat(0x55585c), jaune = mat(0xe0b31e);
      const k = W / 7, tg = -0.7 * k, td = W / 2;            // tour : de tg à td
      // aile basse (toit en appentis qui monte vers la tour)
      const bg = 4.9, bd = 6.3;
      corps(A, (-W / 2 + tg) / 2, tg + W / 2, bg, D, beton);
      A.tri([[-W / 2, bg, 0], [tg, bg, 0], [tg, bd, 0]], beton); A.tri([[-W / 2, bg, -D], [tg, bd, -D], [tg, bg, -D]], beton);
      A.quad([-W / 2 - 0.3, bg - 0.06, 0.35], [tg, bd + 0.12, 0.35], [tg, bd + 0.12, -D - 0.2], [-W / 2 - 0.3, bg - 0.06, -D - 0.2], tuile);
      cable(A, [-W / 2 - 0.3, bg - 0.12, 0.36], [tg, bd + 0.06, 0.36], 0.07, 0x8a5a40);
      // tour et son toit à deux pans
      const tw = td - tg, tx = (tg + td) / 2, eg = 7.9, ft = 8.9, fx = tx - 0.4;
      corps(A, tx, tw, eg, D, beton);
      for (const z of [0, -D]) A.tri([[tg, eg, z], [td, eg, z], [fx, ft, z]], beton);
      A.quad([tg - 0.25, eg - 0.1, 0.35], [fx, ft + 0.1, 0.35], [fx, ft + 0.1, -D - 0.2], [tg - 0.25, eg - 0.1, -D - 0.2], tuile);
      A.quad([fx, ft + 0.1, 0.35], [td + 0.35, eg - 0.1, 0.35], [td + 0.35, eg - 0.1, -D - 0.2], [fx, ft + 0.1, -D - 0.2], tuile);
      cable(A, [tg - 0.25, eg - 0.14, 0.36], [fx, ft + 0.06, 0.36], 0.08, 0x8a5a40); cable(A, [fx, ft + 0.06, 0.36], [td + 0.35, eg - 0.14, 0.36], 0.08, 0x8a5a40);
      // joints des panneaux et socle
      for (let x = -W / 2 + 0.7; x < W / 2; x += 0.7) A.box(0.015, x < tg ? bg : eg, 0.008, x, (x < tg ? bg : eg) / 2, 0.004, joint);
      for (const y of [1.2, 2.45, 3.7, 4.85]) A.box(W, 0.015, 0.008, 0, y, 0.004, joint);
      for (const y of [6.1, 7.3]) A.box(tw, 0.015, 0.008, tx, y, 0.004, joint);
      A.box(W + 0.04, 0.9, 0.03, 0, 0.45, 0.012, socle);
      // porte métallique à deux vantaux, encadrement, auvent plat, affichettes, poignée, seuil
      const px = -1.47 * k;
      A.box(1.75, 2.95, 0.12, px, 1.47, 0.04, socle); A.box(1.95, 0.14, 0.3, px, 3.0, 0.12, socle);
      for (const c of [-1, 1]) { A.box(0.72, 2.65, 0.04, px + c * 0.37, 1.36, 0.12, porte); A.box(0.72, 0.03, 0.012, px + c * 0.37, 1.3, 0.146, fer); }
      A.box(0.02, 2.65, 0.02, px, 1.36, 0.14, fer); A.box(0.05, 0.16, 0.05, px - 0.08, 1.3, 0.17, fer); A.box(1.7, 0.08, 0.3, px, 0.04, 0.2, socle);
      for (const [dx, y, w, h, c] of [[-0.35, 2.15, 0.32, 0.24, 0x2b2b2b], [-0.35, 1.82, 0.32, 0.16, 0x1f4fa0], [0.35, 2.02, 0.34, 0.5, 0xf2f2ee]]) A.box(w, h, 0.012, px + dx, y, 0.147, mat(c));
      // petite fenêtre à barreaux au-dessus de la porte
      const wx = -1.45 * k;
      A.box(1.2, 0.76, 0.05, wx, 3.8, 0.02, socle); A.box(1.08, 0.64, 0.03, wx, 3.8, 0.05, VITRE());
      for (let i = -2; i <= 2; i += 1) A.box(0.04, 0.64, 0.02, wx + i * 0.18, 3.8, 0.08, fer);
      // deux groupes de trois ouïes rondes
      for (const gx of [0.8 * k, 2.4 * k]) {
        A.box(0.95, 0.4, 0.05, gx, 6.45, 0.015, socle);
        for (const i of [-1, 0, 1]) A.add(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 14), mat(0x1b1c1e), gx + i * 0.28, 6.45, 0.05, 0, Math.PI / 2);
      }
      for (const x of [2.05 * k, 2.25 * k]) A.box(0.02, 0.4, 0.02, x, 5.1, 0.04, fer);
      // abribus en bois : poteaux, fond de planches, banc, toit à deux pans, poubelles jaunes à droite
      const g = -0.05 * k, d = 3.9 * k, m = (g + d) / 2, z = 1.8;
      for (const x of [g + 0.2, d - 0.2]) { A.box(0.16, 2.6, 0.16, x, 1.3, z, bois); A.box(0.14, 2.6, 0.14, x, 1.3, 0.15, bois); A.box(0.1, 0.1, z, x, 2.55, z / 2, bois); }
      for (let x = g + 0.35; x < d - 0.3; x += 0.2) A.box(0.18, 2.3, 0.04, x, 1.2, 0.18, bois);
      A.box(d - g - 0.6, 0.08, 0.4, m, 0.5, 0.45, bois); A.box(d - g - 0.6, 0.08, 0.05, m, 0.85, 0.22, bois);
      for (const x of [g + 0.2, d - 0.2]) for (let y = 0.25; y < 1.3; y += 0.2) A.box(0.04, 0.15, z - 0.2, x, y, z / 2 + 0.05, bois);
      A.box(d - g, 0.14, 0.14, m, 2.6, z, bois); A.box(0.1, 1.0, 0.1, m, 3.15, z, bois);
      for (const s of [-1, 1]) {
        const bx = m + s * ((d - g) / 2 + 0.35);
        A.quad([bx, 2.45, z + 0.35], [m, 3.8, z + 0.35], [m, 3.8, 0.1], [bx, 2.45, 0.1], ardoise);
        cable(A, [bx, 2.42, z + 0.35], [m, 3.76, z + 0.35], 0.06, 0x8b8880); cable(A, [m, 3.3, z], [m + s * (d - g) * 0.3, 2.65, z], 0.05, 0x5a4334);
      }
      for (const x of [d + 0.25, d + 0.65]) A.box(0.32, 0.6, 0.25, x, 1.05, 1.5, jaune);
    },
  },
  // ——— Chalet en retrait, caché en partie par les arbres : rez crépi crème, étage en bois sombre à balcon, grand toit sombre
  197: {
    arete: 0,
    plan(A, S, W, D, { mat, corps, fenetre, volet, cable }) {
      const crepi = mat(0xd6cdb0), bois = mat(0x2f241d), rouge = mat(0x6e3a28), toit = mat(0x2e2f2c), rive = mat(0x2f4a3a), noir = mat(0x17130f);
      const X = (f) => -W / 2 + f * W, rez = 3.0, egout = 5.8, faite = 8.6;
      corps(A, 0, W, rez, D, crepi);
      A.box(W, egout - rez, D, 0, (rez + egout) / 2, -D / 2, bois);
      for (let x = -W / 2 + 0.3; x < W / 2; x += 0.3) A.box(0.015, egout - rez, 0.01, x, (rez + egout) / 2, 0.006, noir);
      for (const z of [0, -D]) A.tri([[-W / 2, egout, z], [W / 2, egout, z], [0, faite, z]], bois);
      for (const s of [-1, 1]) {
        const bx = s * (W / 2 + 0.8), by = egout - 0.8 * (faite - egout) / (W / 2);
        A.quad([bx, by + 0.1, 0.9], [0, faite + 0.2, 0.9], [0, faite + 0.2, -D - 0.5], [bx, by + 0.1, -D - 0.5], toit);
        cable(A, [bx, by + 0.06, 0.92], [0, faite + 0.16, 0.92], 0.1, 0x2f4a3a);
      }
      A.box(0.16, 0.16, 0.9, 0, faite, 0.4, rive);
      // rez : fenêtre à volet fermé, deux entrées en renfoncement
      volet(A, X(0.29), 1.55, 1.3, 1.2, 0.06, 0x3a2a1e); A.box(1.5, 0.12, 0.18, X(0.29), 0.9, 0.08, mat(0xbdb5a6));
      for (const [f, w] of [[0.66, 1.3], [0.84, 1.0]]) { A.box(w + 0.16, 2.3, 0.06, X(f), 1.15, 0.01, mat(0xbdb5a6)); A.box(w, 2.2, 0.05, X(f), 1.1, 0.045, noir); A.box(w * 0.5, 2.05, 0.03, X(f) - w * 0.2, 1.05, 0.08, bois); }
      // étage : balcon brun rouge sur la droite, fenêtres
      for (const f of [0.3, 0.62, 0.82]) fenetre(A, X(f), 4.45, 0.9, 1.1, 0);
      const bw = W * 0.55, bx = X(0.7);
      A.box(bw, 0.14, 1.0, bx, rez + 0.07, 0.5, bois); A.box(bw, 0.1, 0.1, bx, rez + 1.0, 1.0, rouge);
      for (let x = bx - bw / 2 + 0.1; x <= bx + bw / 2; x += 0.22) A.box(0.14, 0.9, 0.04, x, rez + 0.55, 1.0, rouge);
      for (const x of [bx - bw / 2, bx, bx + bw / 2]) A.box(0.1, egout - rez, 0.1, x, (rez + egout) / 2, 0.98, bois);
    },
  },
  // ——— Caché derrière la palissade et les sapins : seul le toit clair se voit. Murs volontairement sans ouvertures (rien d'observé).
  207: {
    arete: 0,
    plan(A, S, W, D, { mat, corps }) {
      const mur = mat(0xcfc7b4), toit = mat(0xa89f8c), egout = 7.4, faite = 9.2;
      corps(A, 0, W, egout, D, mur);
      for (const z of [0, -D]) A.tri([[-W / 2, egout, z], [W / 2, egout, z], [0, faite, z]], mur);
      for (const s of [-1, 1]) A.quad([s * (W / 2 + 0.4), egout - 0.2, 0.4], [0, faite + 0.12, 0.4], [0, faite + 0.12, -D - 0.4], [s * (W / 2 + 0.4), egout - 0.2, -D - 0.4], toit);
    },
  },
};
