// Bâtiments de noa (renfort de la zone D3). Emprises : 1138, 965, 741, 1135. Seul noa écrit ce fichier. Aucun import.
export default {
  // Résidence beige, toit d'ardoise, balcons de bois sombre à gauche (photos 151948, 152012)
  1138: { arete: 0, plan(A, S, W, D, o) {
    const mur = o.mat(0xd8c49c), ardoise = o.mat(0x50555e), bois = 0x3b2a22, boisM = o.mat(bois), soub = o.mat(0x9b948a);
    const eg = 10.9, fa = 14.8, e = 0.8, l = -W / 2 - e, r = W / 2 + e, z = -D / 2;
    o.corps(A, 0, W, eg, D, mur); A.box(W + 0.1, 0.7, 0.12, 0, 0.35, 0.03, soub);
    A.quad([l, eg, e], [r, eg, e], [r, fa, z], [l, fa, z], ardoise); A.quad([r, eg, -D - e], [l, eg, -D - e], [l, fa, z], [r, fa, z], ardoise);
    for (const [x, s] of [[-W / 2, -1], [W / 2, 1]]) { const t = [[x, eg, 0], [x, eg, -D], [x, fa, z]]; A.tri(s > 0 ? t : [t[1], t[0], t[2]], mur); }
    // avancée de gauche : loggias à balcons de bois, petit pignon
    const wa = W * 0.38, xa = -W / 2 + wa / 2 + 0.3;
    for (let n = 0; n < 4; n += 1) { const y = 1.55 + n * 2.8; for (const k of [-0.22, 0.22]) o.fenetre(A, xa + k * wa, y, 1.15, 1.9, 0, bois); if (n) o.balcon(A, xa, 0.15 + n * 2.8, wa, 0, bois, 1.0, 0.1); }
    for (const x of [xa - wa / 2, xa + wa / 2]) A.box(0.18, eg - 0.2, 0.18, x, eg / 2, 1.0, boisM);
    o.pignon(A, xa, wa + 0.5, eg, eg + 2.6, 2.4, mur, ardoise, 0, 0.45);
    for (let n = 0; n < 4; n += 1) for (const k of [0.02, 0.21, 0.37]) if (!(n === 0 && k < 0.1)) o.fenetre(A, W * k, 1.6 + n * 2.8, k < 0.1 ? 0.7 : 1.1, 1.25, 0, bois, false);
    A.box(1.3, 2.3, 0.1, W * 0.04, 1.15, 0.04, o.mat(0x3a302a));
  } },
  // Agence : rez-de-chaussée en pierre, étages bardés de bois sombre, auvent sur poteaux (photos 144827, 144757)
  965: { arete: 4, plan(A, S, W, D, o) {
    const pierre = o.mat(0xaaa294), joint = o.mat(0x8d867a), bois = o.mat(0x2f2a28), metal = o.mat(0x33353a), cadre = o.mat(0xd9d7d0);
    o.corps(A, 0, W, 3.3, D, pierre); for (let y = 0.45; y < 2.9; y += 0.45) A.box(W, 0.03, 0.02, 0, y, 0.01, joint);
    o.corps(A, 0, W, 7.6, D, bois); A.box(W + 0.02, 3.3, 0.02, 0, 1.65, 0.02, pierre); for (let y = 0.45; y < 3.2; y += 0.45) A.box(W, 0.03, 0.02, 0, y, 0.035, joint);
    for (const y of [4.45, 6.45]) { A.box(W * 0.9, 1.15, 0.05, 0, y, 0.02, cadre); for (let x = -W * 0.4; x <= W * 0.41; x += W * 0.16) A.box(W * 0.13, 0.95, 0.06, x, y, 0.04, o.VITRE()); }
    A.box(W + 0.3, 0.3, D + 0.3, 0, 7.75, -D / 2, metal);
    for (const x of [-W * 0.3, W * 0.02, W * 0.33]) { A.box(2.6, 1.9, 0.08, x, 1.6, 0.06, metal); A.box(2.4, 1.7, 0.06, x, 1.6, 0.11, o.VITRE()); }
    A.box(W * 0.98, 0.28, 1.5, 0, 3.05, 0.75, metal); for (const x of [-W * 0.46, -W * 0.15, W * 0.18, W * 0.46]) A.box(0.14, 2.95, 0.14, x, 1.48, 1.4, metal);
    o.enseigne(S, "L'AGENCE", 2.6, 0.45, -W * 0.22, 3.05, 1.52, "#33353a", "#f2f0ea");
  } },
  // Supermarché : façade de bois, auvent métallique gris, trois petits pignons (photos 144842, 144857)
  741: { arete: 8, plan(A, S, W, D, o) {
    const bois = o.mat(0x8a5a36), sombre = o.mat(0x4a3326), metal = o.mat(0x8c9094), rouge = o.mat(0x9e2a22), toit = o.mat(0x5d6066);
    o.corps(A, 0, W, 3.9, D, bois); A.box(W + 0.2, 0.25, 0.3, 0, 3.95, 0.02, sombre);
    for (let i = 0; i < 9; i += 1) { const x = -W * 0.42 + i * W * 0.105; A.box(W * 0.085, 2.1, 0.08, x, 1.1, 0.04, o.VITRE()); A.box(0.14, 2.45, 0.12, x - W * 0.05, 1.22, 0.07, rouge); }
    A.quad([-W / 2, 3.0, 0.05], [W / 2, 3.0, 0.05], [W / 2, 2.55, 1.3], [-W / 2, 2.55, 1.3], metal);
    A.quad([-W / 2, 2.54, 1.3], [W / 2, 2.54, 1.3], [W / 2, 2.99, 0.05], [-W / 2, 2.99, 0.05], sombre);
    for (const [x, w, h] of [[-W * 0.32, 4.2, 5.4], [0, 6.4, 6.6], [W * 0.34, 4.2, 5.4]]) o.pignon(A, x, w, 3.5, h, 2.2, bois, toit, 0, 0.4);
    o.enseigne(S, "CASINO", 4.2, 0.8, 0, 4.45, 0.4, "#4a3326", "#e8352a");
  } },
  // Maison basse presque cachée par la haie : d'après le peu visible en hiver (photo 152041), détails supposés
  1135: { arete: 1, plan(A, S, W, D, o) {
    const mur = o.mat(0xe6e0d2), toit = o.mat(0x6a6e74), volet = 0x5a4232;
    o.corps(A, 0, W, 3.2, D, mur); o.pignon(A, 0, W, 3.2, 5.8, D, mur, toit, 0, 0.6);
    for (const x of [-W * 0.28, W * 0.28]) o.fenetre(A, x, 1.6, 1.1, 1.2, 0, volet);
    A.box(1.0, 2.15, 0.1, 0, 1.07, 0.04, o.mat(volet)); o.fenetre(A, 0, 4.0, 0.8, 0.8, 0, volet, false);
  } },
};
