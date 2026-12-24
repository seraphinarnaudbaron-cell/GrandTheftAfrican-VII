// Eden (#439) : routines de vie quotidienne dans E2 (carte Vercors).
// Passe par l'API publique de Hugo (game.pedestrians.list()) et règle les champs de pause des piétons
// (state, idleKind, timer, speed, heading), comme le fait sa fonction interne pour les bancs. Aucun fichier de Hugo modifié.
// Pas de « sit » : aucun banc n'est dessiné à ces points, un piéton assis flotterait.
import { SPOTS_E2 } from "./spots-e2.js";

const KIND = { bench: "phone", chat: "chat", wait: "watch" };
const REACH = 3;     // m : un piéton qui passe à cette distance s'arrête
const EVERY = 0.5;   // s entre deux décisions
const COOLDOWN = 40; // s avant qu'un même piéton puisse s'arrêter de nouveau

export function createRoutines(game, spots = SPOTS_E2) {
  const slots = spots.map((s) => ({ ...s, ids: [] }));
  const last = new Map(); // id -> heure de début du dernier arrêt
  let stops = 0;
  let clock = 0, acc = 0;

  function update(dt) {
    clock += dt; acc += dt;
    if (acc < EVERY) return;
    acc = 0;
    const api = game.pedestrians;
    if (!api || !api.list) return;
    const peds = api.list();
    for (const s of slots) s.ids = s.ids.filter((id) => api.get(id)?.state === "idle");
    for (const [id] of last) if (!api.get(id)) last.delete(id);
    for (const p of peds) {
      if (p.state !== "walk" || p.crossing || p.via || p.bold) continue;
      if (clock - (last.get(p.id) ?? -Infinity) < COOLDOWN) continue;
      const s = slots.find((q) => q.ids.length < (q.kind === "chat" ? 2 : 1) && Math.hypot(p.x - q.x, p.z - q.z) <= REACH);
      if (!s) continue;
      const other = s.ids.length ? api.get(s.ids[0]) : null;
      p.state = "idle"; p.idleKind = KIND[s.kind]; p.speed = 0; p.timer = 10 + (p.id % 7) * 2;
      if (other) { // conversation : face à face, fin commune
        p.heading = Math.atan2(other.x - p.x, other.z - p.z);
        other.heading = Math.atan2(p.x - other.x, p.z - other.z);
        other.timer = p.timer;
      }
      s.ids.push(p.id); last.set(p.id, clock); stops++;
    }
  }
  return { update, slots, get stops() { return stops; } };
}

let routines = null;
export function init(game) {
  // Ces points n'ont de sens que sur la carte Vercors (terrain.real).
  routines = game.terrain?.real ? createRoutines(game) : null;
}
export function update(dt) { routines?.update(dt); }
export function dispose() { routines = null; }
