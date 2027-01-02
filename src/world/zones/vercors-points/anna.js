// Points de vue de anna : captures 145303, 145256. Seul anna écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Terrasses de café, supports rouges de la banne et porte-panneaux directionnel. Positions estimées à l’œil sur les photos (NON mesurées).

/** Chaise en rotin, assise au centre, dossier du côté opposé à `vers` (angle autour de y). */
function chaise(A, mat, x, z, vers) {
  const rotin = mat(0xc9a064), tresse = mat(0x8a6a3c), c = Math.cos(vers), s = Math.sin(vers);
  const p = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  const b = (w, h, d, dx, y, dz, m) => { const [px, pz] = p(dx, dz); A.box(w, h, d, px, y, pz, m, vers); };
  b(0.44, 0.06, 0.42, 0, 0.46, 0, rotin);
  b(0.44, 0.34, 0.05, 0, 0.72, -0.2, rotin); b(0.34, 0.08, 0.06, 0, 0.93, -0.2, tresse); b(0.3, 0.2, 0.06, 0, 0.72, -0.2, tresse);
  for (const dx of [-0.19, 0.19]) { b(0.035, 0.46, 0.035, dx, 0.23, 0.17, tresse); b(0.035, 0.9, 0.035, dx, 0.45, -0.19, tresse); }
}

/** Guéridon rond avec ses chaises ; `n` = 2 ou 3, `angle` fait varier la disposition. */
function gueridon(P, h, cap, dist, n, angle) {
  P.objet(h, cap, dist, (A, S, { mat, THREE }) => {
    const fer = mat(0x2b2b2d);
    A.add(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 16), mat(0xd8d4cb), 0, 0.74, 0);
    A.add(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 8), fer, 0, 0.37, 0);
    A.add(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 12), fer, 0, 0.02, 0);
    for (let i = 0; i < n; i += 1) {
      const a = angle + i * 2 * Math.PI / n;
      chaise(A, mat, -Math.sin(a) * 0.62, -Math.cos(a) * 0.62, a);   // tournée vers la table
    }
  });
}

export default {
  captures: ["145303", "145256"],
  construire(P) {
    // ——— 145303 : terrasse à gauche, devant la crêperie
    for (const [cap, d, n, a] of [[204, 6.2, 3, 0.4], [213, 8.0, 2, 1.7], [202, 8.6, 3, 2.6], [220, 9.6, 2, 0.2], [209, 10.6, 3, 1.1]]) gueridon(P, "145303", cap, d, n, a);
    for (const [cap, d] of [[218, 7.0], [224, 10.8]]) P.objet("145303", cap, d, (A, S, { pot }) => pot(A, 0, 0, 0.55));
    // porte-menu / fléchage sur poteau, à l’entrée de la rue
    P.objet("145303", 235, 9.5, (A, S, { mat, enseigne }) => {
      A.box(0.06, 2.0, 0.06, 0, 1.0, 0, mat(0x2b2b2d));
      ["PARKING", "OFFICE DE TOURISME", "MAIRIE", "ÉGLISE"].forEach((t, i) => enseigne(S, t, 0.66, 0.17, 0, 1.85 - i * 0.2, 0.05, "#2f343c", "#ffffff"));
    });
    // ——— 145256 : terrasse du Café des Sports
    for (const [cap, d, n, a] of [[314, 8.6, 2, 1.4], [321, 7.4, 3, 0.3], [328, 9.6, 3, 2.1], [337, 8.0, 2, 0.1], [344, 9.8, 3, 1.3], [350, 7.6, 2, 2.4]]) gueridon(P, "145256", cap, d, n, a);
    // supports rouges de la banne : deux poteaux et leurs bras, au bord de la terrasse
    for (const [cap, d] of [[327, 7.0], [346, 7.2]]) P.objet("145256", cap, d, (A, S, { cable }) => {
      cable(A, [0, 0, 0], [0, 2.45, 0], 0.06, 0x8c2b22);
      cable(A, [-0.9, 2.2, 0], [1.3, 2.75, 0], 0.05, 0x8c2b22);
      cable(A, [0, 1.55, 0], [-0.65, 2.26, 0], 0.035, 0x8c2b22);
      cable(A, [0, 1.55, 0], [0.75, 2.6, 0], 0.035, 0x8c2b22);
      cable(A, [1.3, 2.75, 0], [1.3, 2.75, -1.8], 0.035, 0x8c2b22);
    });
  },
};
