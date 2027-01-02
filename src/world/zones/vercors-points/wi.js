// Points de vue de wi : captures 150718, 150723. Seul wi écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Entrée de la cité scolaire Jean Prévost. Positions estimées depuis les photos (horizon + hauteur d’appareil), non mesurées.
const F = 752; // focale en pixels des photos recadrées en 1920 × 868 (champ vertical 60°)
const CAP = { 150718: 283, 150723: 342 };

export default {
  captures: ["150718", "150723"],
  construire(P) {
    const { mat, enseigne } = P;
    const metal = mat(0x8d9296), sombre = mat(0x4a4f55), vert = mat(0x2f5a43), bois = mat(0x6b4a2f), blanc = mat(0xe6e6e2), bleu = mat(0x2d62a8), rouge = mat(0xc0262c);
    const pierres = [mat(0xaaa69c), mat(0x8f8b82), mat(0xbdb8ac)];
    // Mur et grilles : alignés face à la photo 150718, à 18,6 m ; a et b = écarts latéraux en mètres.
    const aligne = (a, b, dist, dessin) => {
      const x = (a + b) / 2, angle = Math.atan2(x, dist);
      P.objet("150718", CAP[150718] + angle * 180 / Math.PI, Math.hypot(x, dist), (A, S) => dessin(A, S, b - a), angle);
    };
    const gabion = (a, b, h, dist = 18.6) => aligne(a, b, dist, (A, S, l) => {
      A.box(l, h + 0.8, 0.4, 0, (h - 0.8) / 2, 0, pierres[1]);
      for (let j = 0, y = 0.1; y < h - 0.05; j++, y += 0.21)
        for (let i = 0, x = -l / 2 + 0.14; x < l / 2 - 0.1; i++, x += 0.27)
          A.box(0.22, 0.16, 0.05, x, y, 0.22, pierres[(i * 7 + j * 3) % 3]);
    });
    const grille = (a, b) => aligne(a, b, 18.6, (A, S, l) => {
      for (const y of [0.25, 1.55]) A.box(l, 0.06, 0.05, 0, y, 0, metal);
      for (let x = -l / 2; x <= l / 2; x += 0.16) A.box(0.03, 1.65, 0.03, x, 0.82, 0, metal);
    });
    gabion(-13.9, -6.8, 1.85); grille(-6.8, -3.8); gabion(-3.8, -2.5, 1.85); grille(-2.5, 0.6);
    grille(8.0, 12.2); gabion(12.2, 13.9, 2.0, 18.2);
    // Mur central d’un seul tenant avec son bandeau, sa plaque et ses boîtiers : même hauteur de sol (terrain en pente).
    aligne(0.6, 8.0, 18.6, (A, S, l) => {
      A.box(l, 2.7, 0.4, 0, 0.55, 0, pierres[1]);
      for (let j = 0, y = 0.1; y < 1.85; j++, y += 0.21)
        for (let i = 0, x = -l / 2 + 0.14; x < l / 2 - 0.1; i++, x += 0.27) A.box(0.22, 0.16, 0.05, x, y, 0.22, pierres[(i * 7 + j * 3) % 3]);
      enseigne(S, "Cité scolaire Jean Prévost", 5.5, 0.42, -0.95, 1.4, 0.27, "#8a4a34", "#ffffff");
      A.box(1.8, 0.42, 0.04, 2.75, 1.4, 0.26, bleu);
      for (const x of [1.1, 2.1]) A.box(0.9, 0.7, 0.1, x, 0.6, 0.28, blanc);
    });
    aligne(-1.7, 0.3, 21.5, (A) => { A.box(1.9, 2.7, 1.6, 0, 1.35, 0, blanc); A.box(2.2, 0.15, 1.9, 0, 2.78, 0, sombre); });

    // Objet au pied duquel on lit (u, v) sur la photo h ; horizon en v = hz.
    const vu = (h, u, v, dessin, hz = h === "150718" ? 434 : 410) => {
      const fond = 2.5 * F / (v - hz), angle = Math.atan((u - 960) / F);
      P.objet(h, CAP[h] + angle * 180 / Math.PI, fond / Math.cos(angle), dessin);
    };
    const potelet = (A) => { A.box(0.09, 1.0, 0.09, 0, 0.5, 0, sombre); A.box(0.11, 0.08, 0.11, 0, 1.02, 0, metal); };
    for (const [u, v] of [[397, 618], [480, 590], [525, 574], [571, 564], [798, 573], [890, 571], [971, 570], [1049, 570], [1374, 570], [1700, 598], [1788, 618]]) vu("150718", u, v, potelet);
    for (const [u, v] of [[735, 514], [784, 514], [877, 514], [1332, 520], [1435, 529], [1571, 541], [1684, 551], [1815, 557]]) vu("150723", u, v, potelet);

    const banc = (A) => {
      for (const y of [0.45, 0.75]) A.box(1.6, 0.1, y < 0.6 ? 0.45 : 0.06, 0, y, y < 0.6 ? 0 : -0.22, bois);
      for (const x of [-0.65, 0.65]) A.box(0.08, 0.45, 0.4, x, 0.22, 0, sombre);
    };
    const poubelle = (A) => { A.box(0.5, 0.85, 0.5, 0, 0.45, 0, bois); A.box(0.56, 0.07, 0.56, 0, 0.91, 0, sombre); };
    aligne(-9.6, -8.0, 18.0, banc); aligne(0.9, 2.6, 17.9, banc); aligne(-3.5, -3.0, 18.1, poubelle); aligne(3.0, 3.5, 17.9, poubelle);

    // Stationnement interdit (disque bleu cerclé de rouge) sur poteau vert.
    const interdit = (h) => (A) => {
      const T = P.THREE, y = h - 0.3;
      A.box(0.07, h, 0.07, 0, h / 2, 0, vert);
      A.add(new T.CircleGeometry(0.3, 18), rouge, 0, y, 0.05); A.add(new T.CircleGeometry(0.23, 18), bleu, 0, y, 0.056);
      for (const rz of [0.785, -0.785]) A.add(new T.BoxGeometry(0.47, 0.05, 0.01), rouge, 0, y, 0.063, 0, 0, rz);
      A.box(0.42, 0.14, 0.02, 0, y - 0.42, 0.05, blanc);
    };
    vu("150718", 329, 563, interdit(2.8)); vu("150718", 1122, 570, interdit(2.8));
    // Arrêt de car : poteau bleu et panneau.
    vu("150718", 1161, 570, (A) => { A.box(0.16, 2.6, 0.16, 0, 1.3, 0, bleu); A.box(0.5, 0.45, 0.05, 0, 2.65, 0.06, blanc); A.box(0.3, 0.9, 0.04, 0, 1.3, 0.1, blanc); });
    // Jardinière en béton au bord du trottoir.
    aligne(10.6, 12.1, 13, (A) => A.box(1.5, 0.45, 0.5, 0, 0.22, 0, mat(0xb4b1a8)));
    // Lampadaires et mât derrière le mur.
    const lampadaire = (A) => { A.box(0.12, 7, 0.12, 0, 3.5, 0, metal); A.box(0.6, 0.1, 0.18, -0.25, 7, 0, sombre); };
    aligne(-3.9, -3.7, 24, lampadaire); aligne(7.9, 8.1, 27, lampadaire);
    aligne(3.6, 3.8, 21, (A) => { A.box(0.08, 3.6, 0.08, 0, 1.8, 0, blanc); A.box(0.5, 0.08, 0.08, 0, 3.45, 0, blanc); });

    // 150723 : panneaux vus de dos sur l’îlot (triangle, cartouche, disque), puis deux disques sur un second poteau.
    vu("150723", 965, 814, (A) => {
      const T = P.THREE;
      A.box(0.08, 2.4, 0.08, 0, 1.2, 0, vert);
      A.add(new T.CircleGeometry(0.34, 3, -Math.PI / 2), metal, 0, 2.2, 0.05);
      A.box(0.42, 0.22, 0.03, 0, 1.7, 0.05, metal);
      A.add(new T.CircleGeometry(0.3, 18), metal, 0, 1.25, 0.05);
    });
    vu("150723", 1253, 585, (A) => {
      const T = P.THREE;
      A.box(0.07, 3.3, 0.07, 0, 1.65, 0, vert);
      A.add(new T.CircleGeometry(0.25, 16), mat(0xd9a520), 0, 2.75, 0.05); A.add(new T.CircleGeometry(0.25, 16), metal, 0, 2.15, 0.05);
    });
  },
};
