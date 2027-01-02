// Points de vue de ya : captures 150911, 150906. Seul ya écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Ajouts : herbes hautes du pré, deux poteaux bois avec fils et un lampadaire.
// Routes proches, relevées dans game.terrain.getRoadGraph() (x, z) : rien n’est posé à moins de 4,5 m d’un axe.
const ROUTES = [
  [[467.4, 829.6], [485.9, 827.8], [538.5, 839.5], [567.8, 841.5], [592.1, 835.5], [632.4, 815.6], [672.7, 795.6], [649.9, 813.3], [615, 834.1], [580, 854.8], [545.1, 875.6], [519.4, 891.6], [479.2, 910.5]],
  [[519.4, 891.6], [573.5, 879.9], [612.8, 888], [652.1, 896]],
  [[467, 848.1], [485.7, 842.4], [501.6, 842.2], [532.4, 862.9], [545.1, 875.6]],
];
function ecart(x, z) {
  let m = Infinity;
  for (const r of ROUTES) for (let i = 1; i < r.length; i++) {
    const [ax, az] = r[i - 1], [bx, bz] = r[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    m = Math.min(m, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return m;
}

export default {
  captures: ['150911', '150906'],
  construire(P) {
    const H = '150911', o = P.pos(H, 0, 0);
    // Coordonnées locales d’un point (cap, distance) par rapport à la prise de vue (groupe non tourné).
    const local = (cap, d, haut = 0) => { const p = P.pos(H, cap, d, haut); return [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; };
    const libre = (cap, d, marge = 4.5) => { const p = P.pos(H, cap, d); return ecart(p[0], p[2]) >= marge; };

    P.objet(H, 0, 0, (A, S, { mat }) => {
      const herbes = [mat(0xa9a862), mat(0xbdae72), mat(0x929c52)];
      let n = 1;
      const alea = () => (n = (n * 48271) % 2147483647) / 2147483647;   // suite fixe : même pré à chaque partie
      for (let i = 0; i < 2600; i++) {
        const cap = -40 + alea() * 165, d = 4 + Math.sqrt(alea()) * 38, h = 0.22 + alea() * 0.3;
        if (!libre(cap, d)) continue;
        const [x, y, z] = local(cap, d);
        for (let k = 0; k < 3; k++)   // touffe de trois brins inclinés
          A.add(new P.THREE.ConeGeometry(0.035, h, 3, 1, true), herbes[i % 3], x + (k - 1) * 0.09, y + h / 2 - 0.03, z + (k % 2) * 0.08, alea() * 6, (alea() - 0.5) * 0.7, (k - 1) * 0.35);
      }
    });

    P.objet(H, 0, 0, (A, S, { mat, cable }) => {
      const bois = mat(0x4a3d30), fer = mat(0x70757a);
      // Poteaux bois (cap, distance estimés sur les deux photos) et fils qui les relient.
      const tetes = [[62, 54], [57, 82]].map(([cap, d]) => {
        const [x, y, z] = local(cap, d);
        A.add(new P.THREE.CylinderGeometry(0.11, 0.16, 9, 7), bois, x, y + 4.5, z);
        A.box(1.3, 0.1, 0.1, x, y + 8.6, z, bois, -cap * Math.PI / 180);
        return [x, y + 8.7, z];
      });
      // Lampadaire au bord du talus, à droite sur la photo 150906.
      const [lx, ly, lz] = local(91, 19);
      A.add(new P.THREE.CylinderGeometry(0.07, 0.1, 8, 7), fer, lx, ly + 4, lz);
      A.box(1.1, 0.09, 0.09, lx - 0.5, ly + 8, lz, fer);
      A.box(0.45, 0.14, 0.24, lx - 1.15, ly + 7.95, lz, mat(0x3c4044));
      const lien = (a, b, dy) => cable(A, [a[0], a[1] - dy, a[2]], [b[0], b[1] - dy, b[2]], 0.015, 0x222222);
      for (const dy of [0, 0.45]) { lien(tetes[1], tetes[0], dy); lien(tetes[0], [lx, ly + 7.9, lz], dy); }
    });
  },
};
