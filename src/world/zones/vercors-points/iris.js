// Points de vue de iris : captures 152121. Seul iris écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Positions estimées à l'œil sur la photo (appareil à environ 2,5 m, champ de ±50°).
const H = '152121';

export default {
  captures: [H],
  construire(P) {
    const { mat, THREE } = P;
    const beton = mat(0x9a958c), fonte = mat(0x4a4744), metal = mat(0x2f3134), bois = mat(0x6b5a48);

    // Poteau électrique à droite, avec sa traverse et les câbles qui partent vers le fond.
    P.objet(H, 53, 18, (A, g) => {
      A.add(new THREE.CylinderGeometry(0.13, 0.18, 10, 8), bois, 0, 5, 0);
      A.box(1.1, 0.08, 0.08, 0, 9.6, 0, metal);
      A.box(0.3, 0.45, 0.2, 0, 3.2, 0.2, mat(0xb8b8b2));
      const haut = P.pos(H, 8, 55, 8.5);
      for (const dx of [-0.45, 0.45]) {
        const a = new THREE.Vector3(dx, 9.65, 0);
        const b = new THREE.Vector3(...haut).sub(g.position).applyAxisAngle(new THREE.Vector3(0, 1, 0), -g.rotation.y);
        b.x += dx;
        const d = b.clone().sub(a), m = a.clone().add(b).multiplyScalar(0.5);
        const fil = new THREE.CylinderGeometry(0.012, 0.012, d.length(), 4);
        fil.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
        A.add(fil, metal, m.x, m.y, m.z);
      }
    });

    // Lanterne au coin de l'immeuble blanc.
    P.objet(H, 4.5, 16.5, (A) => {
      A.box(0.08, 4.4, 0.08, 0, 2.2, 0, metal);
      A.box(0.34, 0.45, 0.34, 0, 4.6, 0, mat(0xe8e2c8));
      A.box(0.46, 0.1, 0.46, 0, 4.9, 0, metal);
    });

    // Muret en béton de la rampe, en tronçons qui suivent le sol, et potelet rouge et blanc à son bout.
    const a = P.pos(H, 32, 14), b = P.pos(H, 19, 30), N = 8;
    const dx = (b[0] - a[0]) / N, dz = (b[2] - a[2]) / N;
    for (let i = 0; i < N; i++) {
      const x = a[0] + dx * (i + 0.5) - P.vue(H).x, z = a[2] + dz * (i + 0.5) - P.vue(H).z;
      const cap = Math.atan2(x, -z) * 180 / Math.PI;
      P.objet(H, cap, Math.hypot(x, z), (A) => A.box(Math.hypot(dx, dz) + 0.05, 0.9, 0.28, 0, 0.45, 0, beton),
        Math.atan2(-dz, dx) + cap * Math.PI / 180);
    }
    P.objet(H, 33, 13.3, (A) => {
      for (let i = 0; i < 5; i++) A.add(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 8), mat(i % 2 ? 0xf2f2f2 : 0xc0392b), 0, 0.11 + i * 0.22, 0);
    });

    // Plaques d'égout.
    for (const [cap, dist] of [[8.8, 8.3], [41, 7.1]]) {
      P.objet(H, cap, dist, (A) => A.add(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 16), fonte, 0, 0.14, 0));
    }

    // Arbustes au pied de l'immeuble blanc, massif pourpre à gauche.
    const boule = (cap, dist, r, couleur, haut = 1) => P.objet(H, cap, dist, (A) => {
      for (const [x, z, k] of [[0, 0, 1], [-0.7, 0.2, 0.75], [0.65, -0.1, 0.8]]) {
        const s = new THREE.IcosahedronGeometry(r * k, 1); s.scale(1, haut, 1);
        A.add(s, mat(couleur), x * r, r * k * haut * 0.8, z * r);
      }
    });
    boule(-2, 11.7, 0.6, 0x5f7a3a);
    boule(-1, 17, 0.55, 0x8a6f45);
    boule(-18, 13.7, 1.1, 0x8fa27e);
    boule(-28, 15, 0.9, 0x6e3f4f, 1.8);

    // Haie haute à droite.
    for (let i = 0; i < 5; i++) boule(56 + i * 4, 21 + i * 0.3, 0.95, i % 2 ? 0x55642e : 0x7a6a2c, 1.3);

    // Deux véhicules blancs garés (silhouettes simples, sans marque).
    for (const [cap, dist, haut] of [[28, 26, 1.45], [42, 29, 1.9]]) {
      P.objet(H, cap, dist, (A) => {
        const blanc = mat(0xe9e9e6), vitre = P.VITRE || mat(0x26333d), pneu = mat(0x1c1c1c);
        A.box(1.75, 0.6, 3.9, 0, 0.65, 0, blanc);
        A.box(1.65, haut - 0.95, 2.2, 0, 0.95 + (haut - 0.95) / 2, -0.3, blanc);
        A.box(1.5, (haut - 0.95) * 0.65, 0.04, 0, 0.95 + (haut - 0.95) * 0.55, 0.82, vitre);
        for (const x of [-0.82, 0.82]) for (const z of [-1.3, 1.3]) A.box(0.22, 0.6, 0.6, x, 0.3, z, pneu);
      }, 0.35);
    }
  },
};
