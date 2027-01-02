// Points de vue de tu : captures 150629, 150623. Seul tu écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
export default {
  captures: ['150629', '150623'],
  construire(P) {
    const H = '150629';
    // objet posé au cap 0, à 0 m : ses axes sont ceux du monde (x = est, z = sud)
    P.objet(H, 0, 0, (A, S, { mat, THREE }) => {
      const sol0 = P.pos(H, 0, 0)[1];
      const pt = (cap, d, h = 0) => { const p = P.pos(H, cap, d), o = P.pos(H, 0, 0); return [p[0] - o[0], p[1] - sol0 + h, p[2] - o[2]]; };
      let n = 0; const alea = () => { const v = Math.sin(++n * 127.1) * 43758.5453; return v - Math.floor(v); };
      const barre = (a, b, r, m) => {
        const u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = u.length();
        const g = new THREE.CylinderGeometry(r, r, L, 5);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), u.normalize()));
        A.add(g, m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      };
      const feuilles = [0x76aa48, 0x8abd56, 0x66983e].map((c) => mat(c));
      const touffe = (x, y, z, r) => A.add(new THREE.IcosahedronGeometry(r, 0), feuilles[Math.floor(alea() * 3)], x, y, z, alea() * 3, alea() * 3);
      const haie = (points, haut) => {
        for (let i = 0; i + 1 < points.length; i++) {
          const a = pt(...points[i]), b = pt(...points[i + 1]), pas = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.8);
          for (let k = 0; k < pas; k++) {
            const t = k / pas, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
            for (let h = 0.45; h < haut; h += 0.65) touffe(x + alea() * 0.6 - 0.3, y + h + alea() * 0.25, z + alea() * 0.6 - 0.3, 0.44 + alea() * 0.2);
          }
        }
      };
      // grande haie au bord de la rue de Tintaine (les deux photos)
      haie([[71, 22], [84, 13], [95, 9.5], [129, 7], [150, 8]], 3.9);
      // clôture grillagée à piquets rouillés (150623)
      const rouille = mat(0x6e4a34), fil = mat(0x7d7d78);
      const piquets = [[153, 9], [160, 9.2], [171, 10.3], [182, 12], [192, 14]];
      piquets.forEach((p, i) => {
        barre(pt(...p), pt(p[0], p[1], 1.3), 0.035, rouille);
        if (i) for (const h of [0.45, 0.85, 1.2]) barre(pt(piquets[i - 1][0], piquets[i - 1][1], h), pt(p[0], p[1], h), 0.008, fil);
      });
      // hautes herbes au premier plan (150623)
      const herbe = mat(0x6f9a3c);
      for (let i = 0; i < 90; i++) {
        const p = pt(140 + alea() * 45, 4.5 + alea() * 4), h = 0.3 + alea() * 0.45;
        A.add(new THREE.ConeGeometry(0.09, h, 3), herbe, p[0], p[1] + h / 2, p[2]);
      }
      // troncs clairs groupés derrière la clôture, et leur feuillage (150623)
      const ecorce = mat(0x7a7062);
      for (const [cap, d] of [[149, 13], [160, 14], [164, 15.5], [178, 13.5]]) {
        const bas = pt(cap, d), haut = [bas[0] + alea() * 0.6 - 0.3, bas[1] + 7.5, bas[2] + alea() * 0.6 - 0.3];
        barre(bas, haut, 0.16, ecorce);
        for (let i = 0; i < 14; i++) touffe(haut[0] + alea() * 3 - 1.5, haut[1] - 3 + alea() * 3.5, haut[2] + alea() * 3 - 1.5, 0.4 + alea() * 0.35);
      }
      // haie basse au fond du jardin (150623)
      haie([[150, 19], [175, 20]], 1.8);
      // poteau bois et câbles aériens
      const bois = mat(0x5c4632), noir = mat(0x222222);
      barre(pt(64, 24), pt(64, 24, 8.5), 0.14, bois);
      for (const dh of [0, -0.5]) {
        barre(pt(64, 24, 8.3 + dh), pt(122, 11, 6 + dh), 0.02, noir);
        barre(pt(122, 11, 6 + dh), pt(190, 15, 7.3 + dh), 0.02, noir);
      }
    });
  },
};
