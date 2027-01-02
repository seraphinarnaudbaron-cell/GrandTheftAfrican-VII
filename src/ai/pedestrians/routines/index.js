// Eden (#439, #786) : routines de vie quotidienne dans E2, C4b et D3 (carte Vercors).
// Passe par l'API publique de Hugo (list, pause, addDensityArea). Seuls heading et timer d'une conversation sont réglés ici.
// Pas de « sit » : aucun banc n'est dessiné à ces points, un piéton assis flotterait.
import { SPOTS_E2 } from "./spots-e2.js";
import { SPOTS_CENTRE } from "./spots-centre.js";

const KIND = { bench: "phone", chat: "chat", wait: "watch" };
const REACH = 6;     // m : un piéton qui passe à cette distance s'arrête
const EVERY = 0.5;   // s entre deux décisions
const VILLAGE = { minX: 400, maxX: 800, minZ: -800, maxZ: -400, density: 0.4 }; // E2 ; API de Hugo (#631), 0,3 à 0,5 conseillé
const CENTRE = { minX: -200, maxX: 400, minZ: -400, maxZ: 200, density: 0.4 }; // C4b et D3
const COOLDOWN = 40; // s avant qu'un même piéton puisse s'arrêter de nouveau

export function createRoutines(game, spots = [...SPOTS_E2, ...SPOTS_CENTRE]) {
  const slots = spots.map((s) => ({ ...s, ids: [] }));
  const last = new Map(); // id -> heure de début du dernier arrêt
  let stops = 0;
  let clock = 0, acc = 0;

  let snapped = false;
  // Ramène chaque point sur le trottoir du réseau de Hugo, là où les piétons passent vraiment.
  function snap(net) {
    if (snapped || !net?.nearestEdge) return;
    snapped = true;
    for (const s of slots) {
      const h = net.nearestEdge(s.x, s.z, 40);
      if (!h) continue;
      const e = h.edge, side = Math.sign((s.z - e.az) * e.ux - (s.x - e.ax) * e.uz) || 1;
      const q = net.pointOn(e, h.t, side, 1);
      s.x = q.x; s.z = q.z;
    }
  }

  function update(dt) {
    clock += dt; acc += dt;
    if (acc < EVERY) return;
    acc = 0;
    const api = game.pedestrians;
    if (!api || !api.list) return;
    snap(api.network);
    const peds = api.list();
    for (const s of slots) s.ids = s.ids.filter((id) => api.get(id)?.state === "idle");
    for (const [id] of last) if (!api.get(id)) last.delete(id);
    for (const p of peds) {
      if (p.state !== "walk" || p.crossing || p.via || p.bold) continue;
      if (clock - (last.get(p.id) ?? -Infinity) < COOLDOWN) continue;
      const s = slots.find((q) => q.ids.length < (q.kind === "chat" ? 2 : 1) && Math.hypot(p.x - q.x, p.z - q.z) <= REACH);
      if (!s) continue;
      const other = s.ids.length ? api.get(s.ids[0]) : null;
      const dur = 10 + (p.id % 7) * 2;
      if (api.pause) { if (!api.pause(p.id, KIND[s.kind], dur)) continue; }
      else { p.state = "idle"; p.idleKind = KIND[s.kind]; p.speed = 0; p.timer = dur; }
      if (other) { // conversation : face à face, fin commune
        p.heading = Math.atan2(other.x - p.x, other.z - p.z);
        other.heading = Math.atan2(p.x - other.x, p.z - other.z);
        other.timer = p.timer; // fin commune
      }
      s.ids.push(p.id); last.set(p.id, clock); stops++;
    }
  }
  return { update, slots, get stops() { return stops; } };
}

let routines = null, removeArea = null;
export function init(game) {
  // Ces points n'ont de sens que sur la carte Vercors (terrain.real).
  routines = game.terrain?.real ? createRoutines(game) : null;
  if (routines) {
    const off = [VILLAGE, CENTRE].map((a) => game.pedestrians?.addDensityArea?.(a));
    removeArea = () => off.forEach((f) => f?.());
  }
}
export function update(dt) { routines?.update(dt); }
export function dispose() { removeArea?.(); removeArea = null; routines = null; }
export function getStops() { return routines?.stops ?? 0; }
