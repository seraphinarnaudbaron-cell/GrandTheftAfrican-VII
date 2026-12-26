// Module « combat-pnj » (Luc, #421). API : game.gangs. Un territoire est posé à ~120 m du point de départ ;
// avec ?gangs=1 il est posé à 25 m du joueur et déjà hostile (scénario de démonstration).
import { createGangs } from "./gang.js";
import { WEAPONS } from "../../combat/data/weapons.js";

let game = null, gangs = null, unsub = [], placed = false;
const handles = new Map();
const demo = typeof location !== "undefined" && new URLSearchParams(location.search).get("gangs") === "1";

export function init(g) {
  game = g; gangs = createGangs(g); placed = false; g.gangs = gangs;
  unsub = [g.on("weapon:fire", (d = {}) => { if (d.byPlayer) gangs.onShot(d.position); }),
    g.on("gang:shot", ({ id }) => handles.get(id)?.kick?.())];
}
function place() {
  const p = game.player?.position;
  if (!p || !game.terrain?.ready) return;
  const dists = demo ? [22, 30, 40, 55] : [120, 150];
  // d'abord un point praticable avec un abri face au joueur ; à défaut, le premier point praticable
  let fallback = null, centre = null;
  for (const dist of dists) for (let i = 0; i < 16 && !centre; i++) {
    const a = (i / 16) * Math.PI * 2, c = { x: p.x + Math.sin(a) * dist, z: p.z + Math.cos(a) * dist };
    if (game.navigation?.isWalkable && !game.navigation.isWalkable(c.x, c.z)) continue;
    fallback ??= c;
    if (!demo || gangs.hasCover(c, { x: p.x, y: p.y ?? 0, z: p.z })) centre = c;
  }
  if (!(centre ??= fallback)) return;
  const gang = gangs.spawnGang({ center: centre, size: 4 });
  if (demo) gangs.provoke(gang.id);
  placed = true;
}
export function fixedUpdate(dt) { if (!gangs) return; if (!placed) place(); gangs.update(dt); }

export function lateUpdate() {
  const chars = game?.characters; if (!chars?.createPed) return;
  const seen = new Set();
  for (const m of gangs.list()) {
    seen.add(m.id);
    let h = handles.get(m.id);
    if (!h) {
      h = chars.createPed({ colors: { shirt: 0x7a2fa0 }, castShadow: false });
      h.setWeapon(WEAPONS[m.weaponId].slot, m.weaponId); h.root.name = m.id; handles.set(m.id, h);
    }
    const running = m.state === "move" || m.state === "flee" || (m.state === "advance" && Math.hypot(m.x - (h.lx ?? m.x), m.z - (h.lz ?? m.z)) > 0);
    h.lx = m.x; h.lz = m.z;
    h.syncPed({ x: m.x, y: m.y, z: m.z, heading: m.heading, speed: running ? 4.2 : 0, state: m.state === "dead" ? "dead" : running ? "flee" : "idle" });
    h.setAim(m.state === "peek" || m.state === "advance");
  }
  for (const [id, h] of handles) if (!seen.has(id)) { chars.remove(h); handles.delete(id); }
}
export function dispose() {
  unsub.forEach((f) => f?.()); unsub = [];
  for (const h of handles.values()) game?.characters?.remove(h); handles.clear();
  gangs?.dispose(); if (game) delete game.gangs; game = gangs = null;
}
export default { init, fixedUpdate, lateUpdate, dispose };
