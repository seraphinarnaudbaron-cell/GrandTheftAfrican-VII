// Points de vue de yu : captures 150944, 150949. Seul yu écrit ce fichier. Aucun import. Mode d’emploi : claude/vercors-points.md
// All. Jean Prévost : muret en gros blocs de pierre, herbes hautes, sapins, poteaux et câbles.
const H = '150944';
// muret, en (cap, distance) depuis le point de vue
const MUR = [[115, 13.5], [125, 12.25], [135, 11.75], [145, 11.25], [155, 11.25], [165, 11.75], [175, 12.5], [185, 13.75], [195, 16], [205, 20], [215, 27.25], [225, 45]];
// touffes d’herbe hors chaussée (positions calculées avec le réseau routier du jeu)
const HERBE = [[150,3],[226,8.9],[212,4.9],[202,5.3],[215,5.6],[198,4.1],[218,7.7],[195,4.8],[144,3.2],[139,2.6],[198,4.7],[148,3.2],[135,3.1],[204,3.9],[149,2.7],[127,3],[182,3],[193,3.8],[143,3.2],[207,5.5],[129,3.5],[202,5.3],[202,4.1],[195,3.5],[284,7.7],[120,3],[155,3.4],[214,7.8],[219,8.4],[133,3.2],[211,7.6],[205,6.4],[149,3.3],[195,4.7],[184,3],[177,3.3],[120,4.1],[143,3.2],[213,8.1],[224,8.2],[197,3.5],[216,7.7],[206,6.1],[181,3.6],[284,7.8],[223,7.1],[201,4.8],[199,3.6],[202,4.9],[202,4.8],[186,4.4],[220,8.6],[224,7.4],[186,4.2],[210,6.3],[174,3.8],[125,4],[186,4.4],[208,4.5],[205,5.7],[201,4.4],[193,3.6],[159,3.1],[181,4.1],[206,5.2],[174,3.7],[212,6.8],[182,2.9],[202,4.1],[183,4],[221,7.7],[198,3.5],[124,3.5],[126,3.7],[167,3.3],[208,6],[209,5],[221,6.4],[217,7.3],[192,4.8],[225,7.9],[179,2.7],[185,3.7],[220,7],[192,4.1],[211,6.4],[215,6.7],[197,5.4],[224,8.1],[215,5.3],[202,5],[154,3.6],[202,4],[281,8.8],[215,8.3],[155,2.8],[190,4.4],[210,4.8],[188,3.9],[178,3.9],[220,8.4],[204,4.2],[180,3.7],[172,3.9],[181,3.5],[193,3.6],[131,3.4],[148,2.6],[218,6.9],[127,3.1],[193,4.1],[217,8.9],[162,3.6],[138,3.1],[184,4.3],[202,5.8],[189,4.5],[209,6],[174,3.7],[282,8.8],[214,5.1],[160,2.7],[167,3.5],[204,6.2],[215,8.4],[205,5.2],[189,3.8],[169,3.1],[224,7.9],[133,3.5],[175,2.6],[191,4.8],[213,5.1],[221,8.9],[214,6.7],[122,3.1],[189,4.2],[217,8.1],[191,4.7],[212,7.6],[172,3.9],[209,5],[223,7],[176,3],[130,2.7],[174,2.8],[161,3.1],[228,8.9],[130,3.1],[134,2.8],[133,3.2],[192,4.1],[205,5],[184,4.4],[178,3.5],[196,3.6]];
// suite de nombres pseudo-aléatoires fixe : le décor est le même à chaque lancement
const hasard = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

export default {
  captures: ['150944', '150949'],
  construire(P) {
    const sol0 = P.pos(H, 172, 0)[1];
    P.objet(H, 172, 0, (A, S, { THREE, mat, cable }) => {
      // repère local : x à droite, z vers l’appareil (cap 172)
      const loc = (cap, d, haut = 0) => {
        const a = (cap - 172) * Math.PI / 180;
        return [d * Math.sin(a), P.pos(H, cap, d)[1] - sol0 + haut, -d * Math.cos(a)];
      };
      let n = 0;
      // muret : trois rangs de blocs qui suivent le terrain
      const pierres = [mat(0xc4c0b4), mat(0xaaa699), mat(0xd3cdbf)];
      for (let i = 0; i + 1 < MUR.length; i++) {
        const a = loc(...MUR[i]), b = loc(...MUR[i + 1]);
        const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx);
        for (let rang = 0; rang < 3; rang++) {
          for (let s = rang % 2 ? 0.35 : 0; s < L; s += 0.75) {
            const t = Math.min(s / L, 1), x = a[0] + dx * t, z = a[2] + dz * t;
            const cap = 172 + Math.atan2(x, -z) * 180 / Math.PI;
            const y = P.pos(H, cap, Math.hypot(x, z))[1] - sol0;
            n++;
            A.box(0.68 + hasard(n) * 0.12, 0.34 + hasard(n + 7) * 0.08, 0.5, x, y + 0.18 + rang * 0.38, z, pierres[n % 3], ry + (hasard(n + 3) - 0.5) * 0.12);
          }
        }
      }
      // herbes hautes au premier plan
      const herbes = [mat(0x6f8a35), mat(0x8a9a48), mat(0xa9a45c)];
      HERBE.forEach(([cap, d], i) => {
        const [x, y, z] = loc(cap, d);
        for (let k = 0; k < 2; k++) {
          const g = i * 2 + k, h = 0.25 + hasard(g + 31) * 0.4;
          A.add(new THREE.ConeGeometry(0.035, h, 3), herbes[g % 3], x + (hasard(g + 41) - 0.5) * 0.3, y + h / 2, z + (hasard(g + 43) - 0.5) * 0.3, hasard(g) * 6.28, (hasard(g + 1) - 0.5) * 0.4, (hasard(g + 2) - 0.5) * 0.4);
        }
      });
      // sapins derrière le muret
      const tronc = mat(0x4a3526), vert = [mat(0x24402a), mat(0x2f4f30)];
      [[128, 17, 6], [146, 15, 7], [158, 18, 8], [176, 16, 5.5], [190, 19, 7]].forEach(([cap, d, h], i) => {
        const [x, y, z] = loc(cap, d);
        A.add(new THREE.CylinderGeometry(0.14, 0.18, 1.2, 6), tronc, x, y + 0.6, z);
        for (let k = 0; k < 4; k++) A.add(new THREE.ConeGeometry(h * (0.24 - k * 0.04), h * 0.34, 8), vert[i % 2], x, y + h * (0.27 + k * 0.2), z);
      });
      // poteaux en bois et câbles (photo 150949)
      const hautPoteau = 8, tetes = [[200, 17.5], [230, 22], [241, 40]].map(([cap, d]) => {
        const [x, y, z] = loc(cap, d);
        A.add(new THREE.CylinderGeometry(0.09, 0.13, hautPoteau, 7), mat(0x6b5138), x, y + hautPoteau / 2, z);
        A.box(0.9, 0.07, 0.07, x, y + hautPoteau - 0.25, z, mat(0x444444));
        return [x, y + hautPoteau - 0.2, z];
      });
      for (let i = 0; i + 1 < tetes.length; i++) {
        for (const e of [-0.35, 0.35]) cable(A, [tetes[i][0] + e, tetes[i][1], tetes[i][2]], [tetes[i + 1][0] + e, tetes[i + 1][1], tetes[i + 1][2]]);
      }
    });
  },
};
