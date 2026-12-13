// Blocs de secours : même grille que celle d'Elsa (pas 100 m, demi-côté 400 m,
// rues de 10 m + trottoir de 3 m). Utilisés seulement si le terrain n'est pas
// disponible (banc d'essai, tests). En jeu, on prend `terrain.getBlocks()`.

export function fallbackBlocks({ spacing = 100, half = 400, roadWidth = 10, sidewalk = 3, y = 4, core = 250 } = {}) {
  const coords = [];
  for (let c = -half; c <= half; c += spacing) coords.push(c);
  const margin = roadWidth / 2 + sidewalk;
  const blocks = [];
  for (let i = 0; i + 1 < coords.length; i++) {
    for (let j = 0; j + 1 < coords.length; j++) {
      const minX = coords[i] + margin, maxX = coords[i + 1] - margin;
      const minZ = coords[j] + margin, maxZ = coords[j + 1] - margin;
      const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
      blocks.push({
        id: blocks.length, minX, maxX, minZ, maxZ, cx, cz, y,
        district: Math.max(Math.abs(cx), Math.abs(cz)) < core ? "downtown" : "residential",
      });
    }
  }
  return blocks;
}
