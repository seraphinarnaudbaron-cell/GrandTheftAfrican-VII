// Points de vue de et : captures 151131, 151126. Seul et écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Positions [cap, distance] obtenues par lancer de rayon depuis la caméra sur le sol LiDAR.
export default {
  captures: ['151131', '151126'],
  construire(P) {
    const { THREE, mat, cable } = P;
    // Tout est dessiné dans un seul repère (cap 0, distance 0), pour suivre le relief.
    P.objet('151131', 0, 0, (A, S) => {
      const v = P.vue('151131'), o = S.position;
      // point [x, y, z] local, au sol + h, vu au cap et à la distance donnés
      const p = ([cap, d], h = 0) => { const q = P.pos('151131', cap, d, h); return [q[0] - v.x, q[1] - o.y, q[2] - v.z]; };
      const sol = (x, z, h) => { const dx = x, dz = z; return p([Math.atan2(dx, -dz) * 180 / Math.PI, Math.hypot(dx, dz)], h); };

      // allées de gravier : rubans qui suivent le sol
      const ruban = (pts, large, couleur) => {
        const s = [];
        for (let i = 0; i + 1 < pts.length; i += 1) {
          const a = p(pts[i]), b = p(pts[i + 1]), L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.ceil(L);
          const nx = -(b[2] - a[2]) / L * large / 2, nz = (b[0] - a[0]) / L * large / 2;
          for (let k = 0; k < n; k += 1) {
            const q = [k / n, (k + 1) / n].map((t) => [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]);
            const [g0, d0, g1, d1] = q.flatMap(([x, z]) => [sol(x + nx, z + nz, 0.06), sol(x - nx, z - nz, 0.06)]);
            s.push(...g0, ...d0, ...d1, ...g0, ...d1, ...g1);
          }
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s, 3)); g.computeVertexNormals();
        S.add(new THREE.Mesh(g, mat(couleur)));
      };
      ruban([[181.8, 19.2], [192.6, 20.1], [207.5, 15], [227.4, 17.1], [246.8, 15.4], [265.3, 22], [275.4, 28.3]], 2.8, 0xbdb5a3);
      ruban([[192.8, 23.4], [198.4, 31.3], [209.7, 32.1], [221.3, 33]], 2, 0xb3ab99);
      ruban([[192.6, 20.1], [192.8, 23.4]], 2.4, 0xbdb5a3);

      // arbres taillés en boule et petits arbres en plateau
      const arbre = (ou, tronc, r, plat = 1) => {
        const [x, y, z] = p(ou);
        A.add(new THREE.CylinderGeometry(0.16, 0.22, tronc + 0.4, 7), mat(0x5a4632), x, y + tronc / 2, z);
        A.add(new THREE.IcosahedronGeometry(r, 1).scale(1, plat, 1), mat(0x47692c, { flatShading: true }), x, y + tronc + r * plat * 0.8, z);
      };
      arbre([203.3, 26.9], 1.6, 3);
      arbre([213.5, 36.4], 1.6, 2.3);
      arbre([222.5, 41.7], 1.6, 2);
      arbre([183, 41.1], 1.8, 2.6, 0.55);
      arbre([189.4, 43.1], 1.8, 1.6, 0.6);

      // borne verte, plaque rouillée, dalle ronde, pierres de bord de talus
      let q = p([206.3, 14.7]); A.box(0.4, 0.75, 0.25, q[0], q[1] + 0.37, q[2], mat(0x3f7a5a));
      q = p([269.2, 13.7]); A.box(0.9, 0.04, 0.6, q[0], q[1] + 0.07, q[2], mat(0x8a4a30));
      q = p([212.4, 25.9]); A.add(new THREE.CylinderGeometry(0.8, 0.8, 0.12, 14), mat(0x9b978c), q[0], q[1] + 0.08, q[2]);
      [[181.8, 14.2, 0.35], [196.1, 11.1, 0.4], [202.2, 11.7, 0.25], [207.2, 11.7, 0.2]].forEach(([c, d, r]) => {
        const [x, y, z] = p([c, d]); A.add(new THREE.DodecahedronGeometry(r).scale(1, 0.5, 1), mat(0x8f8d86), x, y + r * 0.2, z);
      });

      // bâche bleue contre la haie
      q = p([268.1, 34.3]); A.add(new THREE.ConeGeometry(0.7, 1.3, 7), mat(0x2f63b0, { flatShading: true }), q[0], q[1] + 0.6, q[2]);

      // haies taillées : blocs le long d’une ligne
      const haie = (a, b, h, large, couleur) => {
        const u = p(a), w = p(b), L = Math.hypot(w[0] - u[0], w[2] - u[2]), n = Math.ceil(L / 1.2);
        for (let k = 0; k <= n; k += 1) {
          const x = u[0] + (w[0] - u[0]) * k / n, z = u[2] + (w[2] - u[2]) * k / n, y = sol(x, z, 0)[1];
          A.box(large, h + (k % 3) * 0.08, 1.4, x, y + h / 2, z, mat(couleur), Math.atan2(w[0] - u[0], w[2] - u[2]));
        }
      };
      haie([269.5, 39.3], [277.9, 34.6], 1.4, 1, 0x3f5f2a);
      haie([264.8, 40], [280.5, 42.7], 1.3, 0.9, 0x3f5f2a);

      // poteaux en bois, lampadaire et fils
      const poteau = (ou, h) => { const [x, y, z] = p(ou); A.add(new THREE.CylinderGeometry(0.11, 0.16, h, 8), mat(0x6e553c), x, y + h / 2, z); return [x, y + h - 0.15, z]; };
      const p1 = poteau([273.3, 31.2], 10.5), p2 = poteau([280.9, 44.6], 8);
      const bras = [p1[0] + 1.8, p1[1] - 1.2, p1[2] + 0.4];
      cable(A, [p1[0], p1[1] - 1.8, p1[2]], bras, 0.05, 0x777c80);
      A.box(0.6, 0.16, 0.3, bras[0], bras[1], bras[2], mat(0xb8bcc0));
      cable(A, p1, p2);
      cable(A, p1, p([250, 14], 9));
      cable(A, p1, p([215, 22], 9));
      // faisceau au-dessus de la haie, de l’autre côté de la route
      for (let k = 0; k < 4; k += 1) cable(A, p([326, 11], 6 + k * 0.45), p([299, 41], 6 + k * 0.45), 0.02);

      // côté droit de la route : haie libre haute et un prunus pourpre
      const touffe = ([x, y, z], r, couleur) => A.add(new THREE.IcosahedronGeometry(r, 1), mat(couleur, { flatShading: true }), x, y, z);
      const ligne = [[326.8, 9.4], [311.3, 14.4], [302.8, 25.4], [298.4, 41.9]].map((c) => p(c));
      for (let i = 0; i + 1 < ligne.length; i += 1) {
        const a = ligne[i], b = ligne[i + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.3);
        for (let k = 0; k < n; k += 1) {
          const x = a[0] + (b[0] - a[0]) * k / n, z = a[2] + (b[2] - a[2]) * k / n, y = sol(x, z, 0)[1];
          const vert = [0x4a6b2f, 0x567a36, 0x3e5c29][(i + k) % 3];
          touffe([x, y + 1, z], 1.3, vert);
          touffe([x + 0.3, y + 2.6 + (k % 3) * 0.4, z - 0.2], 1.1, vert);
        }
      }
      q = p([300.5, 31]); touffe([q[0], q[1] + 3.8, q[2]], 1.8, 0x5a2b36);

      // grilles au bord de la chaussée
      for (const c of [[264.1, 13.4], [308.5, 12.3]]) { const [x, y, z] = p(c); A.box(0.7, 0.03, 0.45, x, y + 0.08, z, mat(0x6b4030)); }
    });
  },
};
