// Inès (#335, #433) : limitations de vitesse réelles du Vercors, appliquées au réseau du trafic sans modifier son code.
// Source : « 30 » peint sur la D531 devant le Spar (images/3-google.png, P3, juin 2025 ; référence seulement).
// L'étendue exacte de la zone 30 n'est pas connue : seules les arêtes à double sens à moins de RAYON m du point sont limitées.
export const ZONES_30 = [{ nom: "D531 devant le Spar", x: 89, z: -220, rayon: 10 }];
export const V30 = 30 / 3.6;

const distance = (e, x, z) => {
  const dx = e.bx - e.ax, dz = e.bz - e.az, t = Math.max(0, Math.min(1, ((x - e.ax) * dx + (z - e.az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(e.ax + t * dx - x, e.az + t * dz - z);
};

/** Limite les arêtes du réseau `net` (et leurs segments). Renvoie les ids limités. */
export function appliquerZones30(net) {
  const ids = [];
  for (const e of net.edges.values()) {
    if (e.oneway || e.speed <= V30 || !ZONES_30.some((z) => distance(e, z.x, z.z) <= z.rayon)) continue;
    e.speed = V30; ids.push(e.id);
    for (const dir of [1, -1]) for (let lane = 0; lane < Math.max(1, e.lanes ?? 1); lane++) net.segment(e.id, dir, lane).speed = V30;
  }
  return ids;
}

let game = null, fait = null;
export function init(g) { game = g; fait = null; }
export function update() {
  const net = game?.traffic?.network;
  if (!net || net === fait || !game.terrain?.real) return;
  fait = net; appliquerZones30(net);
}
