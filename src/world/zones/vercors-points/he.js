// Points de vue de he : captures 145039, 145029. Seul he écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Distances estimées à l’œil sur les photos (appareil supposé à 2,5 m) : non mesurées.
const CAP = 214.8; // cap de la capture 145029

export default {
  captures: ['145039', '145029'],
  construire(P) {
    // position (latérale, avant) vue depuis une capture, traduite en cap et distance
    const poser = (h, capVue, lat, avant, dessin, tourne) =>
      P.objet(h, capVue + Math.atan2(lat, avant) * 180 / Math.PI, Math.hypot(lat, avant), dessin, tourne);
    // l'objet reste parallèle à la rue (et non face au rayon de visée)
    const aligne = (lat, avant, dessin) => poser('145029', CAP, lat, avant, dessin, Math.atan2(lat, avant));
    const paves = (w, d) => (A, S, { mat }) => {
      const joint = mat(0x8f8a82), pave = [mat(0xb4aea4), mat(0xaaa399)];
      A.box(w, 0.03, d, 0, 0.015, 0, joint);
      const nx = Math.round(w / 0.5), nz = Math.round(d / 0.5);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++)
        A.box(w / nx - 0.03, 0.02, d / nz - 0.03, -w / 2 + (i + 0.5) * w / nx, 0.035, -d / 2 + (j + 0.5) * d / nz, pave[(i + j) % 2]);
    };

    // 145029 : trottoir pavé de droite, par tronçons pour suivre le sol
    for (let av = 3; av <= 17; av += 2) aligne(3.6, av, paves(3, 2));
    // 145039 : pavés devant l'agence et la porte en bois
    for (let lat = -5; lat <= 3; lat += 2) poser('145039', 126.1, lat, 5.25, paves(2, 3.5), Math.atan2(lat, 5.25));

    // potelets noirs
    const potelet = (A, S, { THREE, mat }) => {
      A.add(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 8), mat(0x1d1f22), 0, 0.475, 0);
      A.add(new THREE.SphereGeometry(0.075, 8, 6), mat(0x1d1f22), 0, 0.98, 0);
    };
    for (const [lat, av] of [[2.1, 5.3], [3.3, 5.1], [4.5, 6.4], [2.1, 8.5], [2.2, 12.3], [2.2, 15]]) aligne(lat, av, potelet);

    // borne d'information haute (écran sombre, aucun texte)
    aligne(3.1, 13, (A, S, { mat }) => {
      A.box(0.55, 2.1, 0.14, 0, 1.05, 0, mat(0x1d1f22));
      A.box(0.42, 0.75, 0.02, 0, 1.55, 0.08, mat(0x39516b));
    });
    // totem noir près de la verrière
    aligne(5.2, 10.9, (A, S, { mat }) => {
      A.box(0.35, 2.3, 0.2, 0, 1.15, 0, mat(0x222428));
      A.box(0.28, 0.45, 0.02, 0, 1.85, 0.11, mat(0xeeeeea));
    });
    // panneau d'information bleu sombre sur deux pieds
    aligne(5.0, 8.5, (A, S, { mat }) => {
      for (const x of [-0.68, 0.68]) A.box(0.07, 1.95, 0.07, x, 0.975, 0, mat(0x33383d));
      A.box(1.35, 1.1, 0.05, 0, 1.3, 0, mat(0x2d4257));
      A.box(0.8, 0.55, 0.01, -0.18, 1.35, 0.031, mat(0x6f8a8a));
    });
    // garde-corps métalliques devant l'entrée vitrée
    for (const lat of [6.2, 7.6]) aligne(lat, 10, (A, S, { mat }) => {
      const fer = mat(0x70767b);
      A.box(1.35, 0.06, 0.06, 0, 1.0, 0, fer); A.box(1.35, 0.04, 0.04, 0, 0.2, 0, fer);
      for (let x = -0.66; x <= 0.67; x += 0.165) A.box(0.03, 0.82, 0.03, x, 0.6, 0, fer);
      for (const x of [-0.66, 0.66]) A.box(0.06, 1.0, 0.06, x, 0.5, 0, fer);
    });
    // poteau de flèches directionnelles, au fond à gauche (texte illisible sur la photo : laissées vierges)
    aligne(-10, 17, (A, S, { mat }) => {
      A.box(0.08, 2.6, 0.08, 0, 1.3, 0, mat(0x777d82));
      for (const [y, c] of [[2.5, 0xf2f2ee], [2.2, 0xf2f2ee], [1.9, 0xf2f2ee]]) A.box(0.95, 0.22, 0.04, 0.45, y, 0, mat(c));
    });
    // plaque d'égout sur la chaussée de gauche
    aligne(-4.3, 8.8, (A, S, { THREE, mat }) => {
      A.add(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 16), mat(0x4a4c4e), 0, 0.02, 0);
    });
  },
};
