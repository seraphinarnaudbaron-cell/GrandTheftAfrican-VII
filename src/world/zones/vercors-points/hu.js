// Points de vue de hu : captures 144947, 144940. Seul hu écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Détails ajoutés sur l'immeuble Groupama / restaurant (emprise 743, façade posée par Ma). Positions estimées à l'œil sur les photos.
const H = '144940';
// Plan de la façade dans le repère de la prise de vue : cap vers le mur, distance, décalage latéral de l'appareil.
const CAP = 133.394, DIST = 7.06, X0 = -0.481;
const EMPRISE = [[-23.7, -94.3], [-16.2, -87.2], [-14.4, -85.6], [-16.2, -83.4], [-17.2, -84.4], [-19.8, -81.5], [-21.4, -82.9], [-27, -76.8], [-34.1, -83.3]];
const DEVANT = [-28.9 - 0.727, -88.8 - 0.687];

export default {
  captures: ['144947', '144940'],
  construire(P) {
    const v = P.vue(H);
    const sol = ([x, z]) => P.pos(H, Math.atan2(x - v.x, v.z - z) * 180 / Math.PI, Math.hypot(x - v.x, z - v.z))[1];
    // même hauteur de base que la façade (repères de Villard), quel que soit le sol au pied de l'objet
    const base = Math.max(Math.min(...EMPRISE.map(sol)), sol(DEVANT));
    const dy = base - P.pos(H, CAP, DIST)[1];
    P.objet(H, CAP, DIST, (A, S, { THREE, mat, enseigne }) => {
      // x en coordonnées de façade (0 = milieu), y depuis le pied de la façade, z vers la rue
      const boite = (l, h, p, x, y, z, m) => A.box(l, h, p, x - X0, y + dy, z, m);
      const forme = (geo, m, x, y, z, rx = 0, rz = 0) => A.add(geo, m, x - X0, y + dy, z, 0, rx, rz);
      const texte = (t, l, h, x, y, z, fond, encre) => enseigne(S, t, l, h, x - X0, y + dy, z, fond, encre);
      const vert = mat(0x2f8f57), noir = mat(0x1b1c1e), gris = mat(0xb4b6b3), creme = mat(0xe8dcb8);

      // stores verts au-dessus des deux vitrines de l'agence
      for (const x of [-5.33, -2.33]) {
        forme(new THREE.BoxGeometry(2.55, 0.06, 0.6), vert, x, 2.55, 0.4, 0.45);
        boite(2.55, 0.2, 0.03, x, 2.33, 0.68, vert);
      }
      texte('Groupama', 0.9, 0.16, -2.33, 2.33, 0.7, '#2f8f57', '#ffffff');
      // couronne de câble noir entre les deux enseignes
      for (const [r, x] of [[0.31, 0.3], [0.28, 0.34]]) forme(new THREE.TorusGeometry(r, 0.016, 5, 24), noir, x, 3.24, 0.19);
      // panneau rose sous l'enseigne du restaurant
      texte('My little terroir', 2.7, 0.36, 3.0, 2.46, 0.2, '#d9a7b4', '#3a2028');
      // théière à gauche et tasse à droite du mot RESTAURANT (formes simples)
      forme(new THREE.SphereGeometry(0.19, 10, 8), creme, 1.35, 3.02, 0.17);
      boite(0.16, 0.05, 0.08, 1.35, 3.23, 0.19, creme);
      forme(new THREE.CylinderGeometry(0.025, 0.04, 0.24, 6), creme, 1.57, 3.08, 0.19, 0, -0.9);
      forme(new THREE.TorusGeometry(0.1, 0.02, 5, 14), creme, 1.15, 3.03, 0.19);
      forme(new THREE.CylinderGeometry(0.13, 0.09, 0.18, 10), creme, 6.8, 3.02, 0.19);
      forme(new THREE.TorusGeometry(0.06, 0.016, 5, 12), creme, 6.95, 3.03, 0.19);
      boite(0.38, 0.03, 0.14, 6.8, 2.9, 0.19, creme);
      // petits projecteurs au-dessus de l'enseigne du restaurant
      for (const x of [2.0, 4.09, 6.2]) { boite(0.03, 0.03, 0.3, x, 3.52, 0.28, noir); boite(0.12, 0.09, 0.12, x, 3.49, 0.45, noir); }
      // coffrets électriques sur l'enduit
      for (const [x, l] of [[-5.7, 0.2], [5.9, 0.34], [6.35, 0.28]]) boite(l, 0.26, 0.1, x, 3.86, 0.12, gris);
      // carte affichée entre les deux vitrines du restaurant
      boite(0.34, 0.52, 0.02, 4.09, 1.45, 0.17, mat(0xf4f1ea));
      for (let i = 0; i < 5; i += 1) boite(0.24, 0.018, 0.01, 4.09, 1.62 - i * 0.08, 0.185, noir);
      // garde-corps noir devant l'agence
      for (const y of [0.55, 0.98]) boite(4.4, 0.05, 0.05, -4.9, y, 1.6, noir);
      for (let x = -7.1; x <= -2.69; x += 0.55) boite(0.05, 1.0, 0.05, x, 0.5, 1.6, noir);
    });
  },
};
