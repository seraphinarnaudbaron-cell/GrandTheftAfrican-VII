// Zones d'achat : dit quand le personnage actif est devant une boutique (POI de la ville, kind = id de boutique).
// Aucune interface ici : le menu d'achat écoute economy:shop-enter / economy:shop-exit.
export const ZONE = {
  footRadius: 2.5,      // à pied, autour du point sur le trottoir (m)
  vehicleRadius: 8,     // au volant, depuis la chaussée (atelier)
  exitMargin: 1.5,      // on sort un peu plus loin qu'on entre : pas de clignotement au bord
  driveIn: ["garage-mods"], // boutiques où l'on entre en véhicule ; les autres à pied
};

export function createProximity(shopIds) {
  let points = null;    // POI mis en cache dès que la ville en donne
  let current = null;   // { characterId, shopId, x, z }

  function load(game) {
    const found = [];
    for (const shopId of shopIds) for (const p of game.city?.getPOIs?.(shopId) ?? []) found.push({ shopId, x: p.x, z: p.z });
    if (found.length) points = found;
  }

  /** Renvoie { left, entered } quand la zone change, sinon null (aucune allocation dans ce cas). */
  function update(game) {
    if (!points) load(game);
    const player = game.player;
    const characterId = game.state.get("activeCharacter") || "michael";
    let next = null;
    if (points && player?.position && (player.status ?? "alive") === "alive") {
      const driving = game.vehicles?.vehicleOf?.(characterId) !== undefined;
      const radius = driving ? ZONE.vehicleRadius : ZONE.footRadius;
      const { x, z } = player.position;
      let best = Infinity;
      for (const p of points) {
        if (ZONE.driveIn.includes(p.shopId) !== driving) continue;
        const same = current && current.characterId === characterId && current.x === p.x && current.z === p.z;
        const limit = same ? radius + ZONE.exitMargin : radius;
        const d = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d <= limit * limit && d < best) { best = d; next = p; }
      }
    }
    if (current && next && current.characterId === characterId && current.x === next.x && current.z === next.z) return null;
    if (!current && !next) return null;
    const left = current;
    current = next ? { characterId, shopId: next.shopId, x: next.x, z: next.z } : null;
    return { left, entered: current };
  }

  return { update, current: () => current, reset() { points = null; current = null; } };
}
