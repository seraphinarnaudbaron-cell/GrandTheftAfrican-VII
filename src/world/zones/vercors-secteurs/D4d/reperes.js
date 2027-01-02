// Bâtiments repères de la zone de Si (voir claude/vercors-zones/D4d.md). Seul Si écrit ce fichier. Aucun import : les outils arrivent en paramètre.
// Clé = numéro de l'emprise dans villard-5m.bati.json : { arete, largeur?, profMax?, plan(A, S, W, D, O) { … } }

// toit à deux pans, faîtage parallèle à la façade
function toit(A, W, D, egout, faite, tuile, mur, deb = 0.5) {
  for (const [z0, sens] of [[deb, 1], [-D - deb, -1]]) A.quad([-W / 2 - deb, egout, z0], [W / 2 + deb, egout, z0], [W / 2 + deb, faite, -D / 2 + sens * 0.02], [-W / 2 - deb, faite, -D / 2 + sens * 0.02], tuile);
  for (const s of [-1, 1]) A.tri([[s * W / 2, egout, 0], [s * W / 2, egout, -D], [s * W / 2, faite, -D / 2]], mur);
}
// balcon à dalle et garde-corps en bois sombre (lisses, barreaux, consoles)
function balcon(A, x, y, w, dalle, bois, prof = 0.9) {
  A.box(w, 0.16, prof, x, y, prof / 2, dalle);
  for (const h of [0.14, 1.0]) A.box(w, 0.08, 0.08, x, y + h, prof - 0.04, bois);
  for (let i = 0; i <= Math.round(w / 0.16); i += 1) A.box(0.06, 0.9, 0.04, x - w / 2 + (i * w) / Math.round(w / 0.16), y + 0.55, prof - 0.04, bois);
  for (const s of [-1, 1]) { A.box(0.08, 0.08, prof, x + s * (w / 2 - 0.04), y + 1.0, prof / 2, bois); A.box(0.1, 0.3, prof * 0.6, x + s * w * 0.35, y - 0.2, prof * 0.3, bois); }
}

export default {
  // ——— Immeuble sur le talus : enduit crème, volets sombres, balcons au dernier étage, arcades en bas, toit gris à fenêtres de toit
  1173: {
    arete: 2,
    plan(A, S, W, D, { mat, fenetre, corps, VITRE, volet, cable }) {
      const creme = mat(0xe3ddcd), pierre = mat(0xc9c3b4), ardoise = mat(0x72787c), bois = mat(0x3b2a22), zinc = mat(0x9aa3a8), sombre = mat(0x2b2f36);
      corps(A, 0, W, 9.4, D, creme); toit(A, W, D, 9.4, 12.6, ardoise, creme);
      const n = 6, pas = W / n;
      for (let i = 0; i < n; i += 1) {
        const x = -W / 2 + pas * (i + 0.5);
        // arcade sombre avec grille, puis étage à volets fermés, puis porte-fenêtre sur balcon
        A.box(2.1, 1.5, 0.08, x, 0.75, 0.03, sombre); for (const [w, y] of [[1.9, 1.6], [1.4, 1.78]]) A.box(w, 0.22, 0.08, x, y, 0.03, sombre);
        for (const d of [-0.5, 0, 0.5]) A.box(0.05, 1.6, 0.04, x + d, 0.8, 0.09, zinc);
        fenetre(A, x, 3.9, 1.2, 1.35, 0); for (const s of [-1, 1]) volet(A, x + s * 0.31, 3.9, 0.6, 1.38, 0.17, 0x2f3542);
        A.box(1.45, 0.09, 0.2, x, 3.18, 0.1, pierre);
        fenetre(A, x, 7.25, 1.3, 2.1, 0); volet(A, x - 0.95, 7.25, 0.55, 2.1, 0.08, 0x2f3542);
        balcon(A, x, 6.1, pas * 0.82, pierre, bois);
        A.box(0.8, 0.06, 1.0, x, 10.95, -D * 0.24, VITRE());
      }
      // banderole sur un balcon (texte illisible sur la photo : bandes simples)
      const xb = -W / 2 + pas * 3.5; A.box(1.7, 0.6, 0.03, xb, 6.65, 0.93, mat(0xf2f0ea)); A.box(1.3, 0.1, 0.035, xb, 6.75, 0.94, mat(0xb3261e));
      A.box(W, 0.18, 0.2, 0, 5.2, 0.05, pierre);
      for (const x of [-W * 0.3, W * 0.22]) A.box(0.7, 1.1, 0.7, x, 12.7, -D / 2, pierre);
      cable(A, [-W / 2 - 0.4, 9.35, 0.55], [W / 2 + 0.4, 9.35, 0.55], 0.08, 0x9aa3a8);
      for (const s of [-1, 1]) cable(A, [s * (W / 2 - 0.15), 9.3, 0.12], [s * (W / 2 - 0.15), 0.1, 0.12], 0.05, 0x9aa3a8);
    },
  },
  // ——— « Le Grand Adret » : tour blanche à toit pointu et baie en arc, balcons en bois, volets orange brun, rez-de-chaussée à croix
  1171: {
    arete: 32,
    plan(A, S, W, D, { THREE, mat, fenetre, corps, enseigne, VITRE, eclat, volet, pot }) {
      const blanc = mat(0xeeeae0), tuile = mat(0x5f4d42), bois = mat(0x3f2a1e), rouge = mat(0x7d3526), dalle = mat(0xd8d2c4);
      corps(A, 0, W, 14.2, D, blanc); toit(A, W, D, 14.2, 17.4, tuile, blanc, 0.8);
      const xt = -W * 0.22, lt = W * 0.34;
      A.box(lt, 17.6, 1.0, xt, 8.8, 0.3, blanc);
      for (const s of [-1, 1]) A.quad([xt + s * (lt / 2 + 0.6), 17.5, 1.4], [xt, 19.9, 1.4], [xt, 19.9, -2.5], [xt + s * (lt / 2 + 0.6), 17.5, -2.5], tuile);
      A.tri([[xt - lt / 2, 17.6, 0.8], [xt + lt / 2, 17.6, 0.8], [xt, 19.7, 0.8]], blanc);
      for (const x of [-0.45, 0.45]) fenetre(A, xt + x, 16.3, 0.5, 0.8, 0.8);
      fenetre(A, xt, 12.6, 1.2, 1.6, 0.8); A.add(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 20, 1, false, Math.PI / 2, Math.PI), VITRE(), xt, 13.4, 0.9, 0, Math.PI / 2);
      for (const y of [6.9, 9.7]) fenetre(A, xt, y, 1.3, 1.4, 0.8);
      // travée des balcons, à droite de la tour
      const xb = W * 0.2;
      for (const y of [5.9, 8.8, 11.7]) {
        fenetre(A, xb, y + 1.15, 1.5, 2.1, 0); for (const s of [-1, 1]) volet(A, xb + s * 1.08, y + 1.15, 0.6, 2.1, 0.08, 0xb5692e);
        balcon(A, xb, y, W * 0.42, dalle, bois, 1.1);
        fenetre(A, W / 2 - 0.8, y + 1.3, 0.8, 1.2, 0); volet(A, W / 2 - 1.45, y + 1.3, 0.45, 1.2, 0.08, 0xb5692e);
      }
      // socle en avancée : grandes baies à croisillons et bandeau du nom
      A.box(W + 0.4, 4.3, 1.8, 0, 2.15, 0.9, blanc); A.box(W + 0.8, 0.22, 2.2, 0, 4.4, 0.95, dalle);
      const n = 4, pas = W / n, h = 2.7, w = pas - 0.45, a = Math.atan2(h, w);
      for (let i = 0; i < n; i += 1) {
        const x = -W / 2 + pas * (i + 0.5);
        A.box(w, h, 0.08, x, 1.45, 1.82, VITRE()); eclat(A, x, 1.45, w, h, 1.87);
        for (const s of [-1, 1]) A.add(new THREE.BoxGeometry(Math.hypot(w, h), 0.14, 0.05), rouge, x, 1.45, 1.91, 0, 0, s * a);
        for (const s of [-1, 0, 1]) A.box(0.12, h + 0.15, 0.1, x + s * w / 2, 1.45, 1.9, rouge);
        for (const y of [0.1, 2.8]) A.box(w + 0.12, 0.12, 0.1, x, y, 1.9, rouge);
      }
      enseigne(S, "Le Grand Adret", 4.2, 0.65, W * 0.05, 3.55, 1.84, "#8d8a84", "#f4f1e8");
      for (const x of [-W * 0.4, W * 0.42]) pot(A, x, 2.3, 0.5, 0x55585c, 0x7a2a3a);
    },
  },
  // ——— Aile basse : blanche, toit brun, lucarnes à pignon régulières au-dessus de chaque travée
  1168: {
    arete: 1,
    plan(A, S, W, D, { mat, fenetre, corps, volet, cable }) {
      const blanc = mat(0xecE8de), tuile = mat(0x6b5446), bois = mat(0x4a3324), pierre = mat(0xc9c3b4);
      corps(A, 0, W, 4.2, D, blanc); toit(A, W, D, 4.2, 7.4, tuile, blanc, 0.45);
      const n = 8, pas = W / n;
      for (let i = 0; i < n; i += 1) {
        const x = -W / 2 + pas * (i + 0.5), l = 1.35;
        A.box(l * 2 - 0.5, 1.25, 1.6, x, 4.75, -0.75, blanc);
        A.tri([[x - l + 0.25, 5.35, 0.06], [x + l - 0.25, 5.35, 0.06], [x, 6.25, 0.06]], blanc);
        for (const s of [-1, 1]) { A.quad([x + s * l, 5.2, 0.5], [x, 6.5, 0.5], [x, 6.5, -2.2], [x + s * l, 5.2, -2.2], tuile); cable(A, [x + s * l, 5.2, 0.52], [x, 6.5, 0.52], 0.07, 0xd9d4c8); }
        fenetre(A, x, 4.45, 0.85, 1.15, 0.06); volet(A, x - 0.68, 4.45, 0.42, 1.15, 0.12, 0x6b4a32);
        fenetre(A, x, 1.75, 1.0, 1.5, 0); volet(A, x + 0.76, 1.75, 0.45, 1.5, 0.08, 0x6b4a32);
        A.box(1.2, 0.09, 0.18, x, 0.95, 0.09, pierre);
        A.box(0.22, 4.2, 0.3, -W / 2 + pas * i + 0.11, 2.1, 0.12, bois);
      }
      cable(A, [-W / 2 - 0.4, 4.15, 0.5], [W / 2 + 0.4, 4.15, 0.5], 0.07, 0x6e5a4c);
    },
  },
  // ——— Petite maison à pignon, volets bleus
  1172: {
    arete: 4,
    largeur: 6.2,
    plan(A, S, W, D, { mat, fenetre, corps, volet, lanterne, pot, cable }) {
      const creme = mat(0xe8e1d0), tuile = mat(0x4f4c4a), bois = mat(0x5a3a28), pierre = mat(0xc9c3b4);
      corps(A, 0, W, 4.6, D, creme);
      for (const z of [0, -D]) A.tri([[-W / 2, 4.6, z], [W / 2, 4.6, z], [0, 7.1, z]], creme);
      for (const s of [-1, 1]) { A.quad([s * (W / 2 + 0.45), 4.25, 0.5], [0, 7.3, 0.5], [0, 7.3, -D - 0.3], [s * (W / 2 + 0.45), 4.25, -D - 0.3], tuile); cable(A, [s * (W / 2 + 0.45), 4.22, 0.5], [0, 7.27, 0.5], 0.08, 0x5a3a28); }
      for (const [x, y] of [[-1.4, 3.3], [1.4, 3.3], [0, 5.4], [1.4, 1.35]]) {
        fenetre(A, x, y, 0.75, 1.05, 0); for (const s of [-1, 1]) volet(A, x + s * 0.6, y, 0.38, 1.1, 0.08, 0x3f6a9e);
        A.box(0.95, 0.08, 0.18, x, y - 0.6, 0.09, pierre);
      }
      A.box(1.2, 2.3, 0.08, -1.3, 1.15, 0.02, pierre); A.box(0.96, 2.14, 0.12, -1.3, 1.07, 0.05, bois); A.box(0.07, 0.07, 0.06, -0.96, 1.05, 0.14, mat(0xc9a43a));
      lanterne(A, -0.45, 2.35, 0); pot(A, -2.3, 0.4, 0.4); pot(A, -0.3, 0.4, 0.35);
      A.box(0.6, 1.0, 0.6, W * 0.22, 6.6, -D * 0.4, pierre);
      cable(A, [W / 2 - 0.1, 4.5, 0.1], [W / 2 - 0.1, 0.1, 0.1], 0.05, 0x9aa3a8);
    },
  },
};
