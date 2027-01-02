// Points de vue de la : captures 151832, 151837. Seul la écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
const H = '151837', CAP = 234.55; // cap de la capture 151837

// Voiture générique (aucune marque) : longueur sur l’axe z local, avant vers -z.
function voiture(A, { mat }, couleur, pickup = false) {
  const peinture = mat(couleur), noir = mat(0x161616);
  A.box(1.8, 0.6, 4.3, 0, 0.66, 0, peinture);
  const [l, z] = pickup ? [1.6, -0.35] : [2.3, 0.35];
  A.box(1.68, 0.46, l, 0, 1.19, z, mat(0x34485a));
  A.box(1.6, 0.09, l - 0.35, 0, 1.46, z, peinture);
  for (const x of [-0.85, 0.85]) for (const w of [-1.4, 1.4]) A.box(0.24, 0.62, 0.62, x, 0.31, w, noir);
}

// Massif rond bordé, fleurs, rocher et saule pleureur.
function saule(A, { mat, THREE }) {
  const R = 3.4, bordure = mat(0x8d8a84), terre = mat(0x4a3a2a), tronc = mat(0x5b4a38);
  const feuilles = [mat(0x4f6b32), mat(0x5d7a38), mat(0x435c2b)];
  A.add(new THREE.CylinderGeometry(R, R, 0.16, 24), terre, 0, 0.08, 0);
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    A.add(new THREE.BoxGeometry(0.88, 0.26, 0.18), bordure, Math.sin(a) * R, 0.13, Math.cos(a) * R, a);
  }
  for (let i = 0; i < 40; i++) {
    const a = i * Math.PI / 20, r = R - 0.35 - (i % 3) * 0.14;
    A.box(0.16, 0.14, 0.16, Math.sin(a) * r, 0.23, Math.cos(a) * r, i % 4 ? feuilles[i % 3] : mat(0xd8d2c8));
  }
  A.add(new THREE.IcosahedronGeometry(0.55, 0), mat(0xb4b0a8), 0.5, 0.4, 2.3);
  A.add(new THREE.CylinderGeometry(0.18, 0.3, 4.2, 8), tronc, 0, 2.1, 0);
  for (const [x, y, z, r] of [[0, 5.3, 0, 2.3], [-1.3, 4.5, 0.5, 1.6], [1.4, 4.4, -0.3, 1.6], [0.2, 4.2, 1.4, 1.5], [-0.2, 4.3, -1.4, 1.5]])
    A.add(new THREE.IcosahedronGeometry(r, 1), feuilles[0], x, y, z);
  // Arbustes au pied du tronc.
  for (let i = 0; i < 9; i++) A.add(new THREE.IcosahedronGeometry(0.55 + (i % 3) * 0.12, 0), feuilles[(i + 1) % 3], Math.sin(i * 0.7) * 1.3, 0.6, Math.cos(i * 0.7) * 1.3);
  // Rameaux retombants, répartis en trois couronnes (placement fixe, sans hasard).
  for (let i = 0; i < 150; i++) {
    const a = i * 2.39996, r = 1.5 + (i % 3) * 0.75, bas = 0.8 + (i % 7) * 0.22, haut = 5.8 - (i % 3) * 0.7;
    A.add(new THREE.ConeGeometry(0.2, haut - bas, 4, 1, true), feuilles[i % 3], Math.sin(a) * r, (haut + bas) / 2, Math.cos(a) * r, a, Math.PI, 0);
  }
}

export default {
  captures: ['151832', '151837'],
  construire(P) {
    P.objet(H, 210, 10, (A, S, o) => saule(A, o));
    // Petit panneau jaune sur poteau vert (texte illisible sur la photo : seulement des traits).
    P.objet(H, 203, 7, (A, S, { mat }) => {
      A.box(0.07, 2.3, 0.07, 0, 1.15, 0, mat(0x2f6b45));
      A.box(0.62, 0.34, 0.04, 0, 2.2, 0.05, mat(0xd99a1e));
      for (const y of [2.27, 2.2, 2.13]) A.box(0.46, 0.025, 0.01, 0, y, 0.076, mat(0x4a3208));
    });
    // Panneau carré bleu au bord gauche de la rue (capture 151832).
    P.objet('151832', 152, 20.5, (A, S, { mat }) => {
      A.box(0.08, 2.6, 0.08, 0, 1.3, 0, mat(0x777777));
      A.box(0.65, 0.65, 0.05, 0, 2.7, 0.05, mat(0x1f4fa8));
      A.box(0.4, 0.4, 0.01, 0, 2.7, 0.085, mat(0xe8e8e8));
    });
    // Rangée devant la Maison de l’intercommunalité : [droite, devant] en mètres depuis la prise de vue 151837.
    const axe = CAP - 13;
    [[1.5, 10.7, 0x17181a, true], [4.4, 11.7, 0x6f7378], [6.5, 12.1, 0x202226], [8.7, 12.7, 0x55585e],
      [10.8, 13, 0xb9bcc0], [12.9, 13.4, 0x2458a8]].forEach(([x, devant, couleur, pickup]) => {
      const z = devant + 5; // reculées de 5 m : dans le jeu la chaussée passe plus près du bâtiment que sur la photo
      const cap = CAP + Math.atan2(x, z) * 180 / Math.PI;
      P.objet(H, cap, Math.hypot(x, z), (A, S, o) => voiture(A, o, couleur, pickup), (cap - axe + 180) * Math.PI / 180);
    });
    // Voitures du parking à gauche de la capture 151832.
    for (const [cap, dist, couleur] of [[123, 13.6, 0xe6e6e6], [119, 22, 0xdadcde], [134, 31.5, 0x8a8d91]])
      P.objet('151832', cap, dist, (A, S, o) => voiture(A, o, couleur), (cap - 45 - cap) * Math.PI / 180);
  },
};
