// Bâtiments repères de la zone de Po (voir claude/vercors-zones/D4a.md). Seul Po écrit ce fichier. Aucun import : les outils arrivent en paramètre.
// Clé = numéro de l'emprise dans villard-5m.bati.json : { arete, largeur?, profMax?, plan(A, S, W, D, O) { … } }
// Proportions estimées à l'œil sur les photos 151807, 151822, 151837 (NON mesurées). L'emprise 1091 n'est visible sur aucune : non modélisée.

/** Maison de l'intercommunalité : bardage sombre, bandeaux de bois grisé, fenêtres hautes et étroites, entrée en retrait en bois orangé. */
function intercommunalite(A, S, W, D, O) {
  const sombre = O.mat(0x2f2c2a), brun = O.mat(0x453b33), gris = O.mat(0x8f857a), beton = O.mat(0xb4b0a8), orange = O.mat(0xa85a34), vitre = O.VITRE(), H = 7.2;
  O.corps(A, 0, W, H, D, sombre);
  A.box(W + 0.6, 0.75, 0.7, 0, H - 0.1, 0.15, gris);
  A.quad([-W / 2 - 0.4, H + 0.25, 0.5], [W / 2 + 0.4, H + 0.25, 0.5], [W / 2 + 0.4, H + 2, -D * 0.55], [-W / 2 - 0.4, H + 2, -D * 0.55], gris);
  for (const s of [-1, 1]) A.tri([[s * W / 2, H, 0], [s * W / 2, H + 2, -D * 0.55], [s * W / 2, H, -D * 0.55]], sombre);
  A.box(W * 0.62, 0.55, 0.55, -W * 0.19, 3.35, 0.2, gris);
  // Étage : panneaux alternés et fenêtres étroites.
  const n = 9, pas = W / n;
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + pas * (i + 0.5);
    A.box(pas * 0.45, 2.7, 0.08, x + pas * 0.22, 5.1, 0.03, brun);
    O.fenetre(A, x - pas * 0.18, 5.1, 0.95, 2.5, 0);
    if (x > W * 0.14) O.fenetre(A, x - pas * 0.18, 1.7, 0.95, 2.4, 0);
  }
  // Entrée à gauche : mur sombre, renfoncement orangé, portes vitrées, marches.
  A.box(3.2, 2.9, 0.1, W * 0.06, 1.55, 0.05, orange);
  A.box(1.5, 2.3, 0.1, -W * 0.02, 1.25, 0.1, vitre);
  for (let i = 0; i < 4; i++) A.box(W * 0.55, 0.16, 0.4, -W * 0.18, 0.56 - i * 0.16, 0.25 + i * 0.4, beton);
  O.enseigne(S, "MAISON DE L’INTERCOMMUNALITÉ", 6.2, 1.1, -W * 0.22, 2.2, 0.16, "#2a2826", "#e8e4da");
}

/** Résidence : enduit clair et bois, balcons à barreaux, trois pignons à large débord. */
function residence(A, S, W, D, O) {
  const blanc = O.mat(0xe4ddd0), bois = 0x7a4a2e, poutre = O.mat(0x5e3820), toit = O.mat(0x4a4240), H = 11.6, l = W / 3;
  O.corps(A, 0, W, H, D, blanc);
  [[-l, 0], [0, 1.4], [l, -0.6]].forEach(([x, dh], i) => {
    const e = H + dh;
    A.box(l, dh + 0.4, D, x, H + dh / 2 - 0.2, -D / 2, blanc);
    O.pignon(A, x, l - 0.2, e, e + 1.8, D, blanc, toit, 0, 0.8);
    for (let k = 0; k < 4; k++) {
      const y = 1.3 + k * 2.75;
      O.fenetre(A, x - l * 0.22, y + 0.2, 1.1, 1.5, 0, bois);
      O.fenetre(A, x + l * 0.24, y, 1.0, 2.0, 0);
      if (i > 0 && k > 0) O.balcon(A, x, y - 1.25, l - 0.5, 0, bois, 1.1, 0.22);
    }
    if (i > 0) for (const s of [-1, 1]) A.box(0.18, e, 0.18, x + s * (l / 2 - 0.25), e / 2, 1.05, poutre);
  });
}

export default {
  1084: { arete: 1, plan: intercommunalite },
  1098: { arete: 6, plan: residence },
};
