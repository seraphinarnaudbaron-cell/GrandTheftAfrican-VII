// Bâtiments repères de la zone de Ta (voir claude/vercors-zones/D6.md). Seul Ta écrit ce fichier. Aucun import : les outils arrivent en paramètre.
// Clé = numéro de l'emprise dans villard-5m.bati.json : { arete, largeur?, profMax?, plan(A, S, W, D, O) { … } }
// D'après les captures 150404 (667), 150448 (669), 150524 (1246), 150540 (670). Seule la face visible est détaillée.

/** Toit à deux pans, faîte parallèle à la façade ; `croupe` = retrait du faîte à chaque bout (0 : pignons droits). */
function toit(A, x, w, egout, faite, D, ardoise, mur, { croupe = 0, debord = 0.45, rive } = {}) {
  const l = x - w / 2 - 0.3, r = x + w / 2 + 0.3, zm = -D / 2, bas = egout - debord * (faite - egout) / (D / 2);
  const fl = [l + croupe, faite, zm], fr = [r - croupe, faite, zm];
  A.quad([l, bas, debord], [r, bas, debord], fr, fl, ardoise);
  A.quad([r, bas, -D - debord], [l, bas, -D - debord], fl, fr, ardoise);
  if (croupe) { A.tri([[r, bas, debord], [r, bas, -D - debord], fr], ardoise); A.tri([[l, bas, -D - debord], [l, bas, debord], fl], ardoise); }
  else for (const bx of [x - w / 2, x + w / 2]) A.tri(bx < x ? [[bx, egout, -D], [bx, egout, 0], [bx, faite, zm]] : [[bx, egout, 0], [bx, egout, -D], [bx, faite, zm]], mur);
  // lignes de tuiles sur le pan visible, bande de rive et gouttière
  for (let i = 1; i < 9; i += 1) {
    const t = i / 9, y = bas + (faite - bas) * t, z = debord + (zm - debord) * t;
    A.box(r - l - 2 * croupe * t, 0.025, 0.05, x, y + 0.02, z, rive.joint);
  }
  A.box(r - l, 0.12, 0.1, x, bas - 0.02, debord, rive.bord);
}
/** Lucarne de toit à plat sur le pan avant (fenêtre de toit). */
function velux(A, O, x, t, egout, faite, D, w = 1.0, h = 0.8, debord = 0.45) {
  const bas = egout - debord * (faite - egout) / (D / 2), y = bas + (faite - bas) * t, z = debord + (-D / 2 - debord) * t;
  const py = (faite - bas) / (D / 2 + debord), k = h / 2 / Math.hypot(1, py);
  const P = (dx, s, o) => [x + dx, y + s * k * py + o, z - s * k + o];
  A.quad(P(-w / 2 - 0.1, -1.2, 0.05), P(w / 2 + 0.1, -1.2, 0.05), P(w / 2 + 0.1, 1.2, 0.05), P(-w / 2 - 0.1, 1.2, 0.05), O.mat(0xd9dbd8));
  A.quad(P(-w / 2, -1, 0.08), P(w / 2, -1, 0.08), P(w / 2, 1, 0.08), P(-w / 2, 1, 0.08), O.VITRE());
}
const cheminee = (A, O, x, y, z) => { A.box(0.7, 1.3, 0.55, x, y, z, O.mat(0x9a9284)); A.box(0.85, 0.12, 0.7, x, y + 0.7, z, O.mat(0x4a4642)); };
const tuiles = (O, c, j, b) => ({ pan: O.mat(c, { side: 2 }), joint: O.mat(j), bord: O.mat(b) });

export default {
  // Pavillon beige, grand toit d'ardoise, petites fenêtres à volets blancs fermés, porte en arc encadrée de blanc.
  667: {
    arete: 1, profMax: 9,
    plan(A, S, W, D, O) {
      const mur = O.mat(0xb3aa8c, { side: 2 }), blanc = O.mat(0xf0eee6), T = tuiles(O, 0x4a4845, 0x35332f, 0xe8e5dc);
      O.corps(A, 0, W, 3.9, D, mur);
      toit(A, 0, W, 3.9, 8.6, D, T.pan, mur, { rive: T });
      cheminee(A, O, -W * 0.12, 8.7, -D / 2);
      for (const x of [-W * 0.27, -W * 0.08]) { O.fenetre(A, x, 2.25, 0.8, 1.05, 0, 0xf0eee6, false); A.box(0.02, 1.05, 0.02, x, 2.25, 0.18, O.mat(0xb9b6ac)); }
      // porte en arc : encadrement saillant, imposte ronde, vantail brun
      const px = W * 0.2;
      for (const s of [-1, 1]) A.box(0.28, 2.3, 0.22, px + s * 0.93, 1.15, 0.1, blanc);
      for (let i = 0; i <= 10; i += 1) {
        const a = Math.PI * i / 10;
        A.add(new O.THREE.BoxGeometry(0.34, 0.3, 0.22), blanc, px - Math.cos(a) * 0.93, 2.3 + Math.sin(a) * 0.75, 0.1, 0, 0, Math.PI / 2 - a);
      }
      A.box(1.6, 2.9, 0.02, px, 1.45, 0.012, O.mat(0x8d8672));
      A.box(0.95, 2.15, 0.06, px + 0.2, 1.1, 0.05, O.mat(0x7a3f1f));
      A.box(0.3, 1.4, 0.03, px + 0.2, 1.35, 0.09, O.mat(0x5a2c15));
      A.box(2.4, 0.16, 0.7, px, 0.08, 0.35, O.mat(0x8f8a80));
      for (const x of [-W * 0.2, -W * 0.14]) A.box(0.45, 0.3, 0.05, x, 0.45, 0.03, O.mat(0x3a3a36));
      // pignons latéraux : fenêtres et corbeaux blancs sous la rive
      for (const s of [-1, 1]) {
        for (const [y, z] of [[2.2, -D * 0.3], [2.2, -D * 0.7], [5.4, -D * 0.38], [5.4, -D * 0.62]]) A.box(0.09, 1.1, 0.85, s * (W / 2 + 0.02), y, z, blanc);
        for (const t of [0.2, 0.5, 0.8]) for (const z of [-t * D / 2, -D + t * D / 2]) A.box(0.5, 0.16, 0.16, s * (W / 2 + 0.25), 3.7 + 4.7 * t, z, blanc);
      }
    },
  },
  // Longue maison basse : très grand toit gris à croupes, trois fenêtres de toit, cheminée près du bout droit.
  669: {
    arete: 0, profMax: 11,
    plan(A, S, W, D, O) {
      const mur = O.mat(0xece9e1, { side: 2 }), T = tuiles(O, 0x65676a, 0x4b4d50, 0x3b3c3e);
      O.corps(A, 0, W, 3.0, D, mur);
      toit(A, 0, W, 3.0, 8.8, D, T.pan, mur, { croupe: 4.5, rive: T });
      for (const x of [-W * 0.3, W * 0.06, W * 0.27]) velux(A, O, x, 0.24, 3.0, 8.8, D, 1.25, 0.95);
      velux(A, O, -W * 0.15, 0.58, 3.0, 8.8, D, 0.7, 0.55);
      A.box(0.35, 0.18, 0.3, -W * 0.07, 6.0, -D * 0.22, O.mat(0x2d2e30));
      cheminee(A, O, W * 0.3, 8.9, -D / 2);
      A.box(2.4, 0.9, 1.4, W * 0.45, 6.2, -D * 0.62, O.mat(0x2f3133));
      for (let x = -W / 2 + 2; x < W / 2 - 1; x += 3.6) O.fenetre(A, x, 1.45, 1.1, 1.1, 0);
    },
  },
  // Volume technique gris à toit plat, à côté du bâtiment vitré : bandeau sombre, portes de service, peu d'ouvertures.
  1246: {
    arete: 7, profMax: 9,
    plan(A, S, W, D, O) {
      const gris = O.mat(0x9b9c99), sombre = O.mat(0x3d4043), joint = O.mat(0x80827f);
      O.corps(A, 0, W, 6.2, D, gris);
      A.box(W + 0.2, 0.35, D + 0.2, 0, 6.3, -D / 2, sombre);
      for (let x = -W / 2 + 2.4; x < W / 2 - 1; x += 2.4) A.box(0.04, 6.0, 0.02, x, 3.05, 0.015, joint);
      for (const x of [-W * 0.28, W * 0.3]) { A.box(1.2, 2.2, 0.08, x, 1.1, 0.04, sombre); A.box(0.05, 0.3, 0.06, x + 0.4, 1.1, 0.1, gris); }
      for (const x of [-W * 0.05, W * 0.1]) O.fenetre(A, x, 4.3, 1.6, 0.7, 0);
      A.box(1.8, 0.7, 1.2, -W * 0.2, 6.8, -D / 2, joint);
    },
  },
  // Chalet à long toit sombre, pignon central avancé, soubassement gris à droite et fenêtre de toit.
  670: {
    arete: 1, profMax: 10,
    plan(A, S, W, D, O) {
      const mur = O.mat(0xe6e2d6, { side: 2 }), gris = O.mat(0x8e8d89), T = tuiles(O, 0x303134, 0x1d1e20, 0x28292b);
      O.corps(A, 0, W, 3.1, D, mur);
      toit(A, 0, W, 3.1, 6.9, D, T.pan, mur, { debord: 0.7, rive: T });
      A.box(W * 0.28, 1.7, 0.08, W * 0.36, 0.85, 0.03, gris);
      // pignon central : avancée, vitrage sous la pointe, rives
      const w = W * 0.3, x = -W * 0.04, z = 1.2;
      O.corps(A, x, w, 3.2, z, mur, z);
      A.tri([[x - w / 2, 3.2, z], [x + w / 2, 3.2, z], [x, 5.3, z]], mur);
      for (const s of [-1, 1]) {
        const bx = x + s * (w / 2 + 0.5), by = 2.85;
        A.quad([bx, by, z + 0.5], [x, 5.5, z + 0.5], [x, 5.5, -D * 0.3], [bx, by, -D * 0.3], T.pan);
        A.add(new O.THREE.BoxGeometry(Math.hypot(bx - x, 5.5 - by), 0.2, 0.1), T.bord, (bx + x) / 2, (by + 5.5) / 2, z + 0.52, 0, 0, -s * Math.atan2(5.5 - by, w / 2 + 0.5));
      }
      A.tri([[x - w * 0.3, 3.2, z + 0.03], [x + w * 0.3, 3.2, z + 0.03], [x, 4.6, z + 0.03]], O.VITRE());
      O.fenetre(A, x, 1.9, w * 0.55, 1.9, z);
      for (const fx of [-W * 0.34, W * 0.24]) O.fenetre(A, fx, 1.6, 1.3, 1.2, 0);
      A.box(1.0, 2.15, 0.08, W * 0.4, 1.08, 0.08, O.mat(0x34373b));
      velux(A, O, W * 0.27, 0.45, 3.1, 6.9, D, 0.9, 0.85, 0.7);
      A.add(new O.THREE.CylinderGeometry(0.11, 0.11, 1.1, 8), O.mat(0x3a3b3e), -W * 0.22, 6.8, -D * 0.42);
    },
  },
};
