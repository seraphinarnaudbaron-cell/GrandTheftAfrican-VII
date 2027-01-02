// Bâtiments de ro (renfort de la zone D3). Emprises : 1031, 1016, 996. Seul ro écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489). Proportions estimées à l'œil sur les captures (NON mesurées).
// 1013 volontairement absent : caché par un garage et des arbres sur ses deux captures (152143, 152149).

// Pan de toit dont le faîte fuit vers l'arrière (pignon face à la rue) : deux versants + rives en bois.
function toitPignon(A, cx, demi, egout, faite, z0, z1, toit, rive, deb = 0.6) {
  const by = egout - deb * (faite - egout) / demi;
  for (const s of [-1, 1]) {
    const bx = cx + s * (demi + deb);
    A.quad([bx, by + 0.1, z0], [cx, faite + 0.16, z0], [cx, faite + 0.16, z1], [bx, by + 0.1, z1], toit);
    A.quad([bx, by - 0.14, z0 + 0.02], [cx, faite - 0.06, z0 + 0.02], [cx, faite + 0.14, z0 + 0.02], [bx, by + 0.1, z0 + 0.02], rive);
  }
}
// Garde-corps en planches ajourées.
function balconBois(A, x, y, w, prof, bois, dalle) {
  A.box(w, 0.14, prof, x, y, prof / 2, dalle);
  A.box(w, 0.08, 0.1, x, y + 1.0, prof, bois); A.box(w, 0.08, 0.08, x, y + 0.2, prof, bois);
  const n = Math.round(w / 0.2);
  for (let i = 0; i <= n; i += 1) A.box(0.12, 0.82, 0.04, x - w / 2 + i * w / n, y + 0.6, prof, bois);
  for (const s of [-1, 1]) { A.box(0.08, 0.08, prof, x + s * w / 2, y + 1.0, prof / 2, bois); A.box(0.04, 0.82, prof, x + s * w / 2, y + 0.6, prof / 2, bois); }
}

export default {
  // ——— Chalet à pignon avancé, deux balcons en bois, fermes apparentes, portes de garage en bois (152031, 152036)
  1031: {
    arete: 2,
    plan(A, S, W, D, { mat, corps, VITRE, eclat, volet, cable }) {
      const crepi = mat(0xe6e3da), bois = mat(0x9a5a2c), sombre = mat(0x5f361c), toit = mat(0x3b3f47), dalle = mat(0xb9b2a6);
      const egout = 5.3, faite = 8.5, cx = -1.2, demi = 3.8;
      corps(A, 0, W, egout, D, crepi);
      // toit principal, faîte parallèle à la façade, et ses deux pignons latéraux
      for (const s of [-1, 1]) {
        const x = s * W / 2;
        A.tri([[x, egout, 0], [x, faite, -D / 2], [x, egout, -D]], crepi);
      }
      const xg = -W / 2 - 0.45, xd = W / 2 + 0.45;
      A.quad([xg, egout - 0.15, 0.55], [xd, egout - 0.15, 0.55], [xd, faite + 0.14, -D / 2], [xg, faite + 0.14, -D / 2], toit);
      A.quad([xg, faite + 0.14, -D / 2], [xd, faite + 0.14, -D / 2], [xd, egout - 0.15, -D - 0.55], [xg, egout - 0.15, -D - 0.55], toit);
      // pignon avancé
      A.tri([[cx - demi, egout, 0.04], [cx + demi, egout, 0.04], [cx, 9.1, 0.04]], crepi);
      toitPignon(A, cx, demi, egout, 9.1, 1.3, -D / 2, toit, bois);
      // fermes apparentes
      for (const s of [-1, 1]) {
        cable(A, [cx + s * demi, egout - 0.05, 1.12], [cx, 8.95, 1.12], 0.09, 0x9a5a2c);
        cable(A, [cx + s * 2.25, 2.75, 1.05], [cx + s * 2.25, 6.75, 1.05], 0.09, 0x9a5a2c);
        cable(A, [cx + s * 2.25, 5.9, 1.05], [cx + s * 3.0, 6.0, 1.05], 0.06, 0x9a5a2c);
      }
      cable(A, [cx - 1.55, 7.65, 1.12], [cx + 1.55, 7.65, 1.12], 0.08, 0x9a5a2c);
      cable(A, [cx, 7.65, 1.12], [cx, 8.95, 1.12], 0.07, 0x9a5a2c);
      // balcons
      balconBois(A, 0, 2.7, W + 0.1, 1.1, bois, dalle);
      balconBois(A, cx, 5.35, 4.5, 1.0, bois, dalle);
      // porte à volet en bois du pignon
      A.box(1.9, 1.7, 0.06, cx, 6.6, 0.07, sombre);
      for (const c of [-1, 1]) volet(A, cx + c * 0.46, 6.6, 0.9, 1.62, 0.12, 0x9a5a2c);
      // étage : grande baie, fenêtres à volets
      A.box(3.1, 1.85, 0.08, cx, 3.75, 0.03, bois); A.box(2.9, 1.7, 0.06, cx, 3.75, 0.07, VITRE()); eclat(A, cx, 3.75, 2.9, 1.7, 0.104); A.box(0.1, 1.7, 0.08, cx, 3.75, 0.1, bois);
      for (const [x, l] of [[3.6, 1.2], [-4.7, 0.9]]) {
        A.box(l + 0.12, 1.55, 0.08, x, 3.8, 0.03, bois); A.box(l, 1.43, 0.06, x, 3.8, 0.07, VITRE()); A.box(0.06, 1.43, 0.08, x, 3.8, 0.1, bois);
        for (const c of [-1, 1]) volet(A, x + c * (l / 2 + 0.34), 3.8, 0.58, 1.5, 0.08, 0x9a5a2c);
      }
      // rez-de-chaussée : deux portes de garage et une porte
      for (const x of [-2.3, 0.5]) {
        A.box(2.45, 2.3, 0.08, x, 1.15, 0.03, sombre); A.box(2.3, 2.2, 0.06, x, 1.1, 0.08, bois);
        for (let i = -4; i <= 4; i += 1) A.box(0.02, 2.2, 0.02, x + i * 0.255, 1.1, 0.115, sombre);
      }
      A.box(1.05, 2.15, 0.1, -4.8, 1.075, 0.05, sombre);
      // cheminée et gouttières
      A.box(0.6, 1.1, 0.6, cx + 0.35, 9.15, -1.6, mat(0xcfc9bc)); A.box(0.75, 0.12, 0.75, cx + 0.35, 9.75, -1.6, toit);
      for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) cable(A, [x, egout - 0.1, 0.12], [x, 0.1, 0.12], 0.05, 0x8d9296);
    },
  },

  // ——— Maison à bardage vertical en bois, pignon sur la rue, toit nervuré sombre, deux lucarnes (152143, 152149)
  1016: {
    arete: 4,
    profMax: 16,
    plan(A, S, W, D, { mat, corps, VITRE, eclat, cable }) {
      const bois = mat(0xb06c45), latte = mat(0x7f4a30), clair = mat(0xc98a5e), toit = mat(0x3a3e44), nerv = mat(0x2a2d32), cadre = mat(0x3b261b);
      const egout = 7.3, faite = 10.2, demi = W / 2, coupe = 7;
      corps(A, 0, W, egout, coupe, bois);
      corps(A, 1, W + 2, egout, D - coupe, bois, -coupe);
      A.tri([[-demi, egout, 0], [demi, egout, 0], [0, faite, 0]], bois);
      A.tri([[-demi, egout, -D], [demi + 2, egout, -D], [1, faite, -D]], bois);
      toitPignon(A, 0, demi, egout, faite, 0.8, -coupe, toit, clair, 0.7);
      toitPignon(A, 1, demi + 1, egout, faite, -coupe, -D - 0.5, toit, clair, 0.7);
      // couvre-joints du bardage : pignon (rue) et long pan nord (à gauche vu de la rue)
      for (let x = -demi + 0.18; x < demi; x += 0.34) A.box(0.045, egout + (faite - egout) * (1 - Math.abs(x) / demi), 0.03, x, (egout + (faite - egout) * (1 - Math.abs(x) / demi)) / 2, 0.02, latte);
      for (let z = -0.3; z > -D; z -= 0.42) if (z > -coupe) A.box(0.03, egout, 0.045, -demi - 0.02, egout / 2, z, latte);
      A.box(W + 0.05, 0.14, 0.06, 0, 2.95, 0.04, cadre); A.box(W + 0.05, 0.12, 0.06, 0, 5.6, 0.04, cadre);
      A.box(0.06, 0.14, coupe, -demi - 0.04, 4.6, -coupe / 2, latte);
      // sablière claire sous le long pan
      A.box(0.14, 0.26, coupe, -demi - 0.12, egout - 0.14, -coupe / 2, clair);
      // fenêtres sombres du pignon, côté droit
      for (const y of [4.3, 6.55]) { A.box(1.25, 1.35, 0.08, 1.55, y, 0.05, cadre); A.box(1.08, 1.18, 0.05, 1.55, y, 0.09, VITRE()); eclat(A, 1.55, y, 1.08, 1.18, 0.118); A.box(0.06, 1.18, 0.06, 1.55, y, 0.12, cadre); }
      // bande vitrée verticale sur le long pan
      A.box(0.1, 5.2, 0.55, -demi - 0.03, 3.7, -4.6, cadre);
      for (let y = 1.6; y < 6.3; y += 1.15) A.box(0.04, 0.95, 0.4, -demi - 0.09, y, -4.6, VITRE());
      // auvent bas du long pan
      A.quad([-demi, 3.0, -2.2], [-demi - 1.5, 2.35, -2.2], [-demi - 1.5, 2.35, -6.8], [-demi, 3.0, -6.8], latte);
      for (const z of [-2.4, -6.6]) cable(A, [-demi - 1.35, 0.1, z], [-demi - 1.35, 2.4, z], 0.07, 0x7f4a30);
      // deux lucarnes sur le versant nord, leurs joues et leurs petits toits
      const yToit = (x) => egout + (faite - egout) * (1 - Math.abs(x) / demi);
      for (const z of [-2.2, -5.4]) {
        const x = -1.7, y = yToit(x) + 0.35;
        A.box(1.2, 0.9, 1.25, x, y, z, bois); A.box(0.05, 0.55, 0.65, x - 0.63, y, z, VITRE());
        for (const s of [-1, 1]) A.quad([x - 0.85, y + 0.4, z + s * 0.85], [x - 0.85, y + 0.92, z], [x + 0.9, y + 0.92, z], [x + 0.9, y + 0.4, z + s * 0.85], toit);
        A.tri([[x - 0.62, y + 0.42, z - 0.62], [x - 0.62, y + 0.42, z + 0.62], [x - 0.62, y + 0.85, z]], clair);
      }
      // nervures du toit et cheminées
      for (let z = 0.6; z > -coupe; z -= 0.55) for (const s of [-1, 1]) cable(A, [s * (demi + 0.65), egout - 0.5, z], [0, faite + 0.2, z], 0.018, 0x2a2d32);
      for (const z of [-3.8, -10.5]) { A.box(0.55, 1.0, 0.55, 0.5, faite + 0.3, z, mat(0x8d8a85)); A.box(0.7, 0.1, 0.7, 0.5, faite + 0.86, z, nerv); }
    },
  },

  // ——— Maison crème à grand toit sombre très pentu, chevrons apparents au débord (152047, 152041)
  996: {
    arete: 9,
    profMax: 12,
    plan(A, S, W, D, { mat, corps, VITRE, eclat, volet, cable }) {
      const crepi = mat(0xd9d3c2), toit = mat(0x33363b), bois = mat(0x3f2c1f), volets = 0x4a3020, muret = mat(0xe4e1da);
      const egout = 2.9, faite = 7.8, demi = W / 2 - 0.5, deb = 0.95;
      corps(A, 0, demi * 2, egout, D, crepi);
      for (const z of [0, -D]) A.tri([[-demi, egout, z], [demi, egout, z], [0, faite, z]], crepi);
      toitPignon(A, 0, demi, egout, faite, 1.05, -D - 0.4, toit, bois, deb);
      // chevrons et pannes apparents sous le débord avant
      for (const s of [-1, 1]) for (let t = 0.08; t < 1; t += 0.14) {
        const x = s * (demi + deb) * (1 - t), y = egout + (faite - egout) * (1 - Math.abs(x) / demi) - 0.14;
        A.box(0.14, 0.14, 1.05, x, y, 0.52, bois);
      }
      // étage et comble : fenêtres à volets sombres
      for (const [x, y, l, h] of [[-1.9, 3.7, 0.85, 1.15], [1.7, 3.7, 0.85, 1.15], [0, 5.55, 0.7, 0.8]]) {
        A.box(l + 0.12, h + 0.12, 0.07, x, y, 0.03, muret); A.box(l, h, 0.05, x, y, 0.07, VITRE()); eclat(A, x, y, l, h, 0.098); A.box(0.05, h, 0.06, x, y, 0.1, muret);
        for (const c of [-1, 1]) volet(A, x + c * (l / 2 + 0.24), y, 0.4, h + 0.06, 0.07, volets);
        A.box(l + 0.25, 0.08, 0.18, x, y - h / 2 - 0.1, 0.1, muret);
      }
      // rez-de-chaussée : porte sous petit auvent, fenêtre, garde-corps de terrasse
      A.box(1.0, 2.1, 0.1, -1.0, 1.05, 0.05, bois); A.box(1.25, 0.9, 0.06, 1.9, 1.45, 0.04, VITRE());
      A.quad([-1.9, 2.55, 0], [-0.1, 2.55, 0], [-0.1, 2.3, 0.85], [-1.9, 2.3, 0.85], toit);
      for (let x = -demi + 0.2; x <= demi - 0.2; x += 0.24) if (Math.abs(x + 1.0) > 0.7) A.box(0.07, 0.8, 0.05, x, 0.5, 1.9, bois);
      A.box(demi - 1.9, 0.08, 0.08, -demi / 2 - 0.85, 0.92, 1.9, bois); A.box(demi - 0.1, 0.08, 0.08, demi / 2 - 0.05, 0.92, 1.9, bois);
      // cheminée et descente
      A.box(0.6, 1.3, 0.6, 1.3, faite - 0.6, -2.2, muret); A.box(0.72, 0.1, 0.72, 1.3, faite + 0.1, -2.2, toit);
      cable(A, [demi - 0.08, egout - 0.1, 0.1], [demi - 0.08, 0.1, 0.1], 0.05, 0x8d9296);
    },
  },
};
