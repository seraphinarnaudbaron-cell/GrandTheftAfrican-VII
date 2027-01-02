// Habillage d'un bâtiment réel par-dessus ses murs génériques (rendu de Gaspard, inchangé) : soubassement, crépi au rez-de-chaussée, bardage bois à l'étage, fenêtres.
// Pur (aucune dépendance) : renvoie des rectangles { coins: 4 x [x,y,z], couleur }. Emprise 308 = maison à bardage bois de la photo 9 (454 D215), relevé de Hi, écart 15.
export function panneaux(pts, yMin, yMax, h) {
  const n = pts.length;
  let aire = 0; for (let i = 0; i < n; i++) { const [x, z] = pts[i], [x2, z2] = pts[(i + 1) % n]; aire += x * z2 - x2 * z; }
  const sens = aire >= 0 ? 1 : -1, haut = yMax + h - 0.05, rdc = Math.min(yMax + 3.1, haut), socle = yMax + 0.25, out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.2) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = uz * sens, nz = -ux * sens;   // normale sortante
    const rect = (s0, s1, y0, y1, e, couleur) => {
      const p = (s, y) => [a[0] + ux * s + nx * e, y, a[1] + uz * s + nz * e];
      out.push({ coins: [p(s0, y0), p(s1, y0), p(s1, y1), p(s0, y1)], couleur, normale: [nx, 0, nz] });
    };
    rect(0, L, yMin - 0.6, socle, 0.06, 0x8d877d);
    rect(0, L, socle, rdc, 0.06, 0xd8cfbd);
    if (haut > rdc) {
      rect(0, L, rdc, haut, 0.06, 0x8a5a34);
      for (let s = 0.35; s < L - 0.1; s += 0.35) rect(s, s + 0.04, rdc, haut, 0.07, 0x5a3a22);   // joints des planches
      rect(0, L, rdc - 0.1, rdc + 0.1, 0.09, 0x4a2f1c);
    }
    const nb = Math.floor((L - 0.6) / 2.6);
    for (let k = 0; k < nb; k++) {
      const c = (L * (k + 0.5)) / nb;
      for (const y of [socle + 0.7, rdc + 0.9]) {
        if (y + 1.25 > haut) continue;
        rect(c - 0.65, c + 0.65, y - 0.1, y + 1.25, 0.1, 0x6b4a30);
        rect(c - 0.52, c + 0.52, y, y + 1.15, 0.11, 0x2b3f52);
        rect(c - 0.03, c + 0.03, y, y + 1.15, 0.12, 0xe8e0cc);
      }
    }
  }
  return out;
}
