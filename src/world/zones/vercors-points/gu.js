// Points de vue de gu : captures 145053, 145046. Seul gu écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Repère local : u = le long de la D531 (cap 27°, vers le fond de 145053), v = vers la droite (façade Lamy). Mètres depuis la prise de vue.
const AXE = 27;

export default {
  captures: ['145053', '145046'],
  construire(P) {
    const H = '145053';
    P.objet(H, AXE, 0, (A, S, { mat, cable }) => {
      const { THREE } = P;
      const y0 = P.pos(H, AXE, 0)[1];
      // hauteur du sol au point (u, v), relative à l’origine du groupe
      const sol = (u, v) => P.pos(H, AXE + Math.atan2(v, u) * 180 / Math.PI, Math.hypot(u, v))[1] - y0;
      const boite = (l, h, p, v, haut, u, m) => A.box(l, h, p, v, sol(u, v) + haut, -u, m);

      // trottoirs pavés (le jeu montre de l’herbe) : droite devant Lamy, gauche le long du parc
      const paves = [mat(0x9a958e), mat(0x8f8a84)];
      const clairs = [mat(0xbcb7ae), mat(0xb2ada5)];
      const trottoir = (v1, v2, u1, u2, teintes) => {
        for (let i = 0; u1 + i < u2; i++) for (let j = 0; v1 + j * 0.9 < v2 - 0.1; j++) {
          boite(0.88, 0.06, 0.98, v1 + j * 0.9 + 0.45, 0.02, u1 + i + 0.5, teintes[(i + j) % 2]);
        }
      };
      trottoir(1.9, 5.5, -7, 16, paves);
      trottoir(-6.8, -5.0, -4, 28, clairs);

      // potelets noirs côté parc (145053)
      const noir = mat(0x1e1f22);
      for (const u of [2.8, 4.6, 6.8, 9.2, 11.6, 15, 19, 24]) {
        boite(0.09, 0.9, 0.09, -5.1, 0.45, u, noir);
        boite(0.12, 0.06, 0.12, -5.1, 0.9, u, noir);
      }

      // grille carrée dans le trottoir de droite
      boite(0.7, 0.02, 0.7, 2.6, 0.06, 5, mat(0x3c3c3e));

      // panneau d’information dans le parc
      const bois = mat(0x7a5434);
      for (const v of [-19.9, -19.1]) boite(0.09, 1.5, 0.09, v, 0.75, 11.5, bois);
      boite(1.0, 0.75, 0.06, -19.5, 1.15, 11.5, mat(0xe4e0d2));

      // terrasse au-delà de l’immeuble Lamy (145046, à gauche) : tables, chaises, jardinière
      const metal = mat(0x2b2b2e);
      for (const [u, v] of [[8.2, 4.6], [10.2, 4.8]]) {
        boite(0.7, 0.04, 0.7, v, 0.76, u, bois);
        boite(0.07, 0.74, 0.07, v, 0.37, u, metal);
        for (const s of [-1, 1]) {
          boite(0.4, 0.05, 0.4, v, 0.46, u + s * 0.65, metal);
          boite(0.4, 0.45, 0.05, v, 0.7, u + s * 0.85, metal);
          boite(0.32, 0.44, 0.32, v, 0.22, u + s * 0.65, metal);
        }
      }
      boite(1.1, 0.4, 0.4, 4.2, 0.2, 7, bois);
      for (let d = -0.4; d <= 0.4; d += 0.4) A.add(new THREE.IcosahedronGeometry(0.22, 1), mat(0x3f6b34), 4.2 + d, sol(7, 4.2) + 0.55, -7);

      // guirlande tendue en travers de la rue, au fond (145053)
      const blanc = mat(0xf2f2ea);
      for (const [u, h] of [[30, 6.6], [33, 7]]) {
        cable(A, [-6.5, sol(u, -6.5) + h, -u], [5.5, sol(u, 5.5) + h, -u]);
        for (let v = -5.5; v <= 4.5; v += 1) A.add(new THREE.OctahedronGeometry(0.14), blanc, v, sol(u, v) + h - 0.25, -u);
      }
    }, 0);
  },
};
