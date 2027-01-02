// Points de vue de yan : captures 150920, 150915 (allée Jean Prévost). Seul yan écrit ce fichier. Aucun import.
// Positions estimées à l'œil sur les deux photos. s = mètres devant, l = mètres à droite de l'axe (cap 273,5°).
const H = 273.5;
const cap = (s, l) => H + Math.atan2(l, s) * 180 / Math.PI;

export default {
  captures: ['150920', '150915'],
  construire(P) {
    const h = '150920';
    // Repère local commun : origine à la prise de vue, x à droite, -z devant ; y suit le terrain.
    P.objet(h, H, 0.01, (A, S, { mat }) => {
      const y0 = P.pos(h, H, 0.01)[1];
      const sol = (s, l) => P.pos(h, cap(s, l), Math.hypot(s, l))[1] - y0;
      const beton = mat(0xb4ada0), bord = mat(0xcbc5b8), fonte = mat(0x4a4845);
      // Trottoir et ses deux bordures, à droite de la chaussée
      for (let s = 1; s < 34; s += 1) {
        const pente = Math.atan2(sol(s + 0.5, 3.4) - sol(s - 0.5, 3.4), 1);
        const pose = (l, larg, haut, m) => A.add(new P.THREE.BoxGeometry(larg, haut, 1.02), m, l, sol(s, l) + 0.02, -s, 0, pente);
        pose(3.4, 1.2, 0.08, beton); pose(2.75, 0.14, 0.18, bord); pose(4.05, 0.1, 0.14, bord);
      }
      // Plaque au sol sur le trottoir
      A.add(new P.THREE.CylinderGeometry(0.32, 0.32, 0.04, 12), fonte, 3.4, sol(6, 3.4) + 0.09, -6);
      // Herbes hautes des deux talus (tirage fixe, sans hasard)
      const verts = [mat(0x6f8a38), mat(0x8a9a45), mat(0xa8a05c)];
      const alea = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
      for (let i = 0; i < 700; i++) {
        const gauche = i % 2 === 0;
        const s = 1 + alea(i, 1) * 24, l = gauche ? -(3 + alea(i, 2) * 4) : 4.3 + alea(i, 2) * 6;
        const ht = 0.25 + alea(i, 3) * 0.35;
        A.add(new P.THREE.ConeGeometry(0.09, ht, 3), verts[i % 3], l, sol(s, l) + ht / 2, -s, alea(i, 4) * 6, 0, (alea(i, 5) - 0.5) * 0.5);
      }
    });
    // Utilitaire gris à galerie, vu de l'arrière
    P.objet(h, cap(16, 1.5), Math.hypot(16, 1.5), (A, S, { mat, VITRE }) => {
      const gris = mat(0xb9bbb8), noir = mat(0x1b1c1e), feu = mat(0xa3261f);
      A.box(1.9, 0.75, 4.6, 0, 0.8, 0, gris);
      A.box(1.82, 0.7, 3.2, 0, 1.52, -0.4, gris);
      A.box(1.5, 0.45, 0.05, 0, 1.58, 1.22, VITRE);
      for (const x of [-0.92, 0.92]) A.box(0.03, 0.42, 2.6, x, 1.58, -0.3, VITRE);
      for (const x of [-0.88, 0.88]) {
        A.box(0.12, 0.38, 0.05, x, 0.98, 2.32, feu);
        for (const z of [-1.5, 1.5]) A.add(new P.THREE.CylinderGeometry(0.34, 0.34, 0.24, 10), noir, x, 0.34, z, 0, 0, Math.PI / 2);
      }
      A.box(1.9, 0.22, 0.12, 0, 0.55, 2.32, noir);
      A.box(0.52, 0.12, 0.03, 0, 0.85, 2.32, mat(0xeeeeea));
      for (const x of [-0.7, 0.7]) A.box(0.05, 0.05, 2.8, x, 2.05, -0.4, noir);
      for (let z = -1.7; z <= 0.9; z += 0.4) A.box(1.45, 0.04, 0.05, 0, 2.06, z, noir);
    }, (H - cap(16, 1.5)) * -Math.PI / 180);
    // Poteau électrique avec lampe ; les fils partent vers le haut à gauche
    P.objet(h, 273.8, 36, (A, S, { mat }) => {
      const gris = mat(0x8d8a83), noir = mat(0x222222);
      A.add(new P.THREE.CylinderGeometry(0.09, 0.15, 8, 8), gris, 0, 4, 0);
      A.box(0.9, 0.08, 0.08, -0.45, 7.7, 0, gris);
      A.box(0.4, 0.16, 0.22, -0.95, 7.65, 0, mat(0xd8d8d2));
      for (const y of [6.6, 7.1, 7.6]) A.add(new P.THREE.BoxGeometry(14, 0.03, 0.03), noir, -7, y + 0.6, 4, 0.5, 0, -0.09);
    });
    // Muret de pierre au loin, à gauche
    P.objet(h, 278, 40, (A, S, { mat }) => {
      for (let i = 0; i < 22; i++) {
        const t = [0x9a958a, 0x87837a, 0xa9a396][i % 3];
        A.box(0.75, 0.45 + (i % 4) * 0.06, 0.5, -4 + (i % 8) * 1.0 + (i % 3) * 0.1, 0.25 + Math.floor(i / 8) * 0.45, 0, mat(t));
      }
    });
  },
};
