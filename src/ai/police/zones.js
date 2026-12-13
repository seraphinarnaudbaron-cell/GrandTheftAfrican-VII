// Zones interdites (base militaire, port militaire, aéroport, prison, laboratoire) : logique PURE.
// Le terrain d'Elsa ne les décrit pas encore : elles se déclarent avec game.police.addZone({...}).
// Une zone : { id, x, z, radius } (disque) ou { id, rect: { minX, maxX, minZ, maxZ } },
//   crime : id de crimes.js déclenché à l'entrée ; escalate : { after (s), crime } déclenché si on y reste.
// Exemple (espace aérien de la base : 2 étoiles, puis 4 si on y reste 10 s) :
//   police.addZone({ id: "base-air", x: 900, z: -400, radius: 600, crime: "restricted_airspace", escalate: { after: 10, crime: "restricted_zone" } })

export function createZoneWatcher(onCrime) {
  const zones = [];
  const state = new Map();   // id → { t, escalated }

  const inside = (z, p) => z.rect
    ? p.x >= z.rect.minX && p.x <= z.rect.maxX && p.z >= z.rect.minZ && p.z <= z.rect.maxZ
    : Math.hypot(p.x - z.x, p.z - z.z) <= z.radius;

  return {
    add(zone) {
      if (!zone || !zone.id || !zone.crime || !(zone.rect || Number.isFinite(zone.radius))) return false;
      zones.push(zone); return true;
    },
    remove(id) { const i = zones.findIndex(z => z.id === id); if (i >= 0) zones.splice(i, 1); state.delete(id); return i >= 0; },
    clear() { zones.length = 0; state.clear(); },
    // pos : { x, z } ; renvoie la liste des zones où se trouve le joueur
    update(dt, pos) {
      const here = [];
      if (!pos) return here;
      for (const z of zones) {
        let s = state.get(z.id);
        if (!inside(z, pos)) { if (s) state.delete(z.id); continue; }
        here.push(z.id);
        if (!s) { s = { t: 0, escalated: false }; state.set(z.id, s); onCrime(z.crime, pos, z); }
        s.t += dt;
        if (z.escalate && !s.escalated && s.t >= z.escalate.after) { s.escalated = true; onCrime(z.escalate.crime, pos, z); }
      }
      return here;
    },
    get list() { return zones.map(z => ({ ...z })); },
  };
}
