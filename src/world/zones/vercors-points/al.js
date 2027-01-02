// Points de vue de al : captures 145327. Seul al écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
const LIGNES = ['Loto-Tabac', 'Librairie-Galerie d’art', 'Bijoux-Déco-Cadeaux', 'Boutiques prêt-à-porter', 'Boutiques chaussures',
  'Fromagerie-Crémerie', 'Restaurants-Pizzeria', 'Magasins de sport', 'Église'];

export default {
  captures: ['145327'],
  construire(P) {
    // Poteau de signalisation piétonne devant l'angle de gauche : « Place de la Libération » et liste des commerces.
    P.objet('145327', 210, 5.5, (A, S, { mat, enseigne }) => {
      A.box(0.07, 3.0, 0.07, 0.42, 1.5, -0.04, mat(0x2f4a3a));
      A.box(0.8, 1.32, 0.04, 0, 1.94, -0.03, mat(0x23272e));
      LIGNES.forEach((t, i) => enseigne(S, `${t} →`, 0.76, 0.135, 0, 2.53 - i * 0.145, 0, '#2b3038', '#f2f2f2'));
      enseigne(S, 'PLACE', 0.48, 0.16, 0.05, 2.94, 0.01, '#e7a62b', '#1b1b1b');
      enseigne(S, 'DE LA LIBÉRATION', 0.48, 0.12, 0.05, 2.8, 0.01, '#e7a62b', '#1b1b1b');
    });
    // Sens interdit et panonceau « sauf vélos ».
    P.objet('145327', 219, 5.6, (A, S, { THREE, mat, enseigne }) => {
      A.box(0.06, 2.6, 0.06, 0, 1.3, -0.06, mat(0x8a8d90));
      A.add(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 20), mat(0xc4161c), 0, 2.62, 0, 0, Math.PI / 2);
      A.box(0.34, 0.08, 0.01, 0, 2.62, 0.022, mat(0xf4f4f4));
      enseigne(S, 'INTERDIT', 0.42, 0.14, 0, 2.27, 0, '#f4f4f4', '#111111');
      enseigne(S, 'SAUF vélos', 0.42, 0.14, 0, 2.13, 0, '#f4f4f4', '#111111');
    });
    // Guirlande d'hiver tendue en travers de la rue, avec trois étoiles.
    P.objet('145327', 240, 10, (A, S, { cable }) => {
      cable(A, [-2.4, 6.5, 0], [2.4, 6.3, 0], 0.015, 0x3a3d42);
      cable(A, [-2.4, 6.1, 0], [2.4, 5.9, 0], 0.01, 0x3a3d42);
      for (const x of [-1.3, 0, 1.3]) for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 4, dx = Math.cos(a) * 0.28, dy = Math.sin(a) * 0.28, y = 6.2 - x * 0.042;
        cable(A, [x - dx, y - dy, 0], [x + dx, y + dy, 0], 0.012, 0xe8eef4);
      }
    });
  },
};
