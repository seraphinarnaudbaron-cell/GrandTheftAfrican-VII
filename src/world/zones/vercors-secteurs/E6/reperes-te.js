// Bâtiments de te (renfort de la zone E6). Emprises : 1908 et 1907. Seul te écrit ce fichier. Aucun import.
// 1898 : caché par la végétation sur 150618 et 150623, laissé à l'aspect par défaut (rien d'inventé).
// 1908 : arête 0 (celle que montrent 150735 et 150741), et non l'arête 1 de la fiche. Rez-de-chaussée caché sur les
// photos par l'annexe à toit métallique (emprise 1909, à wa) : rien n'y est dessiné.
export default {
  1908: {
    arete: 0,
    plan(A, S, W, D, { mat, fenetre, corps, volet, VITRE, cable }) {
      const creme = mat(0xd9d2bf), bois = mat(0x5b3a28), sombre = mat(0x3b261b), pierre = mat(0xb7ad9c),
        fer = mat(0x3a3634);
      const z = 0, egG = 7.0, egD = 6.2, faite = 9.0, xf = W * 0.2, l = -W / 2, r = W / 2;
      // corps principal : murs crème, pignon de bois, toit à deux pans inégaux et grand débord
      corps(A, 0, W, egD, D, creme);
      A.tri([[l, egD, z], [r, egD, z], [xf, faite, z]], bois);
      A.tri([[l, egD, z], [xf, faite, z], [l, egG, z]], bois);
      for (const [bx, by] of [[l - 0.6, egG - 0.1], [r + 0.6, egD - 0.4]]) {
        A.quad([bx, by + 0.14, z + 0.9], [xf, faite + 0.22, z + 0.9], [xf, faite + 0.22, -D - 0.3], [bx, by + 0.14, -D - 0.3], sombre);
        A.quad([bx, by, z + 0.9], [xf, faite + 0.08, z + 0.9], [xf, faite + 0.08, z], [bx, by, z], bois);
      }
      for (const x of [-W * 0.36, -W * 0.1, W * 0.42]) { cable(A, [x, 6.25, z + 0.05], [x, 7.05, z + 0.75], 0.07, 0x3b261b); A.box(0.16, 0.16, 0.85, x, 7.1, z + 0.42, sombre); }
      A.box(0.75, faite - 0.2, 0.3, xf + 0.1, (faite - 0.2) / 2, z + 0.12, pierre);          // chaînage vertical clair
      for (const x of [-W * 0.3, -W * 0.02]) {                                                // fenêtres de l'étage
        fenetre(A, x, 5.2, 0.95, 1.15, z);
        for (const c of [-1, 1]) volet(A, x + c * 0.78, 5.2, 0.55, 1.22, z + 0.09);
      }
      // balcon à droite, porte-fenêtre et volet
      const bx = W * 0.37, bw = W * 0.24;
      A.box(1.0, 2.0, 0.08, bx, 4.9, z + 0.03, VITRE()); volet(A, bx - 0.85, 4.9, 0.5, 2.0, z + 0.09);
      A.box(bw, 0.16, 1.0, bx, 3.82, z + 0.5, pierre); A.box(bw, 0.07, 0.07, bx, 4.85, z + 1.0, fer);
      for (let x = bx - bw / 2; x <= bx + bw / 2 + 0.01; x += 0.18) A.box(0.04, 1.0, 0.04, x, 4.37, z + 1.0, fer);
      cable(A, [W * 0.05, faite + 0.2, -6], [W * 0.05, faite + 1.0, -6], 0.02, 0x555555);
      A.box(0.6, 0.04, 0.04, W * 0.05, faite + 0.95, -6, fer);
    },
  },
  1907: {
    arete: 0,
    plan(A, S, W, D, { mat, corps }) {
      const rondin = mat(0x8a5a34), joint = mat(0x5e3b22), rive = mat(0xb06f3c), toit = mat(0x4c5054), porte = mat(0x3a2416);
      const eg = 2.3, faite = 3.7, d = 0.5;
      corps(A, 0, W, eg, D, rondin);
      for (const z of [0, -D]) A.tri([[-W / 2, eg, z], [W / 2, eg, z], [0, faite, z]], rondin);
      for (let y = 0.2; y < eg; y += 0.24) {
        A.box(W + 0.16, 0.035, 0.03, 0, y, 0.015, joint);
        for (const s of [-1, 1]) A.box(0.03, 0.035, D, s * (W / 2 + 0.012), y, -D / 2, joint);
      }
      const bas = eg - d * (faite - eg) / (W / 2);
      for (const s of [-1, 1]) {
        const x = s * (W / 2 + d);
        A.quad([x, bas + 0.12, 0.7], [0, faite + 0.14, 0.7], [0, faite + 0.14, -D - 0.25], [x, bas + 0.12, -D - 0.25], toit);
        A.quad([x, bas, 0.7], [0, faite + 0.02, 0.7], [0, faite + 0.14, 0.7], [x, bas + 0.12, 0.7], rive);
        for (let z = 0.5; z > -D - 0.2; z -= 0.4) A.quad([x, bas + 0.135, z], [0, faite + 0.155, z], [0, faite + 0.155, z - 0.05], [x, bas + 0.135, z - 0.05], porte);
      }
      A.box(0.85, 1.8, 0.06, -0.35, 0.9, 0.04, porte);
      A.box(0.55, 0.5, 0.05, 0.7, 1.45, 0.04, porte);
    },
  },
};
