// Bâtiments de sa (renfort de la zone E5). Emprises : 1721, 1695, 1718, 1697. Seul sa écrit ce fichier. Aucun import.
// Relevé sur les captures du 2026-12-26 (référence seulement). Ce qui n'est pas visible sur les photos reste nu.

// toit à deux pans, faîtage parallèle à la façade (égout devant), avec pignons latéraux
function toitLong(A, W, D, egout, faite, deb, couv, pignonMat) {
  const x = W / 2 + deb, zf = deb, zb = -D - deb, zm = -D / 2, y = egout - deb * (faite - egout) / (D / 2);
  A.quad([-x, y, zf], [x, y, zf], [x, faite, zm], [-x, faite, zm], couv);
  A.quad([x, y, zb], [-x, y, zb], [-x, faite, zm], [x, faite, zm], couv);
  for (const s of [-1, 1]) A.tri([[s * W / 2, egout, 0], [s * W / 2, egout, -D], [s * W / 2, faite, zm]], pignonMat);
}

export default {
  // toit métallique gris à joints debout, sous la route, derrière les pins (151303, 151310). Murs non visibles.
  1721: {
    arete: 3,
    plan(A, S, W, D, { mat, corps, cable }) {
      const mur = mat(0xd8d2c4), tole = mat(0x9aa0a6, { metalness: 0.35, roughness: 0.55 }), egout = 3.2, faite = 5.6, deb = 0.6;
      corps(A, 0, W, egout, D, mur);
      A.tri([[-W / 2, egout, 0], [W / 2, egout, 0], [0, faite, 0]], mur);
      A.tri([[W / 2, egout, -D], [-W / 2, egout, -D], [0, faite, -D]], mur);
      const x = W / 2 + deb, y = egout - deb * (faite - egout) / (W / 2);
      for (const s of [-1, 1]) {
        A.quad([s * x, y, deb], [0, faite + 0.08, deb], [0, faite + 0.08, -D - deb], [s * x, y, -D - deb], tole);
        for (let z = deb; z >= -D - deb; z -= 0.62) cable(A, [s * x, y + 0.04, z], [0, faite + 0.12, z], 0.03, 0x7f868c);
      }
      cable(A, [0, faite + 0.14, deb], [0, faite + 0.14, -D - deb], 0.08, 0x6f757b);
      A.box(0.5, 1.1, 0.5, -W * 0.22, faite - 0.3, -D * 0.7, mat(0xc9c4b8)); A.box(0.62, 0.12, 0.62, -W * 0.22, faite + 0.3, -D * 0.7, mat(0x55585c));
    },
  },
  // maison claire à loggia derrière la haie (151224, 151218) : toit gris, poteaux blancs, garde-corps en bois
  1695: {
    arete: 0,
    plan(A, S, W, D, { mat, fenetre, corps, VITRE, cable }) {
      const creme = mat(0xe9e2d0), blanc = mat(0xf2efe8), bois = mat(0x7a4a32), egout = 6.0, faite = 8.4;
      corps(A, 0, W, egout, D, creme);
      toitLong(A, W, D, egout, faite, 0.7, mat(0x6b6e74), creme);
      // dalle de la loggia, poteaux, lisses et barreaux
      A.box(W * 0.82, 0.18, 1.3, 0, 3.0, 0.65, blanc);
      for (let i = 0; i <= 4; i += 1) A.box(0.22, 2.9, 0.22, (i / 4 - 0.5) * W * 0.8, 4.55, 1.18, blanc);
      for (const y of [3.18, 4.02]) A.box(W * 0.8, 0.09, 0.09, 0, y, 1.22, bois);
      for (let x = -W * 0.39; x <= W * 0.39; x += 0.22) A.box(0.06, 0.82, 0.05, x, 3.6, 1.22, bois);
      for (const x of [-0.3, -0.1, 0.1, 0.3]) { A.box(1.3, 2.1, 0.06, x * W, 4.15, 0.03, VITRE()); A.box(0.07, 2.1, 0.08, x * W, 4.15, 0.06, blanc); }
      // rez-de-chaussée (en partie caché par la haie)
      for (const x of [-0.3, 0, 0.3]) fenetre(A, x * W, 1.5, 1.1, 1.2, 0);
      cable(A, [-W / 2 - 0.7, 5.75, 0.72], [W / 2 + 0.7, 5.75, 0.72], 0.07, 0x8a9096);
      A.box(0.55, 1.0, 0.55, W * 0.25, faite - 0.1, -D * 0.4, creme);
    },
  },
  // chalet sur la butte (151246, 151253) : soubassement blanc, étage en bois brun-rouge, volets bruns, balcon à droite
  1718: {
    arete: 8,
    plan(A, S, W, D, { mat, fenetre, corps, volet, cable }) {
      const blanc = mat(0xe8e6df), bois = mat(0x5e3430), sombre = mat(0x43282a), fer = mat(0xb9bcc0), egout = 6.0, faite = 8.3;
      corps(A, 0, W, 3.2, D, blanc);
      A.box(W, egout - 3.2, D, 0, (egout + 3.2) / 2, -D / 2, bois);
      for (let x = -W / 2 + 0.2; x < W / 2; x += 0.32) A.box(0.025, egout - 3.2, 0.02, x, (egout + 3.2) / 2, 0.012, sombre);
      toitLong(A, W, D, egout, faite, 0.8, mat(0x45474c), bois);
      for (const [x, w] of [[-W * 0.27, 1.1], [W * 0.02, 0.8]]) {
        fenetre(A, x, 2.0, w, 0.95, 0);
        for (const c of [-1, 1]) volet(A, x + c * (w / 2 + 0.32), 2.0, 0.5, 1.02, 0.08, 0x7a3b30);
      }
      fenetre(A, W * 0.24, 4.75, 0.6, 0.7, 0.02);
      // balcon à droite : porte, dalle, garde-corps métallique
      A.box(1.2, 2.1, 0.08, W * 0.3, 2.25, 0.03, sombre);
      A.box(W * 0.3, 0.14, 1.0, W * 0.34, 1.15, 0.5, blanc);
      A.box(W * 0.3, 0.06, 0.06, W * 0.34, 2.2, 0.98, fer);
      for (let i = 0; i <= 14; i += 1) A.box(0.035, 1.0, 0.035, W * (0.19 + i / 14 * 0.3), 1.7, 0.98, fer);
      cable(A, [-W / 2 - 0.8, 5.65, 0.82], [W / 2 + 0.8, 5.65, 0.82], 0.07, 0x55585c);
      for (const [x, h] of [[W * 0.02, 1.5], [-W * 0.1, 0.8]]) { A.box(0.45, h, 0.45, x, faite - 0.3 + h / 2, -D / 2, blanc); A.box(0.56, 0.1, 0.56, x, faite - 0.25 + h, -D / 2, sombre); }
    },
  },
  // grange en bois grisé au bord de la route (151203 à 151213) : bardage vertical à gauche, charpente ouverte à droite, toit débordant.
  // La donnée dit 12,7 m ; sur la photo elle n'a qu'un niveau : la photo fait foi.
  1697: {
    arete: 2,
    plan(A, S, W, D, { THREE, mat, corps, cable }) {
      const planche = mat(0x4a3d33), claire = mat(0x6a5a4a), poutre = mat(0x2e241d), tole = mat(0x3d3a37, { metalness: 0.3 });
      const egout = 3.4, plein = W * 0.55, gx = -W / 2 + plein / 2;
      corps(A, gx, plein, egout, D, planche);
      for (let x = -W / 2 + 0.12, i = 0; x < -W / 2 + plein; x += 0.24, i += 1) A.box(0.19, egout - 0.1 - (i % 3) * 0.05, 0.03, x, egout / 2, 0.02, i % 4 ? planche : claire);
      // partie ouverte : fond sombre, poteaux, sablière et jambes de force
      const ox = -W / 2 + plein, ow = W - plein;
      A.box(ow, egout + 2, 0.12, ox + ow / 2, egout / 2 - 1, -D, poutre);
      for (let i = 0; i <= 2; i += 1) {
        const x = ox + (i / 2) * (ow - 0.12) + 0.06;
        A.box(0.18, egout + 1.5, 0.18, x, egout / 2 - 0.75, -0.1, poutre);
        for (const s of [-1, 1]) if (!(i === 2 && s > 0)) A.add(new THREE.BoxGeometry(0.1, 1.1, 0.1), poutre, x + s * 0.38, egout - 0.48, -0.1, 0, 0, s * 0.75);
      }
      A.box(W, 0.2, 0.2, 0, egout, -0.1, poutre);
      // toit à faible pente, débord vers la route, chevrons apparents
      const haut = egout + 1.1;
      A.quad([-W / 2 - 0.5, egout + 0.05, 1.2], [W / 2 + 0.5, egout + 0.05, 1.2], [W / 2 + 0.5, haut, -D - 0.3], [-W / 2 - 0.5, haut, -D - 0.3], tole);
      for (let x = -W / 2; x <= W / 2 + 0.01; x += W / 9) cable(A, [x, egout - 0.02, 1.15], [x, egout + 0.2, -0.1], 0.06, 0x2e241d);
      for (const s of [-1, 1]) A.tri([[s * W / 2, egout, 0], [s * W / 2, egout, -D], [s * W / 2, haut, -D]], planche);
    },
  },
};
