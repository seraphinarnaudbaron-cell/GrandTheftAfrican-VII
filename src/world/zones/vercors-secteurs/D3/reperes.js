// Bâtiments repères de la zone de Mia (voir claude/vercors-zones/D3.md). Seul Mia écrit ce fichier. Aucun import : les outils arrivent en paramètre.
// Clé = numéro de l'emprise dans villard-5m.bati.json : { arete, largeur?, profMax?, plan(A, S, W, D, O) { … } }
// Emprises 1007, 1018, 1136, 1021. Proportions estimées à l'œil sur les photos (NON mesurées). Les murs suivent l'emprise ;
// les faces qu'aucune photo ne montre reçoivent des fenêtres simples (supposées). Coordonnées locales : x vers la droite de la façade avant, z vers la rue.

// Emprises en repère local (calculées depuis villard-5m.bati.json avec l'arête déclarée plus bas).
const P1007 = [[13.3, 11.2], [7.1, 11.3], [6.9, 0], [-6.9, 0], [-6.8, 5.4], [-12.7, 5.3], [-13.3, 5.4], [-13.2, -0.5], [-13.2, -15.7], [-13.2, -32], [-11.8, -41], [13.1, -41.1], [13, -35.7], [13, -22.6], [13.3, 1.5]];
const P1018 = [[-5, -9.9], [4.1, -10.1], [4.9, -10.2], [4.8, 0], [-4.8, 0]];
const P1021 = [[11.9, 0], [12.1, -9.2], [12.1, -13.3], [-19.9, -13.6], [-20.1, 1.1], [-12, 1.2], [-11.9, 0]];
const P1136 = [[-7.1, 0], [7.1, 0], [7.2, -6], [8.7, -6.5], [8.8, -54.6], [6.9, -55.4], [7, -63.4], [-7.1, -63.4], [-7.1, -55.4], [-9.1, -51.9], [-7.2, -50.8], [-9.2, -47.7], [-7.4, -46.5], [-9.2, -43.4], [-7.2, -42.2], [-7.2, -40.2], [-9.2, -36.9], [-7.3, -35.8], [-9.1, -32.8], [-7.3, -31.5], [-9.1, -28.4], [-7.3, -27.2], [-9.1, -24.1], [-7.3, -23], [-7.1, -20.8], [-9.1, -17.6], [-7.2, -16.3], [-9.1, -13.3], [-7.3, -12.2], [-9.1, -9], [-7.2, -8.1]];

/** Repère posé sur un mur du point p au point q de l'emprise : x le long du mur, z vers l'extérieur. Rend les mêmes outils que l'atelier. */
function face(O, A, S, pts, p, q) {
  const { THREE } = O;
  const aire = pts.reduce((s, a, i) => s + a[0] * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * a[1], 0);
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]), k = aire > 0 ? 1 : -1;
  const nx = k * (q[1] - p[1]) / L, nz = -k * (q[0] - p[0]) / L, ry = Math.atan2(nx, nz);
  const M = new THREE.Matrix4().makeRotationY(ry).setPosition((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2);
  const add = (geo, m, x = 0, y = 0, z = 0, gy = 0, gx = 0, gz = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(gx, gy, gz)), new THREE.Vector3(1, 1, 1)));
    g.applyMatrix4(M); A.add(g, m);
  };
  const box = (w, h, d, x, y, z, m, gy = 0) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, gy);
  const tri = (v, m) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v.flat(), 3)); g.computeVertexNormals(); add(g, m); };
  const quad = (a, b, c, d, m) => tri([a, b, c, a, c, d], m);
  const G = new THREE.Group(); G.position.set((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2); G.rotation.y = ry; S.add(G);
  return { A: { add, box, tri, quad }, S: G, L };
}

function murs(A, pts, h, m) {
  pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; A.quad([a[0], -1, a[1]], [b[0], -1, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], m); });
}

/** Toit à deux pans de faîte avant-arrière, avec pignons, rives sombres et abouts de chevrons clairs. */
function toit(O, A, x0, x1, za, zb, egout, faite, mur, couv, deb = 0.6) {
  const { THREE, mat } = O, xm = (x0 + x1) / 2, w = (x1 - x0) / 2, bas = egout - deb * (faite - egout) / w;
  for (const s of [-1, 1]) {
    const bx = xm + s * (w + deb);
    A.quad([bx, bas, za + 0.7], [xm, faite + 0.14, za + 0.7], [xm, faite + 0.14, zb - 0.4], [bx, bas, zb - 0.4], couv);
    const len = Math.hypot(w + deb, faite - bas), ang = -s * Math.atan2(faite - bas, w + deb);
    A.add(new THREE.BoxGeometry(len, 0.2, 0.1), mat(0x3b3e45), (bx + xm) / 2, (bas + faite) / 2 + 0.06, za + 0.72, 0, 0, ang);
    for (let t = 0.12; t < 1; t += 0.17) A.box(0.16, 0.2, 0.7, bx + (xm - bx) * t, bas + (faite - bas) * t - 0.14, za + 0.34, mat(0xd8c8a4));
  }
  for (const z of [za, zb]) A.tri([[x0, egout, z], [x1, egout, z], [xm, faite, z]], mur);
}

/** Fenêtre en retrait apparent avec appui ; `store` = part baissée du volet roulant (0 à 1). */
function baie(O, A, x, y, w, h, store = 0) {
  const { mat } = O;
  A.box(w + 0.1, h + 0.1, 0.04, x, y, 0.02, mat(0x8d8270));
  A.box(w, h, 0.05, x, y, 0.045, O.VITRE()); O.eclat(A, x, y, w, h, 0.075);
  A.box(0.05, h, 0.03, x, y, 0.085, mat(0xf2f0ea)); A.box(w, 0.06, 0.03, x, y - h / 2 + 0.03, 0.085, mat(0xf2f0ea));
  if (store > 0) {
    const hs = h * store;
    A.box(w, hs, 0.04, x, y + h / 2 - hs / 2, 0.1, mat(0xe4e2dc));
    for (let v = 0.09; v < hs; v += 0.1) A.box(w, 0.012, 0.01, x, y + h / 2 - v, 0.125, mat(0xaeaca6));
  }
  for (const s of [-1, 1]) A.box(0.09, h + 0.18, 0.16, x + s * (w / 2 + 0.05), y, 0.08, mat(0xf0e9d4));
  A.box(w + 0.2, 0.09, 0.16, x, y + h / 2 + 0.08, 0.08, mat(0xf0e9d4));
  A.box(w + 0.36, 0.1, 0.26, x, y - h / 2 - 0.08, 0.13, mat(0xd9d6ce));
}

/** Loggia : fond ombré, porte-fenêtre, garde-corps et jambages. */
function loggia(O, A, x, y, w, h = 2.2, pots = false) {
  const { mat } = O;
  A.box(w, h, 0.04, x, y + h / 2, 0.02, mat(0x9d9078));
  A.box(w * 0.55, h * 0.82, 0.04, x + w * 0.1, y + h * 0.41, 0.05, O.VITRE()); A.box(0.05, h * 0.82, 0.02, x + w * 0.1, y + h * 0.41, 0.08, mat(0xf2f0ea));
  for (const s of [-1, 1]) A.box(0.12, h + 0.2, 0.34, x + s * (w / 2 + 0.06), y + h / 2, 0.17, mat(0xeae2c8));
  A.box(w + 0.24, 0.16, 0.34, x, y + h + 0.08, 0.17, mat(0xeae2c8)); A.box(w + 0.24, 0.16, 0.36, x, y - 0.06, 0.18, mat(0xcfc9bb));
  A.box(w, 0.06, 0.06, x, y + 1.0, 0.3, mat(0x33343a));
  for (let v = -w / 2 + 0.1; v < w / 2; v += 0.14) A.box(0.025, 0.95, 0.025, x + v, y + 0.52, 0.3, mat(0x33343a));
  if (pots) for (let v = -w / 2 + 0.3; v < w / 2 - 0.2; v += 0.45) { A.box(0.34, 0.16, 0.18, x + v, y + 1.08, 0.32, mat(0x8a4a34)); A.box(0.3, 0.16, 0.16, x + v, y + 1.22, 0.32, mat((v * 10) % 2 > 0 ? 0xb8385a : 0x4f7a3c)); }
}

/** Descente d'eau avec son coude et ses colliers. */
function descente(O, A, x, h, z = 0.1) {
  O.cable(A, [x, 0, z], [x, h - 0.5, z], 0.05, 0xa9adb2); O.cable(A, [x, h - 0.5, z], [x + 0.3, h, z + 0.35], 0.05, 0xa9adb2);
  for (let y = 0.8; y < h - 0.6; y += 1.8) A.box(0.14, 0.05, 0.14, x, y, z, O.mat(0x8d9196));
}

/** Lampadaire noir à lanterne, au pied d'une façade. */
function reverbere(O, A, x, z, h = 4.2) {
  const { THREE, mat } = O, fer = mat(0x1d1f22);
  A.add(new THREE.CylinderGeometry(0.05, 0.09, h, 8), fer, x, h / 2, z);
  A.add(new THREE.CylinderGeometry(0.24, 0.15, 0.4, 6), mat(0xf2e7b8, { emissive: 0x403410 }), x, h + 0.2, z);
  A.add(new THREE.ConeGeometry(0.32, 0.22, 6), fer, x, h + 0.5, z);
}

export default {
  // ——— 1007 : résidence crème à trois pignons (144718, 152110, 152121, 152139, 152153)
  1007: {
    arete: 2,
    plan(A, S, W, D, O) {
      const { THREE, mat, enseigne, VITRE, eclat } = O;
      const creme = mat(0xeae2c8), ardoise = mat(0x45494f);
      murs(A, P1007, 8, creme);
      toit(O, A, -10, 10, 0, -41, 8, 15.7, creme, ardoise, 0.5);
      toit(O, A, 7, 13.4, 11.25, -41, 8, 10.7, creme, ardoise);
      toit(O, A, -13.4, -6.8, 5.35, -41, 7.6, 10.1, creme, ardoise);
      // Corps central
      const C = face(O, A, S, P1007, [6.9, 0], [-6.9, 0]);
      const F = C.A;
      for (const x of [-4.3, 0.85, 2.8, 4.8]) { baie(O, F, x, 3.55, 0.85, 1.15); baie(O, F, x, 6.1, 0.85, 1.25, x > 2 ? 0.25 : 0); baie(O, F, x, 8.55, 0.85, 1.25, x === 4.8 ? 0.5 : 0); }
      for (const x of [-1, 1.2]) baie(O, F, x, 12.7, 0.6, 0.9, 0.6);
      baie(O, F, 3.4, 10.9, 0.9, 1.2); baie(O, F, -4.2, 10.9, 0.9, 1.2, 0.5);
      for (const y of [4.95, 7.45, 9.9]) {
        baie(O, F, -1.9, y + 1.05, 2.2, 1.9, y > 9 ? 0.4 : 0);
        O.balcon(F, -1.9, y, 3.4, 0, 0x2f3036, 0.85, 0.15);
        for (const v of [-3.2, -0.7]) O.pot(F, v, 0.6, 0.01, 0x8a4a34);
        F.box(0.5, 0.3, 0.22, -3.1, y + 0.23, 0.6, mat(0x8a4a34)); F.box(0.46, 0.22, 0.2, -3.1, y + 0.48, 0.6, mat(0x4f7a3c));
      }
      // Rez-de-chaussée : auvent noir vitré, tableau, entrée, porte brune
      F.box(13.6, 0.16, 1.9, 0, 2.95, 0.95, mat(0x26282c)); F.box(13.6, 0.24, 0.1, 0, 2.95, 1.92, mat(0x1d1f22));
      for (let x = -6.6; x <= 6.6; x += 1.1) F.box(0.06, 0.08, 1.9, x, 3.05, 0.95, mat(0x55585e));
      for (const x of [-5.5, -1.8, 1.8, 5.5]) O.cable(F, [x, 4.3, 0.05], [x, 3.05, 1.8], 0.025, 0x26282c);
      F.box(2.5, 1.7, 0.08, -2.1, 1.55, 0.05, mat(0x22344f)); F.box(2.2, 1.4, 0.04, -2.1, 1.55, 0.1, mat(0x6f9ccc));
      F.tri([[-3.15, 0.9, 0.125], [-1.9, 0.9, 0.125], [-2.55, 1.75, 0.125]], mat(0x3f5a46)); F.tri([[-2.4, 0.9, 0.126], [-1.05, 0.9, 0.126], [-1.7, 1.6, 0.126]], mat(0x2f4a3a));
      F.box(1.9, 2.45, 0.08, 2.15, 1.23, 0.04, mat(0xd9d6ce)); F.box(1.7, 2.3, 0.05, 2.15, 1.17, 0.09, VITRE()); eclat(F, 2.15, 1.17, 1.7, 2.3, 0.12);
      for (const x of [1.3, 2.15, 3]) F.box(0.06, 2.3, 0.04, x, 1.17, 0.13, mat(0xf2f0ea));
      F.box(0.04, 0.3, 0.06, 2.0, 1.1, 0.17, mat(0x2b2b2b));
      F.box(0.95, 2.3, 0.08, 4.6, 1.15, 0.05, mat(0x5a3522)); F.box(0.6, 0.8, 0.03, 4.6, 1.55, 0.1, mat(0x3f2414)); F.box(0.08, 0.04, 0.09, 4.3, 1.05, 0.13, mat(0xc9a94a));
      F.box(1.3, 0.14, 0.5, 4.6, 0.02, 0.25, mat(0xaaa294));
      baie(O, F, -4.4, 1.55, 0.7, 1.4);
      F.box(0.35, 0.55, 0.06, -3.7, 1.2, 0.05, mat(0x22477e));
      enseigne(C.S, "LCL", 0.75, 0.4, -5.6, 2.35, 0.14, "#1d3c8c", "#ffffff");
      // Ailes : petite fenêtre haute et deux loggias, côtés percés
      for (const [p, q, y0, fleurs] of [[[13.3, 11.2], [7.1, 11.3], 3.0, true], [[-6.8, 5.4], [-13.3, 5.4], 3.0, false]]) {
        const G = face(O, A, S, P1007, p, q), a = fleurs;
        loggia(O, G.A, 0, y0, 3.0, 1.75); loggia(O, G.A, 0, 5.45, 3.0, 2.15, a);
        baie(O, G.A, 0, 8.6, 0.6, 0.95, 0.4);
        G.A.box(G.L, 0.35, 0.1, 0, 0.17, 0.05, mat(0xc9c1a8));
        if (!a) {
          enseigne(G.S, "Matheron", 4.4, 0.95, 0, 2.3, 0.06, "#eae2c8", "#4a3a28");
          G.A.box(1.9, 1.75, 0.08, 0.2, 0.9, 0.04, mat(0xd9d6ce)); G.A.box(1.7, 1.15, 0.05, 0.2, 0.75, 0.09, VITRE()); eclat(G.A, 0.2, 0.75, 1.7, 1.15, 0.12);
          G.A.box(1.7, 0.3, 0.03, 0.2, 1.55, 0.1, mat(0xf4f2ec));
        }
        descente(O, G.A, a ? 2.9 : -2.9, 7.9);
      }
      for (const [p, q] of [[[7.1, 11.3], [6.9, 0]], [[-6.9, 0], [-6.8, 5.4]]]) {
        const G = face(O, A, S, P1007, p, q);
        for (let x = -G.L / 2 + 1.3; x < G.L / 2 - 0.6; x += 2.3) for (const y of [3.7, 6.2]) baie(O, G.A, x, y, 0.6, 1.1);
        descente(O, G.A, G.L / 2 - 0.3, 7.6);
      }
      // Façade est sur l'impasse de Meillarot : baies profondes, appuis, briques de verre, grille d'aération, descentes, réverbères
      const E = face(O, A, S, P1007, [13.3, 11.2], [13.1, -41.1]);
      const G = E.A, l = E.L / 2;
      for (let i = 0, x = -l + 2.2; x < l - 1.5; i += 1, x += 3.3) {
        baie(O, G, x, 1.85, i % 3 === 0 ? 1.3 : 0.65, 1.25, i % 3 === 0 ? 0.6 : 0.2);
        baie(O, G, x, 4.6, 1.2, 1.35, [0.7, 0.3, 0.55][i % 3]);
        if (i % 2 === 0) baie(O, G, x, 7.05, 0.7, 1.0);
        if (i % 4 === 1) for (let c = 0; c < 6; c += 1) for (let r = 0; r < 2; r += 1) G.box(0.19, 0.19, 0.04, x - 0.55 + c * 0.21, 0.45 + r * 0.21, 0.03, mat(0x9fb4b8, { roughness: 0.15, metalness: 0.4 }));
        if (i % 4 === 3) { G.box(0.62, 0.62, 0.04, x + 0.4, 0.6, 0.03, mat(0xd0cec6)); for (let v = 0.36; v < 0.86; v += 0.09) G.box(0.54, 0.025, 0.02, x + 0.4, v, 0.065, mat(0x8d8a82)); }
      }
      G.box(E.L, 0.3, 0.08, 0, 0.14, 0.04, mat(0xd2cab2));
      G.box(E.L + 0.6, 0.18, 0.5, 0, 8.02, 0.25, mat(0x4a3d32)); G.box(E.L + 0.6, 0.12, 0.14, 0, 7.92, 0.52, mat(0x9a9ea3));
      for (const x of [-l + 14, l - 9]) descente(O, G, x, 7.9);
      for (const x of [-l + 9, 2, l - 6]) reverbere(O, G, x, 0.55, 3.9);
      // Arrière et ouest : aucune photo, fenêtres simples supposées
      for (const [p, q] of [[[-13.2, -0.5], [-11.8, -41]], [[-11.8, -41], [13.1, -41.1]]]) {
        const H = face(O, A, S, P1007, p, q);
        for (let x = -H.L / 2 + 2; x < H.L / 2 - 1.2; x += 3.4) for (const y of [1.6, 4.3, 6.9]) baie(O, H.A, x, y, 1.0, 1.25);
      }
      // Devant : pierre dressée, jardinière en bois, deux conteneurs de tri
      A.add(new THREE.DodecahedronGeometry(0.55, 0), mat(0x9a968c), 0.9, 1.1, 5.2, 0.4); A.add(new THREE.DodecahedronGeometry(0.38, 0), mat(0x8c887f), 0.95, 1.8, 5.2, 1.1);
      A.box(1.8, 0.6, 1.3, 0.9, 0.3, 5.2, mat(0x8a857b));
      A.box(1.6, 0.75, 1.6, -2.6, 0.37, 15, mat(0x7a5232)); for (let v = -0.6; v <= 0.6; v += 0.3) A.box(0.04, 0.72, 0.03, -2.6 + v, 0.37, 15.81, mat(0x4f331e));
      A.add(new THREE.IcosahedronGeometry(0.65, 1), mat(0x3f6b34), -2.6, 1.25, 15);
      for (const [x, couvercle] of [[7.6, 0xd9b23a], [9.6, 0x3a3d42]]) {
        A.add(new THREE.CylinderGeometry(0.85, 0.85, 1.15, 16), mat(0x7a5a3a), x, 0.57, 29);
        for (let a = 0; a < Math.PI * 2; a += 0.4) A.add(new THREE.BoxGeometry(0.03, 1.1, 0.03), mat(0x4f3a26), x + Math.sin(a) * 0.86, 0.57, 29 + Math.cos(a) * 0.86);
        A.add(new THREE.CylinderGeometry(0.92, 0.92, 0.22, 16), mat(0x3a3d42), x, 1.26, 29); A.add(new THREE.CylinderGeometry(0.55, 0.75, 0.2, 16), mat(couvercle), x, 1.45, 29);
      }
    },
  },
  // ——— 1018 : maison du garage, pignon en bois rouge, balcon, volets verts (152121, 152131, 152139)
  1018: {
    arete: 3,
    plan(A, S, W, D, O) {
      const { mat, enseigne, VITRE, eclat } = O;
      const enduit = mat(0xc9b795), blanc = mat(0xe8e4da), bois = mat(0x8a4530), vert = 0x2f6b45, couv = mat(0x3d4047);
      murs(A, P1018, 6, enduit);
      toit(O, A, -4.9, 4.9, 0, -10.1, 6, 9.6, bois, couv, 1.0);
      const F = face(O, A, S, P1018, [4.8, 0], [-4.8, 0]);
      const G = F.A;
      G.box(9.6, 5.9, 0.04, 0, 2.95, 0.02, blanc);
      for (let x = -4.5; x < 4.6; x += 0.3) G.box(0.03, Math.max(0.1, 3.4 * (1 - Math.abs(x) / 4.9)), 0.03, x, 6.05 + 1.7 * (1 - Math.abs(x) / 4.9), 0.03, mat(0x6c3222));
      baie(O, G, 0, 6.95, 1.0, 1.15);
      for (const s of [-1, 1]) G.box(0.46, 1.2, 0.05, s * 0.27, 6.95, 0.13, mat(vert));
      G.box(9.6, 0.5, 0.1, 0, 5.3, 0.06, mat(0x1c2a4a));
      enseigne(F.S, "PEUGEOT", 3.6, 0.4, -1.4, 5.3, 0.13, "#1c2a4a", "#ffffff");
      enseigne(F.S, "GARAGE ROLLAND", 2.6, 0.32, 3.1, 5.3, 0.13, "#1c2a4a", "#ffffff");
      // Pierre apparente, store rayé, portes-fenêtres à volets
      for (let y = 2.95; y < 4.7; y += 0.3) for (let x = -2.2 + (Math.round(y * 10) % 6 === 0 ? 0.25 : 0); x < 2.4; x += 0.52) G.box(0.46, 0.25, 0.05, x, y, 0.05, mat((Math.round(x * 7 + y * 3) % 2) ? 0xd6d2c6 : 0xbdb8aa));
      for (const [x, couleur] of [[-3.1, 0x5a3522], [3.2, 0x5a3522], [0.2, vert]]) {
        G.box(1.35, 2.15, 0.08, x, 3.85, 0.07, mat(couleur)); G.box(0.04, 2.1, 0.02, x, 3.85, 0.12, mat(0x1d3a27));
        if (couleur !== vert) { G.box(0.7, 1.9, 0.04, x, 3.85, 0.12, VITRE()); eclat(G, x, 3.85, 0.7, 1.9, 0.145); for (const s of [-1, 1]) G.box(0.2, 1.85, 0.03, x + s * 0.25, 3.85, 0.16, mat(0xe9e0cc)); }
      }
      for (let i = 0; i < 18; i += 1) { const x = -4.0 + i * 0.3; G.quad([x, 5.02, 0.12], [x + 0.3, 5.02, 0.12], [x + 0.3, 4.6, 0.8], [x, 4.6, 0.8], mat(i % 2 ? 0xe8dcc0 : 0x8a6a45)); }
      O.balcon(G, 0, 2.7, 9.0, 0, 0x26272b, 1.0, 0.14);
      // Rez-de-chaussée : deux portes de garage blanches, banc
      for (const x of [-0.6, 2.4]) { G.box(2.3, 2.3, 0.07, x, 1.15, 0.05, mat(0xf1f0ec)); for (let y = 0.45; y < 2.2; y += 0.45) G.box(2.3, 0.02, 0.02, x, y, 0.09, mat(0xa9a7a1)); for (const v of [-0.55, 0.55]) G.box(0.55, 0.25, 0.02, x + v, 1.95, 0.095, VITRE()); }
      G.box(1.4, 0.07, 0.4, -3.2, 0.5, 0.45, mat(0xf1f0ec)); G.box(1.4, 0.35, 0.05, -3.2, 0.82, 0.27, mat(0xf1f0ec)); for (const v of [-0.6, 0.6]) G.box(0.08, 0.5, 0.35, -3.2 + v, 0.25, 0.43, mat(0xd8d6d0));
      A.box(0.6, 1.3, 0.6, -2.6, 9.3, -3, mat(0xb9ac93)); A.box(0.72, 0.12, 0.72, -2.6, 10.0, -3, mat(0x55514a));
      // Façade ouest : volets verts, petites fenêtres, porte à auvent, grilles
      const Ow = face(O, A, S, P1018, [-4.8, 0], [-5, -9.9]);
      const H = Ow.A;
      baie(O, H, -3.7, 3.9, 1.0, 1.35);
      for (const s of [-1, 1]) { H.box(0.5, 1.45, 0.07, -3.7 + s * 0.83, 3.9, 0.07, mat(vert)); for (const v of [-0.35, 0.35]) H.box(0.34, 0.55, 0.02, -3.7 + s * 0.83, 3.9 + v, 0.115, mat(0xe8e4da)); }
      baie(O, H, -0.9, 5.25, 0.75, 0.6); baie(O, H, -0.9, 3.55, 0.75, 0.6); baie(O, H, 2.8, 5.0, 0.18, 0.18);
      H.box(1.15, 2.35, 0.06, -2.7, 1.15, 0.04, mat(0xf1f0ec)); H.box(0.95, 2.2, 0.07, -2.7, 1.1, 0.07, mat(0x7a3b22)); H.box(0.6, 0.6, 0.03, -2.7, 1.7, 0.12, VITRE()); H.box(0.05, 0.1, 0.08, -2.35, 1.05, 0.13, mat(0xc9a94a));
      H.quad([-3.6, 2.95, 0.02], [-1.8, 2.95, 0.02], [-1.8, 2.6, 0.75], [-3.6, 2.6, 0.75], couv); H.box(1.8, 0.07, 0.07, -2.7, 2.6, 0.75, mat(vert));
      for (const x of [-0.7, 0.55, 1.8, 3.1]) { baie(O, H, x, 1.55, 0.85, 0.7); for (let v = -0.35; v <= 0.36; v += 0.14) H.box(0.025, 0.72, 0.025, x + v, 1.55, 0.17, mat(0x6b3b26)); }
      descente(O, H, -4.7, 5.9);
      O.cable(H, [-5, 4.9, 0.3], [5, 6.1, 0.3], 0.008, 0x444444);
      H.box(0.06, 1.3, 0.75, 4.1, 3.9, 0.45, mat(0x1c3f8c)); enseigne(Ow.S, "PEUGEOT", 0.7, 0.2, 4.14, 3.6, 0.45, "#1c3f8c", "#ffffff"); const pl = Ow.S.children.at(-1); if (pl) pl.rotation.y = Math.PI / 2;
      // Est : balcon de bois
      const Es = face(O, A, S, P1018, [4.9, -10.2], [4.8, 0]);
      for (const x of [-2.5, 2.5]) { baie(O, Es.A, x, 4.0, 1.0, 1.3); baie(O, Es.A, x, 1.6, 1.0, 1.1); }
      O.balcon(Es.A, 0, 2.7, 8.5, 0, 0x5a3522, 0.9, 0.18);
    },
  },
  // ——— 1021 : atelier mécanique et carrosserie, muret et grillage le long de l'impasse (152131, 152139)
  1021: {
    arete: 6,
    plan(A, S, W, D, O) {
      const { mat, enseigne, VITRE, eclat } = O;
      const bardage = mat(0xd8cfae), gris = mat(0x8f9499), beton = mat(0x8f8879), poteau = mat(0x2f5440);
      murs(A, P1021, 4.2, bardage);
      A.quad([-20.6, 4.35, 1.9], [12.4, 4.35, 0.6], [12.4, 5.1, -14], [-20.6, 5.1, -14], gris);
      const F = face(O, A, S, P1021, [11.9, 0], [-11.9, 0]);
      const G = F.A, l = F.L / 2;
      for (let x = -l + 0.15; x < l; x += 0.3) G.box(0.07, 1.25, 0.05, x, 3.55, 0.03, mat(0xbfb592));
      G.box(F.L, 0.16, 1.7, 0, 4.2, 0.85, mat(0xcfc6a6)); G.box(F.L, 0.32, 0.08, 0, 4.22, 1.72, mat(0xa9adb2));
      for (const x of [-8.6, -4.6, -0.6, 3.4, 8.8]) {
        const lw = x > 8 ? 4.6 : 3.3;
        G.box(lw, 2.2, 0.06, x, 1.65, 0.03, mat(0x6f695a)); G.box(lw - 0.15, 2.05, 0.04, x, 1.65, 0.07, VITRE()); eclat(G, x, 1.65, lw - 0.15, 2.05, 0.095);
        for (let v = -lw / 2 + 0.55; v < lw / 2 - 0.3; v += 0.55) G.box(0.05, 2.05, 0.03, x + v, 1.65, 0.1, mat(0xd9d3bd));
        G.box(lw, 0.06, 0.03, x, 1.9, 0.11, mat(0xd9d3bd)); G.box(lw, 0.55, 0.05, x, 0.28, 0.03, mat(0xaea68a));
      }
      enseigne(F.S, "MÉCANIQUE · CARROSSERIE", 4.2, 0.5, 4.2, 3.05, 0.14, "#e3b51f", "#20242b");
      descente(O, G, l - 0.25, 4.1, 0.15);
      // Muret en béton, grillage vert et banderole au bord de l'impasse (cinq mètres environ devant la dernière limite de l'atelier)
      const z = 9.2, x0 = -13.5, x1 = 13.5;
      G.box(x1 - x0, 1.9, 0.35, (x0 + x1) / 2, 0.25, z, beton);
      for (let x = x0; x <= x1; x += 2.25) { G.box(0.07, 1.35, 0.07, x, 1.87, z, poteau); G.box(0.02, 1.85, 0.02, x + 1.1, 0.25, z + 0.18, mat(0x6f695c)); }
      for (let y = 1.3; y <= 2.45; y += 0.16) G.box(x1 - x0, 0.012, 0.012, 0, y, z, poteau);
      for (let x = x0; x < x1; x += 0.3) for (const s of [-1, 1]) O.cable(G, [x, 1.22, z], [x + s * 0.3, 2.48, z], 0.004, 0x2f5440);
      enseigne(F.S, "VREDESTEIN", 2.3, 0.95, -6.8, 1.87, z + 0.05, "#3a3c40", "#eeeeee");
      O.cable(G, [-4.4, 0, z - 0.5], [-4.4, 8.6, z - 0.5], 0.13, 0x6b5138);
      // Autres côtés : bardage simple, fenêtres supposées
      const N = face(O, A, S, P1021, [-19.9, -13.6], [-20.1, 1.1]);
      for (const x of [-4, 0, 4]) baie(O, N.A, x, 2.2, 1.6, 1.3);
    },
  },
  // ——— 1136 : immeuble blanc à ossature apparente, garde-corps de bois sombre, garages (151903, 151908, 151953)
  1136: {
    arete: 0,
    plan(A, S, W, D, O) {
      const { mat, VITRE, eclat } = O;
      const blanc = mat(0xe9e7e0), lame = mat(0x3a2c24), porte = mat(0x3b1f20), cadre = mat(0xb9bbbd), rideau = mat(0xc9c4b4);
      const H = 11.2, niveaux = [2.75, 5.55, 8.35];
      murs(A, P1136, H, blanc);
      const forme = (y, m) => { for (let i = 1; i < P1136.length - 1; i += 1) A.tri([[P1136[0][0], y, P1136[0][1]], [P1136[i][0], y, P1136[i][1]], [P1136[i + 1][0], y, P1136[i + 1][1]]], m); };
      forme(H - 0.05, mat(0x8c8c88));
      /** Une travée : porte de garage puis trois étages de baies coulissantes à garde-corps de lames. */
      const travee = (G, x, w, i, garage = true) => {
        if (garage) {
          G.box(w - 0.3, 2.3, 0.06, x, 1.15, 0.03, porte);
          for (let v = -w / 2 + 0.45; v < w / 2 - 0.3; v += 0.3) G.box(0.025, 2.25, 0.015, x + v, 1.15, 0.07, mat(0x2a1415));
        }
        niveaux.forEach((y, n) => {
          G.box(w - 0.35, 2.3, 0.04, x, y + 1.25, 0.02, mat(0x4a4d50));
          G.box(w - 0.5, 2.15, 0.04, x, y + 1.2, 0.05, VITRE()); eclat(G, x, y + 1.2, w - 0.5, 2.15, 0.075);
          const tire = (i * 3 + n * 5) % 4;
          if (tire < 3) G.box((w - 0.5) * (0.22 + tire * 0.1), 2.1, 0.02, x - (w - 0.5) * (0.39 - tire * 0.05), y + 1.2, 0.08, rideau);
          for (const v of [-(w - 0.5) / 2, -(w - 0.5) / 6, (w - 0.5) / 6, (w - 0.5) / 2]) G.box(0.06, 2.15, 0.04, x + v, y + 1.2, 0.1, cadre);
          for (let r = 0; r < 4; r += 1) G.box(w - 0.3, 0.17, 0.07, x, y + 0.24 + r * 0.24, 0.48, lame);
          for (const v of [-(w - 0.3) / 2, 0, (w - 0.3) / 2]) G.box(0.07, 1.05, 0.05, x + v, y + 0.55, 0.43, lame);
        });
      };
      const ossature = (G, x0, n, w, L) => {
        for (let i = 0; i <= n; i += 1) G.box(0.28, H, 0.55, x0 + i * w, H / 2, 0.27, blanc);
        for (const y of [...niveaux.map((v) => v - 0.1), H - 0.15]) G.box(L, 0.26, 0.58, x0 + L / 2, y, 0.29, blanc);
      };
      // Pignon sur le chemin : quatre travées
      const P = face(O, A, S, P1136, [-7.1, 0], [7.1, 0]), wp = P.L / 4;
      for (let i = 0; i < 4; i += 1) travee(P.A, -P.L / 2 + wp * (i + 0.5), wp, i);
      ossature(P.A, -P.L / 2, 4, wp, P.L);
      P.A.box(P.L + 0.3, 0.3, 0.7, 0, H + 0.1, 0.2, blanc);
      // Retour d'angle (baies doubles) puis longue façade à loggias
      const R = face(O, A, S, P1136, [8.7, -6.5], [8.8, -54.6]), n = 12, w = R.L / n;
      for (let i = 0; i < n; i += 1) travee(R.A, -R.L / 2 + w * (i + 0.5), w, i + 1, i % 3 !== 1);
      ossature(R.A, -R.L / 2, n, w, R.L);
      R.A.box(R.L + 0.3, 0.3, 0.7, 0, H + 0.1, 0.2, blanc);
      const C = face(O, A, S, P1136, [7.2, 0], [7.2, -6]);
      travee(C.A, 0, C.L - 0.8, 2, false);
      // Autres côtés : non photographiés, fenêtres simples supposées
      for (const [p, q] of [[[7, -63.4], [-7.1, -63.4]], [[-7.2, -8.1], [-7.1, 0]], [[-7.1, -20.8], [-7.3, -23]]]) {
        const G = face(O, A, S, P1136, p, q);
        for (let x = -G.L / 2 + 1.2; x < G.L / 2 - 0.8; x += 2.8) for (const y of [1.4, ...niveaux.map((v) => v + 1.3)]) baie(O, G.A, x, y, 1.2, 1.3);
      }
      for (let i = 0; i < 10; i += 1) { const z = -10 - i * 4.4; A.box(0.06, 1.3, 1.4, -9.2, 4.2, z, mat(0x4a5560)); A.box(0.06, 1.3, 1.4, -9.2, 7.0, z, mat(0x4a5560)); }
    },
  },
};
