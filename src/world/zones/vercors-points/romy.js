// Points de vue de romy : captures 151826. Seul romy écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Parking du Chem. de la Croix : places goudronnées, voitures garées, haie, bordure, panneau d’information, panneau de parking.
const H = '151826', C = 112.5; // cap du centre de la photo ; les angles ci-dessous sont relatifs à ce centre
// [angle, distance, couleur, orientation]
const VOITURES = [
  [-41, 15, 0xf0f0ee, 1.45], [-34, 19, 0x8a8c8e, 0.2], [-29, 24, 0x1f2a44, 0.1], [-24, 26, 0x55585c, 0.15], [-19, 28, 0x17181a, 0],
  [-14, 27, 0x3a1f22, 0.1], [-12, 16, 0xaab0b5, 1.3], [-7, 20, 0xe8e8e6, 1.2], [-2, 25, 0xdfe2e4, 1.35], [3, 21, 0xe4e4e2, -1.3],
  [9, 15, 0xf2f2f0, -1.45], [11, 19, 0xc9ccd0, -1.35], [21, 24, 0x9a9c9e, -1.4],
];

export default {
  captures: [H],
  construire(P) {
    const sable = P.mat(0x6e6b68), bord = P.mat(0xa9a296), noir = P.mat(0x151515);
    const [ox, oy, oz] = P.pos(H, 0, 0);
    const loc = (a, d, haut) => { const [x, y, z] = P.pos(H, C + a, d, haut); return [x - ox, y - oy, z - oz]; };
    // Le terrain monte d’environ 20 % : les voitures suivent la pente au lieu de s’y enfoncer.
    const coucher = (g, a, d, t) => {
      const V = P.THREE.Vector3, p = (da, dd) => new V(...P.pos(H, C + a + da, d + dd));
      const k = 60 / d, n = p(k, 0).sub(p(-k, 0)).cross(p(0, -1).sub(p(0, 1))).normalize();
      if (n.y < 0) n.negate();
      const lacet = new P.THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), -(C + a) * Math.PI / 180 + t);
      g.quaternion.setFromUnitVectors(new V(0, 1, 0), n).multiply(lacet);
    };
    // Sol : nappe posée sur le terrain, en petites mailles pour suivre la pente.
    P.objet(H, 0, 0, (A) => {
      const nappe = (a0, a1, d0, d1, haut, m) => {
        const s = [], na = Math.ceil((a1 - a0) / 3), nd = Math.ceil((d1 - d0) / 1.5);
        for (let i = 0; i < na; i++) for (let j = 0; j < nd; j++) {
          const p = (u, v) => loc(a0 + (a1 - a0) * u / na, d0 + (d1 - d0) * v / nd, haut);
          const a = p(i, j), b = p(i + 1, j), c = p(i + 1, j + 1), d = p(i, j + 1);
          s.push(...a, ...b, ...c, ...a, ...c, ...d);
        }
        const g = new P.THREE.BufferGeometry(); g.setAttribute('position', new P.THREE.Float32BufferAttribute(s, 3)); g.computeVertexNormals();
        A.add(g, m);
      };
      nappe(-45, 27, 11.6, 30, 0.08, sable);
      nappe(-48, 45, 11, 11.6, 0.14, bord);
    });
    for (const [a, d, c, t] of VOITURES) coucher(P.objet(H, C + a, d, (A, S, { mat }) => {
      const peinture = mat(c);
      A.box(1.75, 0.62, 4.0, 0, 0.68, 0, peinture);
      A.box(1.6, 0.52, 2.1, 0, 1.25, -0.25, mat(0x2b3742));
      A.box(1.5, 0.08, 1.7, 0, 1.55, -0.3, peinture);
      for (const x of [-0.82, 0.82]) for (const z of [-1.3, 1.3]) A.add(new P.THREE.CylinderGeometry(0.32, 0.32, 0.22, 10), noir, x, 0.32, z, 0, 0, Math.PI / 2);
    }, t), a, d, t);
    // Haie au fond du parking.
    for (let a = -46; a <= 16; a += 3) P.objet(H, C + a, 31.5, (A, S, { mat }) => A.box(1.75, 1.6, 0.9, 0, 0.8, 0, mat(a % 2 ? 0x2f4a22 : 0x37552a)));
    // Panneau d’information en bois, à gauche.
    P.objet(H, C - 47, 13, (A, S, { mat, enseigne }) => {
      const bois = mat(0x6b4a2e);
      for (const x of [-0.85, 0.85]) A.box(0.12, 2.3, 0.12, x, 1.15, 0, bois);
      A.box(1.9, 1.15, 0.1, 0, 1.45, 0, bois);
      A.box(2.2, 0.12, 0.5, 0, 2.35, 0, mat(0x4a3020));
      enseigne(S, 'INFORMATIONS', 1.6, 0.85, 0, 1.45, 0.06, '#3a3a3a', '#e9e2cf');
    });
    // Panneau bleu de parking sur poteau, à droite.
    P.objet(H, C + 37, 13, (A, S, { mat, enseigne }) => {
      A.box(0.07, 2.4, 0.07, 0, 1.2, 0, mat(0x9a9a9a));
      enseigne(S, 'P', 0.55, 0.55, 0, 2.5, 0.05, '#ffffff', '#1c4fa0');
    });
  },
};
