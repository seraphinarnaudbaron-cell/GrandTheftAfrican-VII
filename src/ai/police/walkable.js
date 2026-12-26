// Praticabilité pour les agents à pied (Jules) : game.navigation (Cy) ET aucun mur de game.city à cet endroit.
// Constaté sur le Vercors le 2026-12-25 : navigation.isWalkable ne voit pas les murs (chapelets de boîtes de 1,2 m),
// donc le A* de Max croyait la ligne droite libre. Grille de 8 m reconstruite si la liste des boîtes change.
const CELL = 8;
const GROW = 0.25;   // m : sans cette marge, un mur d'environ 1 m passe entre deux points de la grille du A*

export function createWalkability(game) {
  let grid = null, source = null, size = -1;
  function solidAt(x, z) {
    const list = game.city?.getColliders?.();
    if (!list) return false;
    if (list !== source || list.length !== size) {
      source = list; size = list.length; grid = new Map();
      for (const c of list) {
        if (c.maxY - c.minY < 1) continue;                      // bordures et dalles : on les enjambe
        for (let i = Math.floor((c.minX - GROW) / CELL); i <= Math.floor((c.maxX + GROW) / CELL); i++)
          for (let j = Math.floor((c.minZ - GROW) / CELL); j <= Math.floor((c.maxZ + GROW) / CELL); j++) {
            const k = `${i},${j}`;
            if (grid.has(k)) grid.get(k).push(c); else grid.set(k, [c]);
          }
      }
    }
    return !!grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`)?.some(c => x > c.minX - GROW && x < c.maxX + GROW && z > c.minZ - GROW && z < c.maxZ + GROW);
  }
  const isWalkable = (x, z) => game.navigation.isWalkable(x, z) && !solidAt(x, z);
  // Forme attendue par createContournement : un objet avec `navigation` (absente tant que le module n'est pas chargé).
  return { get navigation() { return game.navigation?.isWalkable ? { isWalkable } : null; } };
}
