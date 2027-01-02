// Points de vue de lo : captures 150404, 150409. Seul lo écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Chemin de la Bessia : portail et piliers, grillage, deux haies, allée gravillonnée.
export default {
  captures: ['150404', '150409'],
  construire(P) {
    const H = '150404';
    // un seul groupe posé à la prise de vue et non tourné : x = est, z = sud, y relatif à ce point (peu d’appels de dessin)
    P.objet(H, 0, 0, (A, S, { mat }) => {
      const y0 = P.pos(H, 0, 0)[1];
      const pt = (cap, r) => { const [x, y, z] = P.pos(H, cap, r), o = P.pos(H, 0, 0); return [x - o[0], y - y0, z - o[2]]; };
      const sol = (x, z) => P.pos(H, Math.atan2(x, -z) * 180 / Math.PI, Math.hypot(x, z))[1] - y0;
      // découpe un segment en tronçons qui suivent le terrain
      const long = (a, b, pas, f) => {
        const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L / pas)), ry = Math.atan2(-dz, dx);
        for (let i = 0; i < n; i++) { const x = a[0] + dx * (i + 0.5) / n, z = a[2] + dz * (i + 0.5) / n; f(x, sol(x, z), z, L / n, ry, i); }
      };
      const feuille = mat(0x6a8a3a), clair = mat(0x8aa64a), pierre = mat(0xb9b3a4), vert = mat(0x1f4d35), gravier = mat(0xb0a898);
      const haie = (a, b, h, e) => long(a, b, 0.9, (x, y, z, l, ry, i) => {
        A.box(l + 0.02, h, e, x, y + h / 2 - 0.05, z, feuille, ry);
        // touffes : relief du feuillage, sans hasard
        for (let k = 0; k < 7; k++) {
          const u = ((k * 0.37 + i * 0.19) % 1 - 0.5) * l, v = (k * 0.61 + i * 0.29) % 1, cote = k % 2 ? 0.5 : -0.5;
          A.add(new P.THREE.IcosahedronGeometry(0.17, 0), k % 3 ? feuille : clair, x + u * Math.cos(ry) + cote * e * Math.sin(ry), y + 0.15 + v * (h - 0.2), z - u * Math.sin(ry) + cote * e * Math.cos(ry), k);
        }
      });
      // haie taillée à droite du portail, et haie haute à gauche
      haie(pt(181, 5.9), pt(244, 5.8), 2.45, 0.9);
      haie(pt(124, 14), pt(140, 16.5), 2.8, 1.1);

      // deux piliers coiffés, portail coulissant à barreaux verts
      const g = pt(139.5, 12.2), d = pt(167, 7.4);
      for (const [x, y, z] of [g, d]) { A.box(0.42, 1.8, 0.42, x, y + 0.9, z, pierre); A.box(0.54, 0.1, 0.54, x, y + 1.85, z, pierre); }
      A.add(new P.THREE.SphereGeometry(0.09, 8, 6), mat(0xa0432c), d[0], d[1] + 1.99, d[2]);
      long(g, d, 0.14, (x, y, z, l, ry) => A.box(0.035, 1.35, 0.035, x, y + 0.82, z, vert, ry));
      long(g, d, 1.2, (x, y, z, l, ry) => { A.box(l, 0.09, 0.07, x, y + 0.18, z, vert, ry); A.box(l, 0.07, 0.07, x, y + 1.46, z, vert, ry); });
      // grillage entre la haie haute et le pilier gauche
      const f = pt(126, 13.2);
      long(f, g, 0.16, (x, y, z, l, ry) => A.box(0.012, 1.2, 0.012, x, y + 0.6, z, vert, ry));
      long(f, g, 1.5, (x, y, z, l, ry) => { A.box(0.05, 1.3, 0.05, x, y + 0.65, z, vert, ry); for (const h of [0.4, 0.8, 1.2]) A.box(l, 0.02, 0.02, x, y + h, z, vert, ry); });

      // allée gravillonnée, de la rue vers la maison
      const bande = [[pt(139.5, 11.9), pt(167, 7.1)], [pt(148, 17), pt(175, 14)], [pt(154, 22), pt(172, 21)]];
      for (let i = 0; i + 1 < bande.length; i++) for (let k = 0; k < 6; k++) {
        const m = (p, q, t) => { const x = p[0] + (q[0] - p[0]) * t, z = p[2] + (q[2] - p[2]) * t; return [x, sol(x, z) + 0.14, z]; };
        const [a, b] = [m(bande[i][0], bande[i + 1][0], k / 6), m(bande[i][1], bande[i + 1][1], k / 6)], [c, e] = [m(bande[i][1], bande[i + 1][1], (k + 1) / 6), m(bande[i][0], bande[i + 1][0], (k + 1) / 6)];
        const haut = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
        if (haut) A.quad(a, b, c, e, gravier); else A.quad(a, e, c, b, gravier);
      }
      // rocaille et arbustes au bord droit de l’allée
      for (let i = 0; i < 9; i++) {
        const [x, y, z] = pt(170 + (i % 3) * 2.5, 9 + i * 0.9);
        A.add(new P.THREE.DodecahedronGeometry(0.28, 0), pierre, x, y + 0.15, z, i);
        if (i % 3 === 0) A.add(new P.THREE.IcosahedronGeometry(0.6, 1), clair, x + 0.3, y + 0.6, z + 0.3, i);
      }
    });
  },
};
