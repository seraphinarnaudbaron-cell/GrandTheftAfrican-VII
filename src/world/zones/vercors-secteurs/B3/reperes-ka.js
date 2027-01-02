// Bâtiments de ka (renfort de la zone B3). Emprises : 192, 165, 180, 162. Seul ka écrit ce fichier. Aucun import.
// Modèle : ../C4a/reperes.js (emprise 489). Façades relevées à l'œil sur les captures images/travail_indien/ (cotes estimées, ±0,5 m).
// Repère local : x le long de la façade (droite = droite du passant), z = 0 sur l'arête avant, positif vers la rue.

/** Toit à deux pans, faîte parallèle à la façade, en tôle nervurée, avec pignons latéraux et gouttière. */
function toitTole(A, O, x0, x1, egout, faite, D, toit, mur, z0 = 0, deb = 0.6) {
  const { mat, cable } = O, zf = z0 + deb, zm = z0 - D / 2, za = z0 - D - 0.3, ya = egout - deb * (faite - egout) / (D / 2);
  A.quad([x0 - 0.3, ya, zf], [x1 + 0.3, ya, zf], [x1 + 0.3, faite, zm], [x0 - 0.3, faite, zm], toit);
  A.quad([x1 + 0.3, egout, za], [x0 - 0.3, egout, za], [x0 - 0.3, faite, zm], [x1 + 0.3, faite, zm], toit);
  A.tri([[x0, egout, z0], [x0, faite, zm], [x0, egout, z0 - D]], mur); A.tri([[x0, egout, z0 - D], [x0, faite, zm], [x0, egout, z0]], mur);
  A.tri([[x1, egout, z0], [x1, faite, zm], [x1, egout, z0 - D]], mur); A.tri([[x1, egout, z0 - D], [x1, faite, zm], [x1, egout, z0]], mur);
  for (let x = x0; x <= x1 + 0.01; x += 0.9) cable(A, [x, ya + 0.03, zf], [x, faite + 0.03, zm], 0.022, 0x59636e);   // nervures de la tôle
  A.box(x1 - x0 + 0.7, 0.14, 0.14, (x0 + x1) / 2, ya - 0.04, zf, mat(0x8a929a));   // gouttière
  A.box(x1 - x0 + 0.7, 0.12, 0.3, (x0 + x1) / 2, faite + 0.05, zm, mat(0x8a929a));  // faîtière
}

/** Porte sectionnelle : panneaux horizontaux, encadrement, seuil ; `hublots` = nombre de petits carreaux. */
function sectionnelle(A, O, x, w, h, couleur, joint, hublots = 0, z = 0) {
  const { mat, VITRE } = O;
  A.box(w + 0.2, h + 0.1, 0.06, x, (h + 0.1) / 2, z + 0.02, mat(0x8d877b));
  A.box(w, h, 0.08, x, h / 2, z + 0.06, mat(couleur));
  for (let y = h / 5; y < h - 0.1; y += h / 5) A.box(w, 0.03, 0.02, x, y, z + 0.11, mat(joint));
  for (let i = 0; i < hublots; i += 1) {
    const hx = x - w / 2 + (i + 0.5) * w / hublots;
    A.box(w / hublots * 0.66, 0.42, 0.02, hx, h * 0.5, z + 0.11, mat(0x2b3038)); A.box(w / hublots * 0.54, 0.32, 0.02, hx, h * 0.5, z + 0.125, VITRE());
  }
  A.box(w + 0.3, 0.08, 0.35, x, 0.04, z + 0.12, mat(0x9b968c));
}

export default {
  // ——— maison blanche à grand pignon de bois sombre, deux balcons à lisses horizontales et store gris (photos 150016, 150022)
  192: {
    arete: 0,
    plan(A, S, W, D, O) {
      const { mat, fenetre, corps, VITRE, eclat, cable, lanterne } = O;
      const blanc = mat(0xe9e8e2), bois = mat(0x3f2a20), lisse = mat(0x4a3226), toit = mat(0x4c5056), rive = mat(0xc9cbc8), brun = mat(0x4b2f25), dalle = mat(0xd9d5cc);
      const h = 5.4, ax = 1.5, faite = 8.8, eg = 5.6, ed = 6.0, deb = 0.7;
      corps(A, 0, W, h, D, blanc);
      // étage sous comble habillé de bois : pignons avant et arrière, joues
      for (const z of [0.02, -D]) {
        const P = [[-W / 2, h, z], [W / 2, h, z], [W / 2, ed, z], [ax, faite, z], [-W / 2, eg, z]];
        for (let i = 1; i < P.length - 1; i += 1) { A.tri(z > 0 ? [P[0], P[i], P[i + 1]] : [P[0], P[i + 1], P[i]], bois); }
      }
      A.quad([-W / 2, h, -D], [-W / 2, h, 0], [-W / 2, eg, 0], [-W / 2, eg, -D], bois);
      A.quad([W / 2, h, 0], [W / 2, h, -D], [W / 2, ed, -D], [W / 2, ed, 0], bois);
      for (let x = -W / 2 + 0.35; x < W / 2; x += 0.35) {   // joints verticaux du bardage
        const haut = x < ax ? eg + (faite - eg) * (x + W / 2) / (ax + W / 2) : ed + (faite - ed) * (W / 2 - x) / (W / 2 - ax);
        A.box(0.025, haut - h - 0.1, 0.02, x, (h + haut) / 2, 0.045, mat(0x2c1c15));
      }
      // toit débordant et ses planches de rive claires
      for (const [bx, by] of [[-W / 2, eg], [W / 2, ed]]) {
        const s = Math.sign(bx), x = bx + s * deb, y = by - deb * (faite - by) / Math.abs(bx - ax);
        A.quad([x, y + 0.08, 0.9], [ax, faite + 0.12, 0.9], [ax, faite + 0.12, -D - 0.4], [x, y + 0.08, -D - 0.4], toit);
        cable(A, [x, y + 0.08, 0.92], [ax, faite + 0.12, 0.92], 0.07, 0xc9cbc8);
        cable(A, [x, y + 0.04, 0.8], [x, y + 0.04, -D - 0.3], 0.07, 0x8a929a);
      }
      // rez-de-chaussée : petite fenêtre à gauche, fenêtre à croisillon, porte d'entrée brune, baie à droite
      fenetre(A, -8.1, 1.45, 0.55, 0.75, 0); fenetre(A, -8.1, 4.1, 0.55, 0.75, 0);
      fenetre(A, -2.9, 1.35, 1.6, 1.25, 0); A.box(0.05, 1.25, 0.04, -2.9, 1.35, 0.15, rive);
      A.box(1.2, 2.35, 0.1, 0.8, 1.18, 0.05, mat(0x8a4a2a)); A.box(0.34, 0.9, 0.03, 0.8, 1.55, 0.11, VITRE()); A.box(0.07, 0.07, 0.07, 1.22, 1.05, 0.14, mat(0xc9a43a, { metalness: 0.6 }));
      A.box(1.5, 0.12, 0.5, 0.8, 0.06, 0.25, dalle); lanterne(A, 1.9, 1.85, 0);
      fenetre(A, 5.3, 1.35, 2.0, 1.3, 0); A.box(0.05, 1.3, 0.04, 5.3, 1.35, 0.15, rive);
      // premier étage : fenêtre à volet fermé, deux portes-fenêtres à volets, grande baie
      fenetre(A, -2.9, 4.15, 1.6, 1.5, 0); A.box(1.62, 1.52, 0.07, -2.9, 4.15, 0.14, brun);
      for (let y = 3.55; y < 4.85; y += 0.16) A.box(1.56, 0.02, 0.02, -2.9, y, 0.185, mat(0x33201a));
      for (const x of [0.8, 3.0]) { A.box(1.35, 2.2, 0.1, x, 4.02, 0.05, brun); A.box(0.03, 2.2, 0.02, x, 4.02, 0.11, mat(0x2c1c15)); }
      fenetre(A, 5.6, 4.1, 1.9, 1.8, 0); A.box(0.06, 1.8, 0.04, 5.6, 4.1, 0.15, rive); eclat(A, 5.6, 4.1, 1.9, 1.8, 0.19);
      // balcons : dalle claire, poteaux et trois lisses horizontales
      const balconLisses = (x0, x1, y) => {
        const w = x1 - x0, x = (x0 + x1) / 2;
        A.box(w, 0.2, 1.1, x, y, 0.55, dalle);
        for (const dy of [0.42, 0.68, 0.98]) A.box(w, 0.11, 0.07, x, y + dy, 1.08, lisse);
        for (let px = x0; px <= x1 + 0.01; px += w / Math.round(w / 1.2)) A.box(0.08, 1.0, 0.08, px, y + 0.56, 1.05, lisse);
        for (const px of [x0, x1]) A.box(0.08, 0.1, 1.05, px, y + 0.98, 0.55, lisse);
      };
      balconLisses(-0.9, 9.3, 2.72);
      balconLisses(-0.9, 5.0, 5.42);
      // porte-fenêtre du comble et store gris
      A.box(2.6, 1.7, 0.06, 1.9, 6.4, 0.07, VITRE()); eclat(A, 1.9, 6.4, 2.6, 1.7, 0.105);
      for (const x of [0.6, 1.9, 3.2]) A.box(0.09, 1.7, 0.04, x, 6.4, 0.12, rive);
      A.quad([0.2, 6.95, 1.0], [4.3, 6.95, 1.0], [4.0, 7.55, 0.08], [0.5, 7.55, 0.08], mat(0x9a9da0));
      A.box(4.1, 0.14, 0.05, 2.25, 6.9, 1.0, mat(0x84878a));
      cable(A, [-W / 2 + 0.5, 5.5, 0.1], [-W / 2 + 0.5, 0.1, 0.1], 0.07, 0x3f2a20);   // descente d'eau brune
    },
  },
  // ——— hangar communal : deux grandes portes sectionnelles blanches à hublots, piliers en béton, toit en tôle (photo 150259)
  165: {
    arete: 7,
    plan(A, S, W, D, O) {
      const { mat, corps, cable } = O;
      const beton = mat(0xd6d0c0), pilier = mat(0xc8c2b2), toit = mat(0x8d98a3), egout = 5.1;
      corps(A, 0, W, egout, D, beton);
      sectionnelle(A, O, -2.6, 3.8, 4.3, 0xeeeeea, 0xc4c4be, 4);
      sectionnelle(A, O, 3.0, 4.4, 4.3, 0xeeeeea, 0xc4c4be, 6);
      for (const x of [-W / 2 + 0.3, 0.05, W / 2 - 0.3]) A.box(0.6, egout, 0.3, x, egout / 2, 0.1, pilier);
      A.box(W, 0.35, 0.34, 0, egout - 0.2, 0.12, pilier);   // poutre en façade
      for (let x = -W / 2 + 0.3; x < W / 2; x += 1.25) A.box(0.14, 0.18, 0.55, x, egout - 0.02, 0.3, mat(0x9a8d78));   // abouts de chevrons
      A.box(0.14, 0.9, 0.08, 0.05, 0.55, 0.3, mat(0x8a4f2a));   // planche posée contre le pilier
      toitTole(A, O, -W / 2, W / 2, egout + 0.15, 7.5, D, toit, beton);
      cable(A, [W / 2 - 0.08, egout, 0.3], [W / 2 - 0.08, 0.1, 0.3], 0.06, 0x8a929a);
    },
  },
  // ——— atelier bas : baie ouverte, porte sectionnelle gris foncé, consoles de bois sous l'égout ; aile grise en retrait à gauche (photos 150105, 150138)
  180: {
    arete: 9, profMax: 24,
    plan(A, S, W, D, O) {
      const { mat, corps, fenetre, cable, lanterne } = O;
      const creme = mat(0xd3c9b0), gris = mat(0x9c9a92), toit = mat(0x56636f), bois = mat(0x8a5a30), noir = mat(0x17181a), egout = 3.4;
      const d = Math.min(D, 23.4);
      // corps principal : mur arrière, joues, piliers, linteau ; la baie de gauche reste ouverte et sombre
      A.box(W, egout + 2, d - 2.5, 0, egout / 2 - 1, -2.5 - (d - 2.5) / 2, creme);
      A.box(6.0, egout, 0.05, -2.45, egout / 2, -2.45, noir);
      for (const [x, w] of [[-5.75, 0.6], [1.0, 0.9], [5.0, 2.1]]) A.box(w, egout, 2.5, x, egout / 2, -1.25, creme);
      A.box(6.0, egout - 2.9, 2.5, -2.45, (egout + 2.9) / 2, -1.25, creme);
      A.box(0.08, 2.9, 0.08, -2.3, 1.45, -0.3, mat(0x4a4d50));
      sectionnelle(A, O, 2.75, 2.5, 2.85, 0x3b4048, 0x272b31);
      // consoles de bois sous le débord
      for (const x of [-5.55, 0.75, 1.3, 4.6]) { A.box(0.12, 0.7, 0.12, x, egout - 0.35, 0.07, bois); cable(A, [x, egout - 0.65, 0.1], [x, egout - 0.08, 0.6], 0.055, 0x8a5a30); }
      lanterne(A, 0.95, 2.35, 0);
      toitTole(A, O, -W / 2, W / 2, egout + 0.1, 6.2, d, toit, creme, 0, 0.75);
      cable(A, [W / 2 - 0.1, egout, 0.12], [W / 2 - 0.1, 0.1, 0.12], 0.06, 0x8a929a);
      // aile de gauche en parpaings peints, en retrait : porte vitrée sombre et fenêtre
      const x0 = -11.85, x1 = -W / 2, xm = (x0 + x1) / 2, z = -2.2;
      corps(A, xm, x1 - x0, 3.0, 14.6, gris, z);
      A.box(1.15, 2.25, 0.08, xm + 1.1, 1.13, z + 0.05, mat(0x2a2e33)); A.box(0.75, 1.2, 0.02, xm + 1.1, 1.45, z + 0.1, O.VITRE());
      A.box(1.35, 0.1, 0.4, xm + 1.1, 0.05, z + 0.2, mat(0x8d877b));
      fenetre(A, xm - 1.5, 1.7, 1.5, 1.0, z);
      toitTole(A, O, x0, x1, 3.1, 4.9, 14.6, toit, gris, z, 0.45);
    },
  },
  // ——— atelier en parpaings : petite fenêtre à barreaux, grands vantaux de bois coulissants, large entrée ouverte (photos 150105, 150138)
  162: {
    arete: 5, profMax: 17,
    plan(A, S, W, D, O) {
      const { mat, cable, VITRE } = O;
      const parpaing = mat(0xa9a69c), joint = mat(0x86837a), bois = mat(0xb8894a), latte = mat(0x8f6a38), noir = mat(0x141312), fer = mat(0x3a3d40), toit = mat(0x626a72);
      const egout = 4.5, d = Math.min(D, 15.8), recul = 3.0;
      A.box(W, egout + 2, d - recul, 0, egout / 2 - 1, -recul - (d - recul) / 2, parpaing);
      A.box(8.8, egout - 0.6, 0.05, 2.4, (egout - 0.6) / 2, -recul + 0.03, noir);   // fond sombre de l'atelier
      A.box(W / 2 - 2.0 + 0.001, egout, recul, (-W / 2 - 2.0) / 2, egout / 2, -recul / 2, parpaing);   // partie gauche pleine
      A.box(W / 2 - 6.8, egout, recul, (6.8 + W / 2) / 2, egout / 2, -recul / 2, parpaing);
      A.box(8.8, 0.6, recul, 2.4, egout - 0.3, -recul / 2, parpaing);
      for (let y = 0.25; y < egout; y += 0.25) A.box(2.3, 0.015, 0.012, -W / 2 + 1.15, y, 0.008, joint);   // assises des parpaings
      for (let y = 0; y < egout - 0.25; y += 0.5) for (let x = -W / 2 + 0.5; x < -W / 2 + 2.2; x += 0.5) A.box(0.015, 0.25, 0.012, x, y + 0.125, 0.008, joint);
      A.box(0.6, 0.75, 0.06, -W / 2 + 1.5, 2.1, 0.02, VITRE());
      for (const x of [-0.18, 0, 0.18]) A.box(0.03, 0.8, 0.03, -W / 2 + 1.5 + x, 2.1, 0.07, fer);
      // vantaux de bois sur rail : à gauche de l'entrée et à son extrémité droite
      for (const [x, w] of [[-4.0, 3.9], [7.5, 1.35]]) {
        A.box(w, 3.85, 0.1, x, 1.95, 0.1, bois);
        for (let u = x - w / 2 + 0.3; u < x + w / 2; u += 0.3) A.box(0.014, 3.8, 0.012, u, 1.95, 0.158, latte);
        for (const y of [0.35, 3.55]) A.box(w, 0.12, 0.03, x, y, 0.165, latte);
      }
      A.box(W - 2.3, 0.1, 0.14, 1.1, 3.98, 0.14, fer);   // rail
      A.box(W, 0.3, 0.2, 0, egout - 0.15, 0.06, mat(0x7d766a));   // sablière
      // ce qu'on devine dans l'ombre : établi et échelle
      A.box(2.2, 0.9, 0.7, 3.6, 0.45, -recul + 0.5, mat(0x4a3d2c));
      for (const x of [-0.55, -0.2]) cable(A, [x, 0, -0.9], [x + 0.25, 2.6, -1.5], 0.035, 0x8a7a55);
      toitTole(A, O, -W / 2, W / 2, egout + 0.05, 6.2, d, toit, parpaing, 0, 0.7);
      cable(A, [-W / 2 + 0.1, egout, 0.14], [-W / 2 + 0.1, 0.1, 0.14], 0.06, 0x8a929a);
    },
  },
};
