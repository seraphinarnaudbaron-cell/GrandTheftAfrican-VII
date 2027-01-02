// Points de vue de sa : captures 150016, 150009. Seul sa écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Positions estimées à l’œil sur les photos (± 1 à 2 m).
const RAD = Math.PI / 180, H = '150016';

export default {
  captures: ["150016", "150009"],
  construire(P) {
    const v = P.vue(H), T = P.THREE;
    const xz = (cap, d) => [v.x + Math.sin(cap * RAD) * d, v.z - Math.cos(cap * RAD) * d];
    // objet placé en coordonnées du monde, x local tourné de « lacet »
    const poser = (x, z, lacet, dessin) => {
      const dx = x - v.x, dz = z - v.z, cap = Math.atan2(dx, -dz) / RAD;
      return P.objet(H, cap, Math.hypot(dx, dz), dessin, lacet + cap * RAD);
    };
    let graine = 7;
    const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647;

    // mur de parpaings du jardin, d’un seul tenant, du chemin (gauche) à l’avenue de Prenatier (droite)
    const trace = [[141.8, 11.2], [153, 4.6], [190.4, 4.9], [207, 7.6], [220, 10.4], [229, 13.8]].map(([c, d]) => xz(c, d));
    for (let i = 0; i + 1 < trace.length; i++) {
      const [ax, az] = trace[i], [bx, bz] = trace[i + 1];
      const long = Math.hypot(bx - ax, bz - az), n = Math.ceil(long / 1.3), l = long / n, lacet = Math.atan2(az - bz, bx - ax);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        poser(ax + (bx - ax) * t, az + (bz - az) * t, lacet, (A, S, { mat }) => {
          const joint = mat(0x8f8d86), tons = [mat(0xc6c2b8), mat(0xb3b0a8)];
          A.box(l + 0.03, 1.3, 0.16, 0, 0.35, 0, joint);       // descend sous le sol : pas de jour dans la pente
          for (let r = 0; r < 4; r++) {
            const dec = r % 2 ? 0.25 : 0;
            for (let x = -l / 2 + dec; x < l / 2 - 0.05; x += 0.5) {
              const w = Math.min(0.48, l / 2 - x);
              A.box(w, 0.22, 0.2, x + w / 2, 0.13 + r * 0.24, 0, tons[(r + Math.round(x * 2) + 8) % 2]);
            }
          }
          // clôture : piquets de bois et lisses côté chemin, piquets métalliques sombres ailleurs
          const bois = mat(0x6b5a45), fer = mat(0x3a3c38);
          if (i === 0) {
            for (const x of [-l / 2 + 0.05, 0]) A.box(0.09, 0.7, 0.09, x, 1.3, 0, bois);
            for (const y of [1.25, 1.55]) A.box(l, 0.07, 0.04, 0, y, 0.05, bois);
          } else A.box(0.035, 0.85, 0.035, 0, 1.35, -0.12, fer);
        });
      }
    }

    // jardin derrière le mur : herbes hautes et arbustes (un pourpre), un résineux sombre
    const feuilles = [0x5d8a34, 0x76a142, 0x48702c];
    const touffe = (cap, d, r, h, couleur) => {
      const [x, z] = xz(cap, d);
      poser(x, z, hasard() * 6, (A, S, { mat }) => {
        const m = mat(couleur);
        A.box(0.08, h, 0.08, 0, h / 2, 0, mat(0x5a4632));
        for (let k = 0; k < 7; k++) {
          const e = r * (0.4 + hasard() * 0.3);
          A.add(new T.IcosahedronGeometry(e, 0), m, (hasard() - 0.5) * r * 1.6, h * (0.55 + hasard() * 0.5), (hasard() - 0.5) * r * 1.6, hasard() * 6);
        }
      });
    };
    [[152, 7.5], [160, 6.5], [168, 9], [176, 6.8], [186, 8], [196, 9.5], [208, 10], [218, 12], [164, 12], [182, 12], [200, 13], [146, 11]]
      .forEach(([c, d], k) => touffe(c, d, 0.9 + hasard() * 0.4, 1.3 + hasard(), feuilles[k % 3]));
    touffe(163, 7.8, 1.0, 1.5, 0x7a2f33);
    for (let cap = 150; cap <= 224; cap += 3.5) {
      const [x, z] = xz(cap, 5.8 + Math.max(0, cap - 188) * 0.16 + hasard() * 0.6);
      poser(x, z, hasard() * 6, (A, S, { mat }) => {
        for (let k = 0; k < 14; k++) A.add(new T.ConeGeometry(0.05, 0.6 + hasard() * 0.7, 3), mat(0x6f9a3d), (hasard() - 0.5) * 0.8, 0.5, (hasard() - 0.5) * 0.8, 0, (hasard() - 0.5) * 0.4);
      });
    }
    const [sx, sz] = xz(207, 13.5);
    poser(sx, sz, 0, (A, S, { mat }) => {
      A.box(0.22, 1.2, 0.22, 0, 0.6, 0, mat(0x4a3a2c));
      for (let k = 0; k < 4; k++) A.add(new T.ConeGeometry(1.5 - k * 0.3, 1.6, 7), mat(0x24402c), 0, 1.6 + k * 0.85, 0);
    });

    // entrée de la maison d’en face : haie, boîtes aux lettres, portillon blanc
    P.objet(H, 126.5, 26, (A, S, { mat }) => A.box(3.6, 1.3, 0.8, 0, 0.65, 0, mat(0x6b5a34)));
    P.objet(H, 131.4, 25.5, (A, S, { mat }) => {
      for (const x of [-0.25, 0.25]) { A.box(0.08, 0.9, 0.08, x, 0.45, 0, mat(0x55585c)); A.box(0.4, 0.5, 0.28, x, 1.1, 0, mat(0xd9d9d4)); }
    });
    P.objet(H, 138, 25, (A, S, { mat }) => {
      const blanc = mat(0xe6e6e2);
      for (const y of [0.25, 1.0]) A.box(2.8, 0.07, 0.05, 0, y, 0, blanc);
      for (let x = -1.4; x <= 1.41; x += 0.2) A.box(0.05, 1.1, 0.05, x, 0.57, 0, blanc);
    });

    // statue de vache blanche couchée, sur la butte du rond-point (150009)
    P.objet('150009', 270.5, 18, (A, S, { mat }) => {
      const blanc = mat(0xe9e5da), creme = mat(0xd8cdb6), noir = mat(0x2b2926);
      const boule = (r, x, y, z, sx, sy, sz, m) => A.add(new T.IcosahedronGeometry(r, 1).scale(sx, sy, sz), m, x, y + 0.3, z);
      boule(1.8, 0, -0.55, 0, 1.3, 0.55, 1, mat(0x6f8a3c));   // butte
      boule(0.6, 0.1, 0.75, 0, 1.8, 0.95, 1, blanc);          // corps
      A.box(0.34, 0.6, 0.34, -0.85, 1.4, 0, blanc);           // encolure
      A.box(0.55, 0.34, 0.36, -1.08, 1.75, 0, blanc);         // tête
      A.box(0.16, 0.2, 0.3, -1.4, 1.68, 0, creme);
      for (const s of [-1, 1]) {
        A.add(new T.ConeGeometry(0.04, 0.22, 5), creme, -0.92, 2.02, s * 0.15, 0, s * 0.6);
        A.box(0.1, 0.08, 0.2, -0.88, 1.86, s * 0.26, blanc);
        A.box(0.05, 0.05, 0.02, -1.2, 1.82, s * 0.19, noir);
        A.box(0.7, 0.18, 0.2, -0.45, 0.62, s * 0.55, creme);  // pattes repliées
      }
    });

    // câble aérien au-dessus de la haie, vers le mât de l’avenue (150009)
    const a = P.pos('150009', 190, 12, 7.5), b = P.pos('150009', 231, 26, 7.5);
    P.objet('150009', 190, 12, (A, g, { cable }) => {
      const loc = (p) => { const q = new T.Vector3(...p).sub(g.position).applyAxisAngle(new T.Vector3(0, 1, 0), -g.rotation.y); return [q.x, q.y, q.z]; };
      cable(A, loc(a), loc(b), 0.02, 0x222222);
    });
  },
};
