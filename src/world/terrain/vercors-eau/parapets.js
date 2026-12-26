// Boîtes de collision des parapets des ponts du Vercors (Soren). Module PUR. La physique (Nils) ne connaît que des boîtes alignées sur
// les axes : un parapet en biais devient une chaîne de petits blocs carrés. Format attendu par `colliders.js` : {minX,maxX,minY,maxY,minZ,maxZ}.
// Branchement : `claude/reports/soren/patch-nils-parapets.patch` lit `game.vercorsEau.parapets`.

const DEMI = 0.15, PAS = 0.3; // demi-côté d'un bloc et espacement (m) : les blocs se touchent ou se chevauchent dans toutes les directions
const LIBRE = 1.2; // m : pas de bloc si une AUTRE route passe à moins de cette distance (carrefour au bout d'un pont)

/** Hauteur du garde-corps selon le modèle posé (mêmes valeurs que `collisions()` de Wi : passerelle, pierre, routier). */
const garde = (br) => (!br.carrossable ? 1.09 : br.length <= 12 ? 0.92 : 0.8);

function distance(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

/** Blocs des deux parapets de chaque pont. `deckAt` = hauteur du tablier ; `routes` = tous les tronçons (pour laisser les carrefours libres). */
export function buildParapets(bridges, routes, deckAt) {
  const boxes = [];
  for (const br of bridges) {
    const off = br.width / 2 + (br.carrossable ? 0.15 : 0.05);
    const proches = routes.filter((r, i) => i !== br.route && r.pts.some(([x, z]) => Math.hypot(x - br.a.x, z - br.a.z) < br.length + 40));
    for (let s = 0; s + 1 < br.pts.length; s++) {
      const [ax, az] = br.pts[s], [bx, bz] = br.pts[s + 1], l = Math.hypot(bx - ax, bz - az);
      if (l < 0.3) continue;
      const ux = (bx - ax) / l, uz = (bz - az) / l, n = Math.ceil(l / PAS);
      for (const cote of [-1, 1]) for (let u = 0; u <= n; u++) {
        const d = (l * u) / n, x = ax + ux * d - uz * off * cote, z = az + uz * d + ux * off * cote;
        if (proches.some((r) => r.pts.some((p, i) => i && distance(x, z, r.pts[i - 1][0], r.pts[i - 1][1], p[0], p[1]) < LIBRE))) continue;
        const y = deckAt(ax + ux * d, az + uz * d);
        if (y === null) continue;
        boxes.push({ minX: x - DEMI, maxX: x + DEMI, minY: y - 0.1, maxY: y + garde(br), minZ: z - DEMI, maxZ: z + DEMI });
      }
    }
  }
  return boxes;
}
