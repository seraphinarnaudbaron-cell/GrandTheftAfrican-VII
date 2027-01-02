// Bâtiments repères de la zone de Ty (voir claude/vercors-zones/D2.md). Seul Ty écrit ce fichier. Aucun import : les outils arrivent en paramètre.
// Clé = numéro de l'emprise dans villard-5m.bati.json : { arete, largeur?, profMax?, plan(A, S, W, D, O) { … } }
// Formes et couleurs lues à l'œil sur les captures du propriétaire ; hauteurs estimées. Aucune image en texture.

/** Repère d'une face : u le long de la face (vers la droite de qui la regarde), y en hauteur, e = saillie vers l'extérieur. */
function faces(A, W, D) {
  const F = {
    S: { l: W, p: (u, y, e) => [u, y, e], ry: 0 },
    N: { l: W, p: (u, y, e) => [-u, y, -D - e], ry: 0 },
    O: { l: D, p: (u, y, e) => [-W / 2 - e, y, -D / 2 + u], ry: Math.PI / 2 },
    E: { l: D, p: (u, y, e) => [W / 2 + e, y, -D / 2 - u], ry: Math.PI / 2 },
  };
  return (c) => ({ l: F[c].l, boite: (u, y, w, h, m, e = 0.04, ep = 0.08) => A.box(w, h, ep, ...F[c].p(u, y, e), m, F[c].ry), point: F[c].p });
}
/** Toit à deux pans, faîte le long de x, avec les deux pignons. */
function toit2(A, W, D, egout, faite, mur, couverture, debord = 0.5) {
  const z1 = debord, z0 = -D - debord, zm = -D / 2, b = egout - debord * (faite - egout) / (D / 2), x = W / 2 + debord * 0.6;
  A.quad([-x, b, z1], [x, b, z1], [x, faite, zm], [-x, faite, zm], couverture);
  A.quad([x, b, z0], [-x, b, z0], [-x, faite, zm], [x, faite, zm], couverture);
  for (const s of [-1, 1]) A.tri([[s * W / 2, egout, 0], [s * W / 2, egout, -D], [s * W / 2, faite - 0.05, zm]], mur);
}
export default {
  // ——— Grand bâtiment en bois de l'impasse de Meillarot (photos 152236, 152259, 152306)
  1967: {
    arete: 3, profMax: 18,
    plan(A, S, W, D, { mat, VITRE, eclat, cable, lanterne }) {
      const brun = mat(0x80492f), sombre = mat(0x4f4037), latte = mat(0x3a2e27), beton = mat(0xb9b5ad), zinc = mat(0x9aa0a6);
      const alu = mat(0xb6babd), rouge = mat(0x8d3b2c), toit = mat(0x666c73, { roughness: 0.6, metalness: 0.25 }), nervure = mat(0x565b61);
      const egout = 6.4, faite = 9.8, socle = 1.5, face = faces(A, W, D);
      A.box(W, socle + 2, D, 0, socle / 2 - 1, -D / 2, beton);
      A.box(W - 0.04, egout - socle, D - 0.04, 0, (egout + socle) / 2, -D / 2, sombre);
      face("N").boite(0, (egout + socle) / 2, W, egout - socle, brun, 0.02, 0.05);
      toit2(A, W, D, egout, faite, sombre, toit);
      // joints debout de la couverture métallique, faîtière, gouttières
      for (let x = -W / 2 + 0.6; x < W / 2; x += 1.1) for (const s of [1, -1]) {
        const z = s > 0 ? 0.5 : -D - 0.5, b = egout - 0.5 * (faite - egout) / (D / 2);
        cable(A, [x, b + 0.04, z], [x, faite + 0.04, -D / 2], 0.022, 0x565b61);
      }
      A.box(W + 0.7, 0.16, 0.34, 0, faite + 0.05, -D / 2, nervure);
      for (const z of [0.52, -D - 0.52]) A.box(W + 0.6, 0.12, 0.14, 0, egout - 0.38, z, zinc);
      // lames verticales du bardage sur les quatre faces
      for (const c of ["S", "N", "O", "E"]) {
        const f = face(c);
        for (let u = -f.l / 2 + 0.2; u < f.l / 2; u += 0.42) f.boite(u, (egout + socle) / 2, 0.06, egout - socle, c === "N" ? rouge : latte, 0.07, 0.03);
      }
      // pignons : trois hautes baies à montants rouges dans un cadre clair (ouest et est)
      for (const c of ["O", "E"]) {
        const f = face(c);
        f.boite(0, 3.95, 8.6, 4.7, alu, 0.09, 0.1);
        for (const u of [-2.8, 0, 2.8]) {
          f.boite(u, 3.95, 2.2, 4.3, VITRE(), 0.15);
          for (const d of [-1.1, -0.37, 0.37, 1.1]) f.boite(u + d, 3.95, 0.11, 4.4, rouge, 0.2);
          for (const y of [2.6, 4.9]) f.boite(u, y, 2.3, 0.09, rouge, 0.2);
        }
        f.boite(0, 1.6, 8.9, 0.16, alu, 0.18, 0.3);
      }
      // côté nord (vu du portail) : travées de fenêtres hautes, pilastres de bois
      const n = face("N");
      for (let u = -W / 2 + 2.2; u < W / 2 - 1.5; u += 3.4) {
        n.boite(u, 3.6, 1.3, 3.5, alu, 0.11); n.boite(u, 3.6, 1.1, 3.3, VITRE(), 0.15);
        n.boite(u, 3.6, 0.07, 3.3, rouge, 0.19); n.boite(u, 4.3, 1.1, 0.07, rouge, 0.19);
        n.boite(u - 1.7, 3.95, 0.24, 4.9, rouge, 0.14, 0.18);
      }
      // côté sud (impasse) : grandes vitres et treille métallique à lisses horizontales
      const s = face("S");
      for (let u = -W / 2 + 2.6; u < W / 2 - 1.5; u += 3.9) {
        for (const y of [2.7, 4.95]) { s.boite(u, y, 2.5, 1.55, alu, 0.11); s.boite(u, y, 2.3, 1.38, VITRE(), 0.15); s.boite(u, y, 0.07, 1.38, alu, 0.19); }
        eclat(A, u, 2.7, 2.3, 1.38, 0.2);
      }
      for (let u = -W / 2 + 0.7; u <= W / 2; u += 3.9) { s.boite(u, 3.55, 0.12, 4.3, zinc, 0.85, 0.12); for (const y of [2.2, 4.0]) s.boite(u, y, 0.08, 0.08, zinc, 0.45, 0.85); }
      for (const y of [3.7, 4.05, 5.35, 5.7]) s.boite(0, y, W - 0.6, 0.07, zinc, 0.9, 0.05);
      // muret de gabions au pied, garde-corps de la rampe, lampe
      for (let u = -W / 2 + 2; u < W / 2 - 6; u += 1.3) s.boite(u, 0.45, 1.25, 0.9, mat(u % 2.6 > 0 ? 0x8b877e : 0x97928a), 2.6, 0.6);
      for (let u = -W / 2 + 2; u < W / 2 - 4; u += 1.6) s.boite(u, 1.4, 0.05, 1.0, zinc, 2.6, 0.05);
      s.boite(-2, 1.9, W - 8, 0.06, zinc, 2.6, 0.06);
      lanterne(A, -W / 2 + 0.9, 4.6, 0);
      cable(A, [-W / 2 + 0.15, egout - 0.4, 0.5], [-W / 2 + 0.15, 0.1, 0.12], 0.06, 0x9aa0a6);
    },
  },
  // ——— Halle sombre derrière le portail (photos 152255, 152259)
  1128: {
    arete: 2, profMax: 54,
    plan(A, S, W, D, { mat, VITRE }) {
      const bois = mat(0x4a3d33), latte = mat(0x362c25), noir = mat(0x2a2a2c), blanc = mat(0xd9dbd8), face = faces(A, W, D);
      const g = 4.9, d = 4.3, faite = 6.9, x = W * 0.12;
      A.box(W, g + 1, D, 0, (g - 1) / 2 - 0.3, -D / 2, bois);
      // pignon dissymétrique, toit à large débord
      for (const z of [0, -D]) { A.tri([[-W / 2, g - 0.6, z], [x, g - 0.6, z], [x, faite, z]], bois); A.tri([[x, g - 0.6, z], [W / 2, g - 0.6, z], [x, faite, z]], bois); }
      for (const [xa, ya] of [[-W / 2 - 0.9, g - 0.4], [W / 2 + 1.4, d - 0.1]]) A.quad([xa, ya, 1.1], [x, faite + 0.2, 1.1], [x, faite + 0.2, -D - 0.6], [xa, ya, -D - 0.6], noir);
      for (const c of ["S", "O", "E", "N"]) { const f = face(c); for (let u = -f.l / 2 + 0.2; u < f.l / 2; u += 0.45) f.boite(u, 2.2, 0.07, 4.6, latte, 0.04, 0.04); }
      const s = face("S");
      s.boite(-W * 0.2, 3.4, 4.2, 2.6, mat(0x8e9296), 0.08); s.boite(-W * 0.2, 3.4, 3.9, 2.35, blanc, 0.11);
      for (let i = 0; i < 5; i++) s.boite(-W * 0.2 - 1.2 + (i % 3) * 1.2, 4.1 - Math.floor(i / 3) * 1.1, 0.7, 0.3, mat(0x8fa3a8), 0.16, 0.02);
      s.boite(W * 0.16, 4.0, 2.6, 0.95, mat(0x8e9296), 0.08); s.boite(W * 0.16, 4.0, 2.35, 0.72, VITRE(), 0.11);
      // auvent latéral sur contrefiches
      for (const z of [-0.6, -6, -11]) { A.box(0.18, 3.6, 0.18, W / 2 + 1.6, 1.8, z, noir); A.box(1.7, 0.14, 0.14, W / 2 + 0.8, 3.4, z, noir); }
      A.quad([W / 2, 4.2, 0.4], [W / 2 + 2.1, 3.5, 0.4], [W / 2 + 2.1, 3.5, -12], [W / 2, 4.2, -12], noir);
    },
  },
  // ——— Maison derrière le mur ouest du cimetière (photos 152219, 152225)
  846: {
    arete: 2, profMax: 9,
    plan(A, S, W, D, { mat, fenetre, corps }) {
      const crepi = mat(0xd9ccb4), toit = mat(0x55524f), brique = mat(0xe4ddd0);
      corps(A, 0, W, 3.6, D, crepi);
      toit2(A, W, D, 3.6, 6.0, crepi, toit, 0.6);
      for (const x of [-4.5, -1.5, 1.5, 4.5]) fenetre(A, x, 1.6, 1.0, 1.2, 0, 0x6b4a34);
      for (const x of [-3, 2.5]) { A.box(0.9, 0.7, 0.9, x, 4.7, -D * 0.25, mat(0x3a4650)); A.box(1.1, 0.1, 1.1, x, 5.1, -D * 0.25, toit); }
      A.box(0.7, 1.5, 0.7, W * 0.2, 6.2, -D / 2, brique); A.box(0.9, 0.12, 0.9, W * 0.2, 7.0, -D / 2, toit);
    },
  },
};
