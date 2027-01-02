// Bâtiments de eva (renfort de la zone E4). Emprises : 1195, 1740, 1742, 1741. Seul eva écrit ce fichier. Aucun import.
// Photos : images/travail_indien/ 151445, 151450, 151455. Proportions estimées à l'œil (NON mesurées). Aucun logo ni texture reprise.
// PTS = contour réel de chaque emprise dans le repère de sa façade (x vers la droite, z vers la rue), tiré de villard-5m.bati.json.
const PTS = {"1195":[[-59.2,-21.72],[-50.1,-32.49],[-31.03,-17.99],[11.71,-16.34],[11.42,-2.55],[7.73,-2.4],[7.64,0.0],[-7.64,0.0],[-7.62,-2.48],[-10.8,-2.52],[-10.68,-4.0],[-13.15,-4.17],[-13.27,-2.69],[-16.52,-2.95],[-16.68,-0.48],[-31.1,-0.87],[-31.15,-3.28],[-34.39,-3.68],[-34.36,-4.67],[-41.32,-9.53],[-42.21,-8.43],[-44.76,-10.29],[-46.38,-8.65],[-57.51,-17.56],[-56.32,-19.21]],"1740":[[3.97,0.0],[-3.97,0.0],[-3.99,-0.94],[-7.04,-0.92],[-7.01,-6.97],[-4.09,-6.96],[-4.07,-9.52],[3.84,-9.66]],"1742":[[5.54,-9.52],[5.44,-6.96],[2.53,-7.06],[2.31,-1.01],[5.37,-0.94],[5.35,-0.0],[-5.35,-0.0],[-5.45,-9.46],[1.67,-12.37]],"1741":[[-7.07,-8.89],[4.22,-8.95],[4.26,0.0],[-4.26,0.0],[-4.54,-4.88],[-7.1,-4.9]]};

// Murs le long du contour, du sol (−3, pour le talus) jusqu'à haut(x, z), et couverture débordante.
function volume(A, THREE, P, haut, mur, toit, deb = 0.45) {
  const n = P.length;
  const sens = Math.sign(P.reduce((s, p, i) => s + p[0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * p[1], 0));
  const aretes = P.map((a, i) => {
    let [p, q] = [a, P[(i + 1) % n]];
    if (sens > 0) [p, q] = [q, p];                 // parcours qui donne une normale vers l'extérieur
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return { p, q, L, ux: (q[0] - p[0]) / L, uz: (q[1] - p[1]) / L, nx: -(q[1] - p[1]) / L, nz: (q[0] - p[0]) / L };
  });
  for (const { p, q, nx, nz, ux, uz, L } of aretes) {
    A.quad([p[0], -3, p[1]], [q[0], -3, q[1]], [q[0], haut(...q), q[1]], [p[0], haut(...p), p[1]], mur);
    // rive de toit : planche débordante qui suit la pente
    const o = (v, d, dy) => [v[0] + nx * d, haut(...v) + dy, v[1] + nz * d];
    A.quad(o(p, deb, 0.02), o(q, deb, 0.02), o(q, deb, 0.24), o(p, deb, 0.24), toit);
    A.quad(o(p, 0, 0.22), o(p, deb, 0.02), o(q, deb, 0.02), o(q, 0, 0.22), toit);
    A.quad(o(p, deb, 0.24), o(q, deb, 0.24), o(q, 0, 0.3), o(p, 0, 0.3), toit);
    void ux; void uz; void L;
  }
  const v2 = P.map(([x, z]) => new THREE.Vector2(x, z));
  for (const t of THREE.ShapeUtils.triangulateShape(v2, [])) {
    let s = t.map((i) => [P[i][0], haut(...P[i]) + 0.28, P[i][1]]);
    const ny = (s[1][2] - s[0][2]) * (s[2][0] - s[0][0]) - (s[1][0] - s[0][0]) * (s[2][2] - s[0][2]);
    if (ny < 0) s = [s[0], s[2], s[1]];
    A.tri(s, toit);
  }
  return aretes;
}

// Pose un élément contre une arête : u = position le long du mur, y = hauteur, d = saillie.
const sur = (A, e, u, y, d, w, h, ep, m) => A.box(w, h, ep, e.p[0] + e.ux * u + e.nx * d, y, e.p[1] + e.uz * u + e.nz * d, m, Math.atan2(e.nx, e.nz));

export default {
  // ——— Grande résidence sur le talus : enduit crème, étage haut et pignons en bois, longs balcons à barreaux, toit gris
  1195: {
    arete: 6,
    plan(A, S, W, D, { THREE, mat, VITRE }) {
      const creme = mat(0xd8cdb4), bois = mat(0x7a5236), fonce = mat(0x4a3224), toit = mat(0x6d7276, { metalness: 0.4 }), fer = mat(0x3c3f42), blanc = mat(0xe8e4da);
      const egout = 11.2;
      const aretes = volume(A, THREE, PTS[1195], () => egout, creme, toit, 0.7);
      for (const e of aretes) {
        if (e.L < 2.4) continue;
        const rue = e.nz > -0.2;                      // côtés visibles depuis la rue
        sur(A, e, e.L / 2, 9.9, 0.03, e.L - 0.06, 2.5, 0.06, bois);          // bandeau de bois du dernier étage
        const nb = Math.max(1, Math.floor(e.L / 2.7));
        for (const y of [1.5, 4.3, 7.1, 9.9]) {
          for (let i = 0; i < nb; i += 1) {
            const u = (i + 0.5) * e.L / nb;
            sur(A, e, u, y, 0.07, 1.35, 1.75, 0.05, blanc); sur(A, e, u, y, 0.11, 1.2, 1.6, 0.05, VITRE());
            sur(A, e, u, y, 0.15, 0.05, 1.6, 0.04, blanc); sur(A, e, u - 0.88, y, 0.1, 0.36, 1.7, 0.07, fonce);
          }
          if (!rue || y < 4) continue;
          const sol = y - 1.05;                       // balcon filant : dalle, lisse, barreaux
          sur(A, e, e.L / 2, sol, 0.55, e.L, 0.14, 1.1, fonce); sur(A, e, e.L / 2, sol + 1.0, 1.08, e.L, 0.09, 0.09, fer);
          for (let u = 0.1; u < e.L; u += 0.24) sur(A, e, u, sol + 0.52, 1.08, 0.04, 0.92, 0.04, fer);
          for (let u = 0.15; u < e.L; u += 2.7) sur(A, e, u, sol + 1.4, 1.06, 0.12, 2.8, 0.12, bois);
        }
      }
      // pignon en bois au-dessus de la façade principale
      const h = 3.4, d = 6;
      A.tri([[-W / 2, egout, 0.05], [W / 2, egout, 0.05], [0, egout + h, 0.05]], bois);
      for (const s of [-1, 1]) {
        const a = [s * (W / 2 + 0.6), egout - 0.1, 0.9], b = [0, egout + h + 0.2, 0.9], c = [0, egout + h + 0.2, -d], e = [s * (W / 2 + 0.6), egout - 0.1, -d];
        if (s < 0) A.quad(a, b, c, e, toit); else A.quad(a, e, c, b, toit);
      }
      for (const x of [-1.6, 1.6]) { A.box(1.1, 1.2, 0.06, x, egout + 0.9, 0.09, blanc); A.box(0.95, 1.05, 0.06, x, egout + 0.9, 0.12, VITRE()); }
    },
  },
  // ——— Maison brune (corps principal) : bardage horizontal, toit en pente montant vers la droite, grande baie à cadre blanc, balcon plein
  1742: {
    arete: 5,
    plan(A, S, W, D, { THREE, mat, VITRE, eclat, cable }) {
      const brun = mat(0x5b4a3e), ligne = mat(0x46382f), toit = mat(0x3d4144, { metalness: 0.4 }), blanc = mat(0xe9e7e0), socle = mat(0xaeb0ad), balcon = mat(0x4a3d35);
      const haut = (x) => 4.3 + (x + W / 2) * 0.13;
      const aretes = volume(A, THREE, PTS[1742], haut, brun, toit, 0.6);
      for (const e of aretes) {
        if (e.L < 1) continue;
        for (let y = 1.5; y < 4.2; y += 0.2) sur(A, e, e.L / 2, y, 0.012, e.L, 0.02, 0.02, ligne);
        sur(A, e, e.L / 2, -0.5, 0.04, e.L, 3.6, 0.08, socle);                 // soubassement gris
      }
      // baie : cadre blanc, deux vantaux sombres, meneau
      A.box(5.4, 1.75, 0.08, 0.4, 2.85, 0.06, blanc);
      for (const [x, w] of [[-1.35, 1.5], [1.6, 2.7]]) { A.box(w, 1.45, 0.06, x, 2.85, 0.1, VITRE()); eclat(A, x, 2.85, w, 1.45, 0.14); }
      A.box(0.06, 1.45, 0.05, 1.6, 2.85, 0.15, ligne);
      // balcon plein en bois sombre
      A.box(8.2, 0.14, 1.1, 0.2, 1.45, 0.6, balcon); A.box(8.2, 0.95, 0.1, 0.2, 1.95, 1.15, balcon);
      for (let x = -3.8; x <= 4.2; x += 0.22) A.box(0.015, 0.95, 0.012, x, 1.95, 1.21, ligne);
      A.box(0.28, 2.0, 0.05, -W / 2 + 0.7, 2.6, 0.07, blanc);
      for (let x = -W / 2 + 0.6; x < W / 2; x += 1.8) A.box(0.12, 0.14, 0.7, x, haut(x) - 0.08, 0.3, ligne);   // chevrons sous la rive
      A.add(new THREE.CylinderGeometry(0.16, 0.16, 1.6, 10), mat(0xb8bcc0, { metalness: 0.7 }), 1.8, haut(1.8) + 1.0, -1.4);
      A.add(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 10), toit, 1.8, haut(1.8) + 1.85, -1.4);
    },
  },
  // ——— Aile droite de la maison brune : fenêtre à l'étage, porte sombre et soupirail dans le socle gris
  1740: {
    arete: 0,
    plan(A, S, W, D, { THREE, mat, VITRE, eclat, cable }) {
      const brun = mat(0x5b4a3e), ligne = mat(0x46382f), toit = mat(0x3d4144, { metalness: 0.4 }), blanc = mat(0xe9e7e0), socle = mat(0xaeb0ad), porte = mat(0x2c2f33);
      const aretes = volume(A, THREE, PTS[1740], () => 5.5, brun, toit, 0.5);
      for (const e of aretes) {
        if (e.L < 1) continue;
        for (let y = 1.9; y < 5.4; y += 0.2) sur(A, e, e.L / 2, y, 0.012, e.L, 0.02, 0.02, ligne);
        sur(A, e, e.L / 2, -0.55, 0.04, e.L, 4.5, 0.08, socle);
      }
      A.box(1.55, 1.45, 0.08, 0.6, 3.4, 0.06, blanc);
      A.box(1.3, 1.2, 0.06, 0.6, 3.4, 0.1, VITRE()); eclat(A, 0.6, 3.4, 1.3, 1.2, 0.14); A.box(0.06, 1.2, 0.04, 0.6, 3.4, 0.15, blanc);
      A.box(1.7, 0.09, 0.2, 0.6, 2.63, 0.1, socle);
      A.box(1.25, 2.15, 0.08, 1.9, 0.6, 0.1, blanc); A.box(1.05, 2.0, 0.08, 1.9, 0.55, 0.13, porte); A.box(0.07, 0.07, 0.07, 2.25, 0.55, 0.2, blanc);
      A.box(1.5, 0.1, 0.5, 1.9, -0.45, 0.3, socle);
      A.box(1.1, 0.75, 0.06, -1.7, 0.75, 0.09, porte); for (const x of [-2.05, -1.7, -1.35]) A.box(0.03, 0.75, 0.03, x, 0.75, 0.14, socle);
      cable(A, [-W / 2 + 0.15, 5.4, 0.12], [-W / 2 + 0.15, -0.3, 0.12], 0.05, 0x8d9296);
    },
  },
  // ——— Voisine arrière, presque cachée sur les photos : volume simple, enduit clair et toit gris (détails NON observés)
  1741: {
    arete: 2,
    plan(A, S, W, D, { THREE, mat, fenetre }) {
      const enduit = mat(0xd6d0c4), toit = mat(0x6d7276, { metalness: 0.4 });
      volume(A, THREE, PTS[1741], () => 4.7, enduit, toit, 0.5);
      for (const y of [1.3, 3.5]) for (const x of [-W * 0.25, W * 0.25]) fenetre(A, x, y, 0.95, 1.2, 0, 0x6b4a32);
    },
  },
};
