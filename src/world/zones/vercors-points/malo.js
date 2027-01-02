// Points de vue de malo : captures 150550, 150518. Seul malo écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// Les deux captures sont au même point (rue de Tintaine) : les positions ci-dessous sont des mètres [est, nord] depuis ce point,
// relevés sur les photos en supposant une caméra à 2,5 m du sol (approximation).
const H = '150550';
const CLOTURE = [[-12.2, -6], [-11.6, -4.4], [-10, -2.9], [-9.8, -1.5], [-9.4, 0.4], [-8, 2.6], [-5.9, 8.6]];
const BORDURE = [[-6.3, -2.6], [-4.3, -0.2], [-2.9, 1.9], [-2, 3.7], [-1.5, 5.4], [-1.1, 7.2], [-1.2, 10.3], [-2.1, 14.6], [-3.2, 17.5]];
const ENROBE = [[-5.9, 8.6], [-8.4, 16], [-5.2, 19.4], ...BORDURE.slice(3).reverse(), [-3.6, 5.6]];
const GRAVIER = [[-6.3, -2.6], [-4.3, -0.2], [-2.9, 1.9], [-2, 3.7], [-2.5, 3.8], [-4.2, 1], [-6.1, -1.5], [-6.8, -2.4]];

export default {
  captures: ['150550', '150518'],
  construire(P) {
    const { THREE, mat } = P;
    const o = P.vue(H);
    const polaire = ([e, n]) => [(Math.atan2(e, n) * 180 / Math.PI + 360) % 360, Math.hypot(e, n)];
    const poser = (p, dessin, tourne = 0) => P.objet(H, ...polaire(p), dessin, tourne);
    /** Objet entre deux points : x local le long du segment, centré. */
    const segment = (a, b, dessin) => {
      const dx = b[0] - a[0], dz = -(b[1] - a[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const cap = polaire(m)[0] * Math.PI / 180;
      poser(m, (A, S) => dessin(A, Math.hypot(dx, dz), S), Math.atan2(-dz, dx) + cap);
    };
    /** Découpe une ligne en morceaux courts pour suivre le terrain. */
    const chaine = (pts, pas, dessin) => {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / pas));
        const en = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        for (let j = 0; j < k; j++) segment(en(j / k), en((j + 1) / k), dessin);
      }
    };

    const acier = mat(0x9da19f), granit = mat(0x8e8d88);
    /** Panneau de clôture grillagée : deux poteaux, barreaux verticaux, lisses. */
    const panneau = (A, L, h = 1.9, base = 0, pas = 0.2) => {
      for (const s of [-1, 1]) A.box(0.08, h + 0.08, 0.08, s * L / 2, base + (h + 0.08) / 2, 0, acier);
      for (let x = -L / 2 + pas; x < L / 2 - 0.05; x += pas) A.box(0.016, h - 0.12, 0.016, x, base + h / 2 + 0.04, 0, acier);
      for (const y of [0.15, 0.7, 1.3, h - 0.02]) if (y <= h) A.box(L, 0.025, 0.025, 0, base + y, 0, acier);
    };
    chaine(CLOTURE, 2.5, (A, L) => panneau(A, L));
    chaine([[-11, 13], [-8.4, 16]], 2.5, (A, L) => panneau(A, L));
    // portillon, partie fixe et grand portail
    segment([-8.4, 16], [-7.1, 17.6], (A, L) => { panneau(A, L, 2.1, 0, 0.13); A.box(0.3, 0.22, 0.03, 0.1, 1.45, 0.04, mat(0xf2f2ee)); });
    segment([-7.1, 17.6], [-5.2, 19.4], (A, L) => panneau(A, L, 2.1, 0, 0.13));
    segment([-5.2, 19.4], [-1.5, 23.6], (A, L) => {
      panneau(A, L, 1.9, 0, 0.13);
      // sens interdit, près du poteau de gauche
      const x = -L / 2 + 0.45;
      A.add(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 20), mat(0xc4261d), x, 1.55, 0.07, 0, Math.PI / 2);
      A.box(0.44, 0.11, 0.02, x, 1.55, 0.095, mat(0xf4f4f0));
    });
    // muret en gabions surmonté d'une clôture
    chaine([[-1.5, 23.6], [1.4, 22.4]], 2.5, (A, L) => panneau(A, L));
    chaine([[1.4, 22.4], [6.8, 26.3], [10, 28.2]], 2.2, (A, L) => {
      A.box(L, 0.9, 0.5, 0, 0.45, 0, mat(0x8a857a));
      for (let x = -L / 2 + 0.2, i = 0; x < L / 2 - 0.1; x += 0.3, i++) {
        for (const [j, y] of [0.18, 0.46, 0.72].entries()) A.box(0.24, 0.22, 0.04, x, y, 0.26, mat((i + j) % 2 ? 0xa9a498 : 0x6f6b63));
      }
      panneau(A, L, 1.5, 0.9);
    });

    // bordure en pavés de granit
    chaine(BORDURE, 1.2, (A, L) => A.box(L - 0.02, 0.12, 0.15, 0, 0.03, 0, granit));

    // sols : enrobé de l'entrée et bande de gravier clair
    const sol = (contour, couleur, haut) => P.objet(H, 0, 0, (A, S) => {
      const local = ([e, n]) => { const p = P.pos(H, ...polaire([e, n]), haut); return [p[0] - S.position.x, p[1] - S.position.y, p[2] - S.position.z]; };
      const m = mat(couleur);
      const tri = (a, b, c) => {
        const cotes = [[a, b, c], [b, c, a], [c, a, b]].map(([p, q, r]) => [Math.hypot(q[0] - p[0], q[1] - p[1]), p, q, r]).sort((u, v) => v[0] - u[0]);
        const [l, p, q, r] = cotes[0];
        if (l > 1.2) { const d = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; tri(p, d, r); tri(d, q, r); return; }
        // face tournée vers le haut (le nord est -z)
        const versHaut = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
        A.tri(versHaut ? [local(a), local(b), local(c)] : [local(a), local(c), local(b)], m);
      };
      const faces = THREE.ShapeUtils.triangulateShape(contour.map(([x, y]) => new THREE.Vector2(x, y)), []);
      for (const [i, j, k] of faces) tri(contour[i], contour[j], contour[k]);
    });
    sol(ENROBE, 0x6f6b66, 0.06);
    sol(GRAVIER, 0xcfccc2, 0.07);

    // piquet en bois au bout de la bande de gravier, et regard dans la chaussée
    poser([-2.2, 3.6], (A) => A.box(0.1, 0.55, 0.1, 0, 0.27, 0, mat(0x8a6b45)));
    poser([-0.9, 9.8], (A) => A.box(0.45, 0.03, 0.45, 0, 0.07, 0, mat(0x3a332e)));

    // sapin derrière la clôture, à gauche
    poser([-14.7, -3.1], (A) => {
      A.add(new THREE.CylinderGeometry(0.14, 0.18, 1.6, 8), mat(0x6a4a33), 0, 0.8, 0);
      for (const [r, h, y] of [[1.7, 2.2, 2.1], [1.35, 2, 3.3], [0.95, 1.7, 4.5]]) A.add(new THREE.ConeGeometry(r, h, 10), mat(0x34502f), 0, y, 0);
    });

    // lampadaire derrière le portail
    poser([-10, 22.9], (A) => {
      A.add(new THREE.CylinderGeometry(0.07, 0.11, 10.5, 8), acier, 0, 5.25, 0);
      A.box(1.1, 0.07, 0.07, 0.5, 10.5, 0, acier);
      A.box(0.6, 0.14, 0.28, 1.15, 10.45, 0, mat(0x55585a));
    });

    // voiture grise garée à droite, vue de profil
    poser([8, 23.8], (A) => {
      const gris = mat(0xb9bdc0), noir = mat(0x1d1d1f), vitre = mat(0x2b3338);
      A.box(4.1, 0.55, 1.75, 0, 0.65, 0, gris);
      A.box(2.3, 0.5, 1.65, 0.3, 1.17, 0, vitre);
      A.box(1.9, 0.08, 1.67, 0.4, 1.45, 0, gris);
      A.box(0.1, 0.5, 1.68, 0.35, 1.17, 0, gris);
      for (const x of [-1.35, 1.35]) for (const z of [-0.8, 0.8]) {
        A.add(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14), noir, x, 0.34, z, 0, Math.PI / 2);
        A.add(new THREE.CylinderGeometry(0.19, 0.19, 0.26, 10), acier, x, 0.34, z, 0, Math.PI / 2);
      }
    });
  },
};
