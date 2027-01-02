// Bâtiments de du (renfort de la zone E5). Emprises : 1755, 1767, 1694, 1756. Seul du écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489).
// 1755 et 1756 : non reconnus sur les captures (masqués par la végétation), laissés à l'aspect par défaut : rien d'inventé.
export default {
  // ——— Maison blanche à toit en croupe gris, fenêtre de toit, volets gris (captures 151126, 151131). Rez-de-chaussée masqué : mur nu.
  1767: {
    arete: 5,
    plan(A, S, W, D, { mat, fenetre, corps, volet }) {
      const blanc = mat(0xeeeae2), toit = mat(0x5b5955), rive = mat(0x4a3b30), gris = mat(0x8f949a);
      const egout = 5.9, faite = 9.4, deb = 0.6, demi = Math.max(0.8, (W - D) / 2);
      corps(A, 0, W, egout, D, blanc);
      const a = [-W / 2 - deb, egout, deb], b = [W / 2 + deb, egout, deb], c = [W / 2 + deb, egout, -D - deb], d = [-W / 2 - deb, egout, -D - deb];
      const f = [-demi, faite, -D / 2], g = [demi, faite, -D / 2];
      A.quad(a, b, g, f, toit); A.quad(c, d, f, g, toit); A.tri([b, c, g], toit); A.tri([d, a, f], toit);
      A.box(W + 2 * deb, 0.18, 0.1, 0, egout - 0.02, deb, rive);
      // fenêtre de toit, couchée sur le pan avant
      const pan = (x, t, dz = 0.04) => [x, egout + t * (faite - egout) + dz, deb - t * (deb + D / 2)];
      A.quad(pan(-0.75, 0.45), pan(0.75, 0.45), pan(0.75, 0.7), pan(-0.75, 0.7), gris);
      A.quad(pan(-0.6, 0.48, 0.07), pan(0.6, 0.48, 0.07), pan(0.6, 0.67, 0.07), pan(-0.6, 0.67, 0.07), mat(0x6f8f8a, { roughness: 0.15, metalness: 0.4 }));
      // deux fenêtres à l'étage, volets gris ouverts à écharpes
      for (const x of [-W / 4, W / 4]) {
        fenetre(A, x, 4.45, 1.55, 1.25, 0);
        A.box(1.62, 0.08, 0.2, x, 3.78, 0.1, blanc);
        for (const s of [-1, 1]) volet(A, x + s * 1.18, 4.45, 0.72, 1.32, 0.08, 0x5d6065);
      }
      A.box(0.1, egout, 0.1, W / 2 - 0.15, egout / 2, 0.08, rive);
    },
  },
  // ——— Maison à galerie couverte : poteaux blancs, garde-corps en bois, pignon blanc, toit gris (captures 151224, 151218). Base masquée par la haie.
  1694: {
    arete: 2,
    plan(A, S, W, D, { mat, fenetre, corps }) {
      const blanc = mat(0xf1eee6), creme = mat(0xe6d8b4), toit = mat(0x5f6164), bois = mat(0x6e4a32);
      const sol = 2.7, egout = 5.1, faite = 6.6, deb = 0.5, av = 1.6;   // galerie en avant du mur
      corps(A, 0, W, sol, D, blanc);
      A.box(W, egout - sol, D, 0, (sol + egout) / 2, -D / 2, creme);
      A.box(W, 0.18, av, 0, sol, av / 2, blanc);
      for (let i = 0; i <= 3; i += 1) A.box(0.18, egout, 0.18, -W / 2 + 0.1 + i * (W - 0.2) / 3, egout / 2, av, blanc);
      for (const y of [sol + 0.45, sol + 1.0]) A.box(W, 0.09, 0.07, 0, y, av, bois);
      for (let x = -W / 2 + 0.25; x < W / 2 - 0.1; x += 0.22) A.box(0.05, 0.9, 0.04, x, sol + 0.55, av, bois);
      for (const x of [-W / 4, W / 4]) { fenetre(A, x, 3.85, 0.95, 1.2, 0); A.box(0.3, 1.25, 0.05, x + 0.68, 3.85, 0.04, bois); }
      const z0 = av + deb, z1 = -D - deb;
      for (const s of [-1, 1]) { const bx = s * (W / 2 + deb); A.quad([bx, egout, z0], [0, faite, z0], [0, faite, z1], [bx, egout, z1], toit); }
      A.tri([[-W / 2, egout, av], [W / 2, egout, av], [0, faite - 0.12, av]], blanc);
      A.tri([[W / 2, egout, -D], [-W / 2, egout, -D], [0, faite - 0.12, -D]], blanc);
    },
  },
};
