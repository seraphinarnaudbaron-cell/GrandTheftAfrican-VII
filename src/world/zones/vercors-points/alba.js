// Points de vue de alba : captures 145317. Seul alba écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Ajouts : terrasse (garde-corps, tables, chaises, parasol replié), ardoises, potelet à panneau, poubelle, barrière,
// guirlande au flocon. Positions estimées à l’œil sur la photo (NON mesurées). Aucun texte.
const H = '145317';

export default {
  captures: [H],
  construire(P) {
    // Un seul groupe (peu de dessins) : chaque élément est donné au cap et à la distance, converti en repère local.
    const CAP0 = 79.4, D0 = 14;
    P.objet(H, CAP0, D0, (A, S, { mat, cable, THREE }) => {
      const o = P.pos(H, CAP0, D0), t = -CAP0 * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
      const local = (cap, d, h = 0) => {
        const w = P.pos(H, cap, d, h), x = w[0] - o[0], z = w[2] - o[2];
        return [x * c - z * s, w[1] - o[1], x * s + z * c];
      };
      const fer = mat(0x222326), bois = mat(0x6b4a2e), ardoise = mat(0x24282a), toile = mat(0x6d7580), gris = mat(0x9a9a96);
      const cyl = (r1, r2, h, x, y, z, m, n = 8) => A.add(new THREE.CylinderGeometry(r1, r2, h, n), m, x, y, z);

      // Garde-corps entre deux points : lisses et barreaux, posés sur le sol.
      const garde = (a, b, h = 1) => {
        const dx = b[0] - a[0], dz = b[2] - a[2], n = Math.max(1, Math.round(Math.hypot(dx, dz) / 0.3));
        for (let i = 0; i <= n; i++) {
          const k = i / n;
          A.box(0.035, h, 0.035, a[0] + dx * k, a[1] + (b[1] - a[1]) * k + h / 2, a[2] + dz * k, fer);
        }
        for (const y of [h, h * 0.2]) cable(A, [a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], 0.03, 0x222326);
      };
      garde(local(58.8, 19), local(80, 14));
      garde(local(84, 13.4), local(102.4, 11.9));
      garde(local(58.8, 19), local(60, 21));

      // Tables rondes et chaises derrière le garde-corps.
      const chaise = (x, y, z, dos) => {
        A.box(0.42, 0.05, 0.42, x, y + 0.45, z, fer);
        A.box(0.42, 0.45, 0.05, x, y + 0.7, z + dos * 0.2, fer);
        for (const i of [-0.17, 0.17]) for (const j of [-0.17, 0.17]) A.box(0.035, 0.45, 0.035, x + i, y + 0.22, z + j, fer);
      };
      for (const [cap, d] of [[64, 19.4], [70, 17.6], [76, 16.2], [88, 14.6], [96, 13.6]]) {
        const [x, y, z] = local(cap, d);
        cyl(0.36, 0.36, 0.04, x, y + 0.75, z, gris, 12);
        cyl(0.035, 0.035, 0.73, x, y + 0.37, z, fer);
        cyl(0.22, 0.24, 0.04, x, y + 0.02, z, fer);
        chaise(x, y, z + 0.6, 1); chaise(x, y, z - 0.6, -1);
      }

      // Parasol replié.
      const [px, py, pz] = local(93, 14);
      cyl(0.04, 0.04, 3.2, px, py + 1.6, pz, fer);
      cyl(0.04, 0.3, 1.5, px, py + 2.45, pz, toile);
      cyl(0.3, 0.2, 0.25, px, py + 1.58, pz, toile);

      // Ardoises à pieds de bois devant la boutique, à droite.
      for (const [cap, d, l, h] of [[108, 12.6, 0.7, 1.3], [113, 13, 0.9, 1.45], [119, 13.4, 0.65, 1.2], [124, 14, 0.8, 1.35]]) {
        const [x, y, z] = local(cap, d);
        for (const i of [-l / 2, l / 2]) A.box(0.07, h, 0.07, x + i, y + h / 2, z, bois);
        A.box(l, h * 0.65, 0.04, x, y + h * 0.65, z, ardoise);
        A.box(l + 0.08, 0.08, 0.09, x, y + h, z, bois);
      }
      // Porte-menu clair à l’entrée de la terrasse.
      const [mx, my, mz] = local(75, 14.6);
      A.box(0.05, 0.7, 0.05, mx, my + 0.35, mz, fer);
      A.box(0.5, 0.75, 0.05, mx, my + 1.05, mz, mat(0xe8e4da));

      // Poubelle et panneau rond au coin du trottoir.
      const [bx, by, bz] = local(54, 18);
      cyl(0.25, 0.22, 0.85, bx, by + 0.43, bz, ardoise, 10);
      cyl(0.27, 0.27, 0.07, bx, by + 0.89, bz, fer, 10);
      const [qx, qy, qz] = local(50, 18.5);
      cyl(0.04, 0.04, 2.2, qx, qy + 1.1, qz, gris);
      A.add(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 16), mat(0xb3261e), qx, qy + 2.2, qz, 0, Math.PI / 2);
      A.add(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 16), mat(0x2455a4), qx, qy + 2.2, qz, 0, Math.PI / 2);

      // Barrière le long de la rue, côté Maison du Patrimoine.
      garde(local(31, 24), local(47, 21), 0.95);

      // Guirlande tendue en travers de la rue, avec son flocon.
      const g0 = local(29, 20, 9.8), g1 = local(43, 18, 8.6), g2 = local(74, 21, 7.4);
      cable(A, g0, g1, 0.015, 0x3a3d42); cable(A, g1, g2, 0.015, 0x3a3d42);
      const blanc = mat(0xd8dde6);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 6, r = 1;
        cable(A, [g1[0] - Math.cos(a) * r, g1[1] - Math.sin(a) * r, g1[2]], [g1[0] + Math.cos(a) * r, g1[1] + Math.sin(a) * r, g1[2]], 0.025, 0xd8dde6);
      }
      for (const k of [-3, -2, -1, 1, 2, 3]) A.box(0.22, 0.22, 0.05, g1[0] + k * 1.1, g1[1] - 0.15 * Math.abs(k % 2), g1[2], blanc);
    });
  },
};
