// Points de vue de fa : captures 151020, 151024, 151029. Seul fa écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Rue de Tintaine : muret de pierre et piquets côté sud-est, trottoir, glissière côté nord-ouest, mât avec panneau piétons, lampadaires, deux chevaux.
// Tracé : route BD TOPO n° 257 de villard-5m.routes.json. Distances estimées à l’œil.
const AXE = [[673, 796], [688, 784], [700, 774], [706, 766]];

export default {
  captures: ['151020', '151024', '151029'],
  construire(P) {
    const H = '151020', v = P.vue(H), [, y0] = P.pos(H, 0, 0);
    const sol = (x, z) => P.pos(H, Math.atan2(x - v.x, v.z - z) * 180 / Math.PI, Math.hypot(x - v.x, z - v.z))[1] - y0;
    // Points tous les `pas` mètres, décalés de `d` (positif = nord-ouest).
    const long = (d, pas) => {
      const pts = [];
      for (let i = 0; i < AXE.length - 1; i++) {
        const [ax, az] = AXE[i], [bx, bz] = AXE[i + 1], L = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L;
        const n = Math.max(1, Math.round(L / pas));
        for (let k = 0; k < n; k++) {
          const s = (k + 0.5) * L / n, x = ax + tx * s + tz * d, z = az + tz * s - tx * d;
          pts.push({ x: x - v.x, z: z - v.z, y: sol(x, z), a: Math.atan2(-tz, tx), l: L / n });
        }
      }
      return pts;
    };
    const rep = (cap, dist) => {
      const x = v.x + Math.sin(cap * Math.PI / 180) * dist, z = v.z - Math.cos(cap * Math.PI / 180) * dist;
      return [x - v.x, sol(x, z), z - v.z];
    };

    P.objet(H, 0, 0, (A, S, { mat }) => {
      const T = P.THREE, boite = (l, h, p) => new T.BoxGeometry(l, h, p);
      const acier = mat(0x9aa0a4), gris = mat(0x8c9094), bois = mat(0x5a4a38), pierres = [mat(0x8b877d), mat(0x77736a), mat(0x9a958a)];

      // Glissière métallique et ses poteaux.
      for (const p of long(3.8, 2)) {
        A.add(boite(p.l + 0.05, 0.28, 0.06), acier, p.x, p.y + 0.6, p.z, p.a);
        A.add(boite(0.08, 0.7, 0.1), gris, p.x, p.y + 0.35, p.z, p.a);
      }
      // Trottoir clair côté sud-est.
      for (const p of long(-3.4, 2)) A.add(boite(p.l + 0.05, 0.24, 0.9), mat(0x9b9a95), p.x, p.y, p.z, p.a);
      // Muret de pierres sèches, deux rangs irréguliers.
      long(-4.3, 0.7).forEach((p, i) => {
        const g = 0.36 + (i % 3) * 0.05;
        A.add(new T.DodecahedronGeometry(g), pierres[i % 3], p.x, p.y + 0.25, p.z, p.a + i);
        A.add(new T.DodecahedronGeometry(g * 0.85), pierres[(i + 1) % 3], p.x, p.y + 0.72 + (i % 2) * 0.08, p.z, p.a + i * 2);
      });
      // Piquets de clôture au-dessus du muret.
      for (const p of long(-5.2, 3)) A.add(boite(0.08, 1.2, 0.08), bois, p.x, p.y + 1.4, p.z, p.a);

      // Mât proche avec panneau « passage piétons » (triangle rouge et blanc), face à la prise de vue.
      const [mx, my, mz] = rep(267, 7), face = -267 * Math.PI / 180;
      A.add(new T.CylinderGeometry(0.09, 0.11, 7, 8), acier, mx, my + 3.5, mz);
      const nx = -Math.sin(267 * Math.PI / 180), nz = Math.cos(267 * Math.PI / 180);
      const tri = (r, c, e) => A.add(new T.CircleGeometry(r, 3, Math.PI / 2), mat(c), mx + nx * e, my + 2.2, mz + nz * e, face);
      tri(0.55, 0xc8102e, 0.13);
      tri(0.37, 0xf2f2f2, 0.14);
      A.add(boite(0.09, 0.26, 0.01), mat(0x161616), mx + nx * 0.15, my + 2.2, mz + nz * 0.15, face);

      // Lampadaires plus loin le long de la glissière, et un fil entre leurs têtes.
      const mats = [[mx, my, mz]];
      for (const d of [24, 44]) {
        const [x, y, z] = rep(240, d);
        A.add(new T.CylinderGeometry(0.08, 0.12, 8, 6), acier, x, y + 4, z);
        A.add(boite(0.5, 0.14, 0.25), gris, x + 0.25, y + 8, z);
        mats.push([x, y, z]);
      }
      for (let i = 0; i < mats.length - 1; i++) {
        const [ax, ay, az] = mats[i], [bx, by, bz] = mats[i + 1], dx = bx - ax, dz = bz - az, dy = by - ay, L = Math.hypot(dx, dz);
        const g = new T.BoxGeometry(Math.hypot(L, dy), 0.025, 0.025); g.rotateZ(Math.atan2(dy, L));
        A.add(g, mat(0x222222), (ax + bx) / 2, (ay + by) / 2 + 6.6, (az + bz) / 2, Math.atan2(-dz, dx));
      }

      // Deux chevaux au pré (un bai, un clair), tête baissée.
      for (const [cap, dist, robe, crin] of [[352, 11, 0x8a5530, 0x3a2416], [19, 9, 0xd9d3c4, 0xb8b0a0]]) {
        const [x, y, z] = rep(cap, dist), r = mat(robe);
        A.add(boite(1.5, 0.65, 0.5), r, x, y + 1.05, z);
        for (const [px, pz] of [[-0.6, -0.17], [-0.6, 0.17], [0.6, -0.17], [0.6, 0.17]]) A.add(boite(0.13, 0.75, 0.13), r, x + px, y + 0.37, z + pz);
        const cou = boite(0.28, 0.8, 0.26); cou.rotateZ(-0.9);
        A.add(cou, r, x + 0.95, y + 0.95, z);
        A.add(boite(0.45, 0.24, 0.22), r, x + 1.35, y + 0.6, z);
        A.add(boite(0.1, 0.6, 0.1), mat(crin), x - 0.8, y + 0.9, z);
      }
    });
  },
};
