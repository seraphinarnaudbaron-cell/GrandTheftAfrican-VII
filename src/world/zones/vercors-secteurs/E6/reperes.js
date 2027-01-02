// Bâtiments repères de la zone de Wa (voir claude/vercors-zones/E6.md). Seul Wa écrit ce fichier. Aucun import : les outils arrivent en paramètre.
// Clé = numéro de l'emprise dans villard-5m.bati.json : { arete, largeur?, profMax?, plan(A, S, W, D, O) { … } }
// Proportions et teintes estimées à l'oeil sur les photos. 1902 et 1892 sont entièrement masquées par la végétation : non modélisées.
export default {
  // ——— Maison de pierre enduite, grand pignon à redans, volets bleu pâle, appentis à fenêtre de toit, parasol rouge (photos 150634, 150641)
  1906: {
    arete: 0,
    plan(A, S, W, D, { THREE, mat, fenetre, corps, pignon, volet, pot, cable }) {
      const mur = mat(0xcbbfa5), ardoise = mat(0x54575c), pierre = mat(0xa79f8e), rouge = mat(0xcf3328), fer = mat(0x2b2b2e), bleu = 0x9dbdb8;
      const k = W / 10.3, egout = 3.6, faite = 9.2;
      corps(A, 0, W, egout, D, mur);
      pignon(A, 0, W, egout, faite, D, mur, ardoise, 8);
      A.box(0.18, 0.14, 0.04, -0.5 * k, 6.5, 0.02, fer);                                   // petit jour sous le faîte
      volet(A, -2.55 * k, 3.05, 0.85, 1.0, 0.06, bleu);                                    // volet fermé à gauche
      fenetre(A, -3.6 * k, 1.05, 0.65, 0.7, 0); volet(A, -4.35 * k, 1.05, 0.55, 0.78, 0.07, bleu);
      fenetre(A, 1.65 * k, 3.45, 0.9, 1.05, 0); volet(A, 2.65 * k, 3.45, 0.9, 1.1, 0.07, bleu);   // fenêtre ouverte, volet rabattu
      // appentis devant le milieu de la façade, avec fenêtre de toit
      A.box(3.3 * k, 1.75, 1.0, -0.95 * k, 0.875, 0.5, mur);
      A.quad([-3.0 * k, 1.75, 1.35], [0.85 * k, 1.75, 1.35], [1.1 * k, 2.95, 0.02], [-2.4 * k, 2.95, 0.02], ardoise);
      A.quad([-0.75, 2.22, 0.89], [0.0, 2.22, 0.89], [0.05, 2.62, 0.45], [-0.7, 2.62, 0.45], mat(0xaebfcb));
      A.box(0.45, 0.28, 0.05, -1.9 * k, 0.95, 1.02, mat(0x8a4a30));
      // porte-fenêtre et volets sous le parasol
      for (const x of [2.0, 3.35]) { fenetre(A, x * k, 1.15, 0.75, 1.5, 0); volet(A, (x + 0.62) * k, 1.15, 0.42, 1.55, 0.07, bleu); }
      A.box(0.07, 2.3, 0.07, 2.55 * k, 1.15, 1.9, fer);
      A.add(new THREE.ConeGeometry(1.5, 0.45, 8), rouge, 2.55 * k, 2.35, 1.9);
      A.box(1.0, 0.07, 0.7, 2.4 * k, 0.75, 1.75, mat(0xe8e6e0));
      for (const x of [1.6, 3.3]) { A.box(0.45, 0.45, 0.45, x * k, 0.25, 1.9, mat(0xe8e6e0)); A.box(0.45, 0.5, 0.06, x * k, 0.7, 2.12, mat(0xe8e6e0)); }
      A.box(W + 1.2, 0.55, 0.35, 0, 0.27, 2.7, pierre);                                      // muret de la terrasse
      pot(A, -4.6 * k, 0.45, 0.4); cable(A, [W / 2 - 0.1, egout, 0.1], [W / 2 - 0.1, 0.1, 0.1], 0.045, 0x8d949a);
    },
  },
  // ——— Chalet des Gauchets : bandeau de bois brun sous un toit débordant, enduit crème, volets bruns, annexe au toit de métal (photos 150735, 150741)
  1909: {
    arete: 0,
    plan(A, S, W, D, { mat, fenetre, balcon, corps, volet, lanterne, pot, cable }) {
      const creme = mat(0xe7dfcd), bois = mat(0x6b4330), sombre = mat(0x4a2f22), toit = mat(0x4c4744), metal = mat(0x8e979f), pierre = mat(0xb5ac9c);
      const brun = 0x7a3f2a, k = W / 14.4, bas = 7.0;
      const wm = 10.2 * k, xm = -1.4 * k;                       // corps principal, un peu à gauche
      corps(A, xm, wm, bas, D, creme);
      A.box(wm, 1.5, 0.1, xm, 6.25, 0.04, bois);
      for (let x = xm - wm / 2 + 0.4; x < xm + wm / 2; x += 2.3) { A.box(0.13, 1.5, 0.14, x, 6.25, 0.08, sombre); A.box(0.14, 0.14, 1.0, x, 7.0, 0.5, sombre); }
      const g = xm - wm / 2 - 0.6, d = xm + wm / 2 + 1.6, f = xm + 1.2;
      A.tri([[xm - wm / 2, bas, 0], [xm + wm / 2, bas, 0], [f, 8.55, 0]], bois);
      A.quad([g, 7.0, 1.0], [f, 8.75, 1.0], [f, 8.75, -D - 0.4], [g, 7.0, -D - 0.4], toit);
      A.quad([f, 8.75, 1.0], [d, 6.5, 1.0], [d, 6.5, -D - 0.4], [f, 8.75, -D - 0.4], toit);
      A.box(0.55, 7.0, 0.5, xm + 2.9 * k, 3.5, 0.25, pierre);  // conduit de cheminée en façade
      for (const x of [-3.2, -0.4]) {
        fenetre(A, xm + x * k, 4.45, 0.85, 1.15, 0);
        for (const c of [-1, 1]) volet(A, xm + x * k + c * 0.72, 4.45, 0.46, 1.2, 0.07, brun);
      }
      balcon(A, xm + 4.2 * k, 3.55, 1.8 * k, 0, 0x333336, 0.7);
      fenetre(A, xm + 4.2 * k, 4.55, 0.8, 1.5, 0, brun);
      // annexe basse devant, toit de métal à joints
      const wa = 11.6 * k, xa = -0.9 * k, p = 2.4;
      A.box(wa, 2.75, p, xa, 1.375, p / 2, creme);
      A.quad([xa - wa / 2 - 0.35, 2.7, p + 0.45], [xa + wa / 2 + 0.35, 2.7, p + 0.45], [xa + wa / 2 + 0.35, 3.65, 0.05], [xa - wa / 2 - 0.35, 3.65, 0.05], metal);
      for (let x = xa - wa / 2; x <= xa + wa / 2; x += 0.55) A.quad([x, 2.73, p + 0.47], [x + 0.05, 2.73, p + 0.47], [x + 0.05, 3.68, 0.07], [x, 3.68, 0.07], mat(0x6f7880));
      for (const x of [-4.2, -1.4, 1.9]) {
        fenetre(A, xa + x * k, 1.45, 0.9, 1.05, p);
        for (const c of [-1, 1]) volet(A, xa + x * k + c * 0.75, 1.45, 0.46, 1.1, p + 0.07, brun);
      }
      volet(A, xa + 4.4 * k, 1.1, 1.0, 2.1, p + 0.07, brun);    // porte en bois
      lanterne(A, xa + 3.4 * k, 2.0, p);
      balcon(A, 5.6 * k, 0.15, 3.0 * k, p - 0.2, 0x3f2c22, 0.6, 0.22);   // garde-corps de bois à droite
      for (const x of [-5.2, 0.3]) pot(A, x * k, p + 0.35, 0.4);
      cable(A, [xa - wa / 2 + 0.08, 2.7, p + 0.08], [xa - wa / 2 + 0.08, 0.1, p + 0.08], 0.045, 0x8d949a);
    },
  },
};
