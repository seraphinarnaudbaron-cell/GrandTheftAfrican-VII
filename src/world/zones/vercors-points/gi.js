// Points de vue de gi : captures 145902, 145854. Seul gi écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Mesures estimées à l'œil d'après les photos (±1 m) : palissade à 7,2 m de l'appareil, haie de conifères jusqu'à 13 m, borne, deux poteaux.
const H = '145902', RAD = Math.PI / 180;
export default {
  captures: ['145902', '145854'],
  construire(P) {
    const T = P.THREE;
    // Palissade en bois tressé : 6 panneaux de 1,25 m, perpendiculaires au cap 139° ; un objet par panneau pour suivre le terrain.
    for (let i = 0; i < 6; i++) {
      const cap = 139 + Math.atan((-7.6 + i * 1.25) / 7.2) / RAD;
      P.objet(H, cap, 7.2 / Math.cos((cap - 139) * RAD), (A, S, { mat }) => {
        const fond = mat(0xa8825a), lame = mat(0xbf9668), montant = mat(0x7a5a3c);
        A.box(1.2, 2.1, 0.04, 0, 1.05, 0, fond);
        for (let y = 0.15; y < 2.05; y += 0.17) A.box(1.2, 0.09, 0.02, 0, y, 0.03, lame);
        for (const x of [-0.6, 0, 0.6]) A.box(0.07, 2.2, 0.08, x, 1.1, 0.02, montant);
      }, (cap - 139) * RAD);
    }
    // Haie de conifères, en ligne du bout de la palissade (4,7 ; 5,4) vers (-1,4 ; 12,9), en mètres depuis la capture.
    const verts = [0x34502a, 0x456634, 0x2b4424];
    for (let i = 0; i < 12; i++) {
      const t = i / 11, x = 4.72 - 6.08 * t, z = 5.43 + 7.5 * t, haut = 5 + ((i * 7) % 5) * 0.3;
      P.objet(H, Math.atan2(x, -z) / RAD, Math.hypot(x, z), (A, S, { mat }) => {
        A.box(0.14, 1.6, 0.14, 0, 0.8, 0, mat(0x4b382a));
        for (let k = 0; k < 6; k++) {
          const r = 0.85 - k * 0.1;
          A.add(new T.ConeGeometry(r, 1.35, 7), mat(verts[(i + k) % 3]), ((k + i) % 2 - 0.5) * 0.14, 1.35 + k * (haut - 2) / 5, 0, (i + k) * 0.9);
        }
      });
    }
    // Herbes hautes au pied de la palissade et de la haie.
    for (let cap = 92; cap <= 184; cap += 4) {
      P.objet(H, cap, cap < 139 ? 6.7 / Math.cos((cap - 139) * RAD) : 6.6 + (cap - 139) * 0.11, (A, S, { mat }) => {
        for (let k = 0; k < 7; k++) {
          const h = 0.25 + ((k * 3 + cap) % 5) * 0.08;
          A.add(new T.ConeGeometry(0.09, h, 4), mat(k % 2 ? 0x5c7a32 : 0x6f8c3a), (k - 3) * 0.13, h / 2, ((k * 5) % 3 - 1) * 0.12);
        }
      });
    }
    // Borne blanche au bord de la route (vue sur les deux photos).
    P.objet(H, 162, 7.1, (A, S, { mat }) => { A.box(0.18, 0.75, 0.14, 0, 0.375, 0, mat(0xd8d6cc)); });
    // Jalon jaune à bague rouge à l'entrée du chemin, puis poteau en bois gris à droite (145854).
    P.objet('145854', 209, 20, (A, S, { mat }) => {
      A.box(0.12, 2.3, 0.12, 0, 1.15, 0, mat(0xd9b21f));
      A.box(0.14, 0.25, 0.14, 0, 1.9, 0, mat(0xc0281e));
    });
    P.objet('145854', 235, 25, (A, S, { mat }) => {
      A.add(new T.CylinderGeometry(0.09, 0.14, 6, 7), mat(0x77706a), 0, 3, 0);
    });
  },
};
