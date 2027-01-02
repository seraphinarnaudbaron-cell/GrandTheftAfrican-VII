// Points de vue de leonie : captures 151541, 151536. Seul leonie écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Repère local : d = mètres le long de la rue depuis la prise de vue 151536 (cap 319°), e = écart latéral (négatif = gauche).
const H = '151536', CAP = 319.2, AXE = 317;   // AXE : direction de la rue

export default {
  captures: ['151541', '151536'],
  construire(P) {
    const poser = (d, e, dessin, tourne) => {
      const cap = CAP + Math.atan2(e, d) * 180 / Math.PI;
      return P.objet(H, cap, Math.hypot(d, e), dessin, tourne === undefined ? 0 : (cap + tourne) * Math.PI / 180);
    };
    let n = 7; const alea = () => (n = (n * 48271) % 2147483647) / 2147483647;
    const buisson = (d, e, t, fleurs) => poser(d, e, (A, S, { mat, THREE }) => {
      for (let i = 0; i < 4; i++) {
        const r = t * (0.55 + alea() * 0.35);
        A.add(new THREE.IcosahedronGeometry(r, 0), mat(i % 2 ? 0x4d7a35 : 0x5f8c3e), (alea() - 0.5) * t, r * 0.7 + alea() * t * 0.5, (alea() - 0.5) * t, alea() * 3);
      }
      if (fleurs) for (let i = 0; i < 5; i++) A.add(new THREE.IcosahedronGeometry(0.05, 0), mat(0xd9608a), (alea() - 0.5) * t * 1.4, t * (0.7 + alea()), (alea() - 0.5) * t * 1.4);
    });
    // haie de rosiers et jeunes arbustes le long du trottoir de gauche
    for (let d = -2.5; d <= 26; d += 0.85) buisson(d, -3.8 - 0.04 * d, 0.85 + alea() * 0.3, true);
    // talus de droite, au-dessus du mur de pierre
    for (let d = 5; d <= 20; d += 1.5) for (const e of [6.8, 8.4]) buisson(d + alea(), e + alea() * 0.6, 0.8 + alea() * 0.4, false);
    // deux voitures garées derrière la haie, parallèles à la façade (AXE : longueur le long de la rue)
    for (const [d, couleur] of [[12.5, 0x2f4f8f], [18, 0x6b6f75]]) poser(d, -5.6 - 0.02 * d, (A, S, { mat, VITRE }) => {
      A.box(1.7, 0.6, 4.0, 0, 0.65, 0, mat(couleur));
      A.box(1.55, 0.5, 2.1, 0, 1.2, -0.25, VITRE);
      A.box(1.6, 0.08, 1.7, 0, 1.49, -0.3, mat(couleur));
      for (const x of [-0.82, 0.82]) for (const z of [-1.3, 1.3]) A.box(0.2, 0.62, 0.62, x, 0.31, z, mat(0x151515));
    }, 180 - AXE);
  },
};
