// Bâtiments de su (renfort de la zone C3, #824). Emprises : 206, 204, 680, 675. Seul su écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489). Proportions estimées à l'œil sur les captures (NON mesurées).
// 206 n'est PAS modélisée : sur 145902 et 145854 elle est entièrement cachée par la haie, rien n'est inventé (le bâtiment générique reste).
// Contours des emprises dans le repère de la façade (x à droite, z vers la rue), calculés depuis villard-5m.bati.json.
const P680 = [[-8.16, -13.12], [-6.76, -13.05], [4.17, -12.4], [4.58, -12.43], [4.21, 0.0], [-4.21, 0.0], [-4.13, 2.18], [-8.49, 2.34], [-8.51, 0.03]];
const P675 = [[3.02, -14.38], [2.74, -7.94], [2.7, -6.87], [2.74, -6.52], [2.69, -5.31], [2.55, -2.48], [2.52, 0.0], [-2.52, 0.0], [-2.52, -1.42], [-5.04, -1.17], [-4.94, 0.05], [-10.9, 0.67], [-11.18, -0.14], [-12.85, -5.49], [-13.42, -7.61], [-14.73, -11.72], [-14.99, -12.67], [-12.45, -13.2], [-11.93, -13.36], [-9.46, -13.97], [-6.93, -14.36], [-4.73, -14.36], [-3.95, -14.35], [-0.59, -14.52], [1.67, -14.44]];

/** Murs du contour, fenêtres par niveau sur les pans assez larges. `baie(x, y, z, ry, i, j)` dessine une ouverture. */
function murs(A, THREE, P, h, m, niveaux, baie) {
  const aire = P.reduce((s, p, i) => s + p[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * p[1], 0);
  P.forEach((a, i) => {
    const c = P[(i + 1) % P.length], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz);
    A.quad([a[0], -2, a[1]], [c[0], -2, c[1]], [c[0], h, c[1]], [a[0], h, a[1]], m);
    if (L < 1.9 || !baie) return;
    const k = aire > 0 ? 1 : -1, nx = k * dz / L, nz = -k * dx / L, ry = Math.atan2(nx, nz), n = Math.max(1, Math.floor(L / 2.6));
    for (let j = 0; j < n; j += 1) for (let e = 0; e < niveaux.length; e += 1) {
      const t = (j + 0.5) / n;
      baie(a[0] + dx * t + nx * 0.04, niveaux[e], a[1] + dz * t + nz * 0.04, ry, j, e);
    }
  });
}
/** Toit à pans : du bord vers le point central, relevé de `haut`. */
function toit(A, P, h, haut, m) {
  const cx = P.reduce((s, p) => s + p[0], 0) / P.length, cz = P.reduce((s, p) => s + p[1], 0) / P.length;
  P.forEach((a, i) => { const c = P[(i + 1) % P.length]; A.tri([[a[0], h, a[1]], [c[0], h, c[1]], [cx, h + haut, cz]], m); });
}
/** Boîte posée contre un mur orienté `ry`, décalée de `u` le long du mur et `v` vers l'extérieur. */
const contre = (A, x, y, z, ry, u, v, w, hh, d, m) => A.box(w, hh, d, x + Math.cos(ry) * u + Math.sin(ry) * v, y, z - Math.sin(ry) * u + Math.cos(ry) * v, m, ry);

export default {
  // ——— Conteneurs de tri semi-enterrés en bardage bois, couvercles gris, vert et orange (145939, 145933)
  204: {
    arete: 0,
    plan(A, S, W, D, { THREE, mat }) {
      const bois = mat(0x8a7458), latte = mat(0x5f503d), gris = mat(0x6f7478), beton = mat(0xb4afa4);
      A.box(W + 0.5, 0.12, D + 0.9, 0, 0.03, -D / 2, beton);
      [[-0.8, -0.35, 0x6f7478], [0.8, -0.35, 0xd98a1f], [-0.8, -1.65, 0x3f8a3a], [0.8, -1.65, 0x6f7478]].forEach(([x, z, couvercle]) => {
        A.add(new THREE.CylinderGeometry(0.64, 0.64, 1.15, 16), bois, x, 0.66, z);
        for (let i = 0; i < 16; i += 1) { const t = i * Math.PI / 8; A.box(0.03, 1.15, 0.03, x + Math.sin(t) * 0.645, 0.66, z + Math.cos(t) * 0.645, latte, t); }
        A.add(new THREE.CylinderGeometry(0.68, 0.68, 0.1, 16), gris, x, 1.28, z);
        A.add(new THREE.CylinderGeometry(0.45, 0.55, 0.14, 16), mat(couvercle), x, 1.39, z);
        A.box(0.28, 0.07, 0.1, x, 1.49, z, mat(0x2b2e31));
      });
    },
  },
  // ——— Immeuble crème à volets gris-vert, soubassement crépi et bandeau sombre ; « Chez Mamie » au pied (145053, 145046)
  680: {
    arete: 4,
    plan(A, S, W, D, { THREE, mat, VITRE, pot, lanterne, enseigne, cable }) {
      const creme = mat(0xd9ccb4), crepi = mat(0xcbbd9f), bandeau = mat(0x4a463f), cadre = mat(0xf1eee6), appui = mat(0xb9b0a0), H = 12.4;
      const volets = [mat(0x6f7a72), mat(0x7f8f6c)], joint = mat(0x454d47);
      murs(A, THREE, P680, H, creme, [5.0, 7.9, 10.7], (x, y, z, ry, j, e) => {
        contre(A, x, y, z, ry, 0, 0, 1.0, 1.45, 0.06, cadre);
        contre(A, x, y, z, ry, 0, 0.04, 0.82, 1.28, 0.04, VITRE());
        contre(A, x, y, z, ry, 0, 0.07, 0.06, 1.3, 0.03, cadre);
        contre(A, x, y - 0.8, z, ry, 0, 0.08, 1.2, 0.09, 0.2, appui);
        const v = volets[(j + e) % 3 === 2 ? 1 : 0];
        for (const s of [-1, 1]) {
          contre(A, x, y, z, ry, s * 0.77, 0.04, 0.5, 1.45, 0.07, v);
          for (const dy of [-0.45, 0, 0.45]) contre(A, x, y + dy, z, ry, s * 0.77, 0.085, 0.44, 0.05, 0.02, joint);
        }
      });
      murs(A, THREE, P680.map(([x, z]) => [x * 1.006, z > -0.5 ? z + 0.04 : z]), 3.25, crepi, [], null);
      A.box(W + 0.1, 0.16, 0.22, 0, 3.32, 0.1, bandeau);
      toit(A, P680, H, 2.2, mat(0x55504c));
      cable(A, [W / 2 - 0.15, H, 0.08], [W / 2 - 0.15, 0.1, 0.08], 0.05, 0x9b958a);
      cable(A, [-W / 2, 6.45, 0.09], [W / 2, 6.3, 0.09]);
      lanterne(A, 0.4, 2.5, 0.05);
      // panneau rouge sur deux poteaux, parasol rouge fermé, table et pot
      for (const x of [-3.6, -1.9]) A.box(0.09, 1.9, 0.09, x, 0.95, 1.1, mat(0x8d8578));
      A.box(1.6, 1.25, 0.06, -2.75, 1.15, 1.1, mat(0xb52a24));
      enseigne(S, "CHEZ MAMIE", 1.5, 0.34, -2.75, 0.85, 1.14, "#b52a24", "#f4efe4");
      A.box(0.06, 2.3, 0.06, -0.9, 1.15, 1.2, mat(0x3b3430));
      A.add(new THREE.ConeGeometry(0.34, 1.5, 8), mat(0xa8242a), -0.9, 1.75, 1.2);
      A.box(1.1, 0.06, 0.6, 0.9, 0.75, 0.8, mat(0x8a3a30)); for (const x of [0.45, 1.35]) A.box(0.05, 0.75, 0.05, x, 0.37, 0.8, mat(0x2c2c30));
      pot(A, 2.4, 0.5, 0.4);
    },
  },
  // ——— Immeuble de sept niveaux sous échafaudage et filet, cheminées de brique, deux bâches (144933)
  675: {
    arete: 6,
    plan(A, S, W, D, { THREE, mat, VITRE, enseigne }) {
      const enduit = mat(0xcfcbc1), cadre = mat(0xe8e5de), tube = mat(0x8f969c), planche = mat(0x9a825c), H = 23.5;
      murs(A, THREE, P675, H, enduit, [2.0, 5.3, 8.6, 11.9, 15.2, 18.5, 21.6], (x, y, z, ry) => {
        contre(A, x, y, z, ry, 0, 0, 1.15, 1.6, 0.05, cadre); contre(A, x, y, z, ry, 0, 0.035, 0.95, 1.4, 0.03, VITRE());
      });
      toit(A, P675, H, 0.9, mat(0x5a5d60));
      for (const x of [-4.2, -0.6]) { A.box(1.5, 2.6, 0.9, x, H + 1.5, -4, mat(0xb04a32)); A.box(1.7, 0.18, 1.1, x, H + 2.9, -4, mat(0x6e6258)); }
      // échafaudage devant les pans tournés vers la rue : montants, lisses, planchers, filet translucide
      const filet = mat(0xdfe3e6, { transparent: true, opacity: 0.28, depthWrite: false });
      const xs = P675.map((p) => p[0]), g = Math.max(Math.min(...xs), -8), d = Math.min(Math.max(...xs), 8), z = Math.max(...P675.map((p) => p[1])) + 0.9;
      const n = Math.max(2, Math.round((d - g) / 2.4));
      for (let i = 0; i <= n; i += 1) for (const dz of [0, -0.75]) A.box(0.07, H + 1.2, 0.07, g + (d - g) * i / n, (H + 1.2) / 2, z + dz, tube);
      for (let y = 2.2; y < H + 0.5; y += 2.1) { A.box(d - g, 0.06, 0.75, (g + d) / 2, y, z - 0.37, planche); A.box(d - g, 0.05, 0.05, (g + d) / 2, y + 1.0, z, tube); }
      A.quad([g, 2.4, z + 0.06], [d, 2.4, z + 0.06], [d, H + 1, z + 0.06], [g, H + 1, z + 0.06], filet);
      A.box(7.4, 1.4, 0.05, (g + d) / 2 - 1.2, H + 0.3, z + 0.1, mat(0xf4f4f2));
      enseigne(S, "EGPJ", 4.2, 1.0, (g + d) / 2 - 1.2, H + 0.3, z + 0.14, "#f4f4f2", "#26292c");
      enseigne(S, "LAMY", 3.6, 1.6, d - 2.6, 13.6, z + 0.14, "#f4f4f2", "#b4232c");
    },
  },
};
