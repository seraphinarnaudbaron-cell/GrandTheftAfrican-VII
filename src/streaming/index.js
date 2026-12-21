// Module « streaming » (Tom, D1, décision 0017 PROPOSÉ : claude/decisions/0017-streaming-du-monde.md).
//
// Ce que mesure la décision : le jeu reste sur l'écran de chargement jusqu'à `terrain.ready`, c'est-à-dire jusqu'à ce que TOUTES les
// tâches du constructeur de terrain d'Elsa soient faites (144 chunks, 12 lots de routes, 96 tâches d'eau = 252 tâches, ≈ 1,4 s de calcul
// sous Node) ; or le terrain n'avance que d'une tâche (≤ 8 ms) par image (`src/world/terrain/index.js`, update). Le temps de chargement
// dépend donc du NOMBRE D'IMAGES, pas du travail. Ce module n'ajoute rien à construire : il PACE mieux le travail existant.
//
// 1. Accélération du chargement (« boost ») : tant que `terrain.ready` est faux, chaque image fait avancer le constructeur public
//    `game.terrain.mesh.step(0)` (une tâche) pendant `boostMs` ms, plus la part normale du terrain. Le constructeur travaille déjà du plus
//    proche du joueur au plus lointain (`setFocus`). Le boost S'ARRÊTE à 2 tâches de la fin : `terrain.update` (Elsa) ne signale `terrain:ready`
//    que s'il termine lui-même (`if (builder.done) return` avant `finishIfDone`) ; finir à sa place laisserait `terrain.ready` faux pour toujours.
// 2. État du chargement : `game.streaming.status()` agrège terrain (progression, couronne autour du joueur), zones (Ben) et imports (Zinedine) ;
//    événements `streaming:ring-ready` (la couronne de `ringM` m autour du joueur est construite) et `streaming:ready` (terrain + zones prêts).
// 3. Aucune cellule n'est DÉCHARGÉE : mesuré, le terrain pèse ≈ 11,5 Mo de géométrie et le brouillard s'étend à 1 354 m sur une carte de 2 400 m ;
//    décharger ne gagnerait presque rien (voir la décision). `cells.js` fournit la grille et l'hystérésis pour le jour où une mesure sur GPU réel
//    montrera un besoin.
//
// N'écrit dans aucun module des autres : il LIT `game.terrain`, `game.zones`, `game.zinedine` et appelle `game.terrain.mesh.step`.
import { cellsWithin, cellKey } from "./cells.js";

export const CONFIG = Object.freeze({ boostMs: 40, ringM: 400, leaveTasks: 2, enabled: true });

let game = null, cfg = { ...CONFIG }, offs = [];
let st = null;

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
const fresh = () => ({ boostFrames: 0, boostTasks: 0, boostMs: 0, firstBoostAt: null, total: 0, ringReady: false, ringAt: null, ready: false, readyAt: null, terrainReadyAt: null, zonesReady: false, zonesAt: null, t0: now(), frames: 0, framesAtTerrainReady: null });

/** Couronne : toutes les cellules de `ringM` m autour de (x, z) sont-elles des chunks construits du terrain ? */
export function ringComplete(terrain, x, z, ringM) {
  const mesh = terrain?.mesh;
  if (!mesh?.ground || !terrain.map) return terrain?.ready === true;
  const map = terrain.map, built = new Set(mesh.ground.children.map((m) => m.userData?.chunk ? cellKey(m.userData.chunk.cx, m.userData.chunk.cz) : ""));
  return cellsWithin(x, z, ringM, map.half, map.chunkSize).every((c) => built.has(c.key));
}

function focus() {
  const p = game?.player?.position;
  if (p && Number.isFinite(p.x)) return { x: p.x, z: p.z };
  const s = game?.terrain?.getSpawnPoints?.().player;
  return s ? { x: s.x, z: s.z } : { x: 0, z: 0 };
}

/** Fait avancer le terrain pendant le chargement. Renvoie le nombre de tâches faites. */
export function boost(terrain, { budgetMs = cfg.boostMs, leaveTasks = cfg.leaveTasks, clock = now } = {}) {
  const mesh = terrain?.mesh;
  if (!mesh || typeof mesh.step !== "function" || mesh.done || terrain.ready) return 0;
  const t0 = clock();
  let n = 0;
  while (clock() - t0 < budgetMs && !mesh.done) {
    // Ne finit jamais le constructeur : le reste revient à terrain.update, qui émet `terrain:ready`.
    if (st.total > 0 && st.total * (1 - mesh.progress) <= leaveTasks + 0.5) break;
    const p0 = mesh.progress;
    mesh.step(0);   // budget 0 = exactement une tâche (la boucle de step s'arrête après la première)
    n++;
    // total de tâches déduit de la progression d'UNE tâche (progress = count / total)
    if (st.total === 0 && mesh.progress > p0) st.total = Math.round(1 / (mesh.progress - p0));
  }
  return n;
}

export function status() {
  const t = game?.terrain;
  return {
    enabled: cfg.enabled, boost: { frames: st.boostFrames, tasks: st.boostTasks, ms: +st.boostMs.toFixed(1), total: st.total },
    terrain: { ready: !!t?.ready, progress: +(t?.progress ?? 0).toFixed(3), ringReady: st.ringReady, readyAt_ms: st.terrainReadyAt, framesAtReady: st.framesAtTerrainReady },
    zones: { ready: st.zonesReady, readyAt_ms: st.zonesAt },
    ready: st.ready, readyAt_ms: st.readyAt, ringM: cfg.ringM, frames: st.frames,
  };
}

export function init(g, opts = {}) {
  game = g; cfg = { ...CONFIG, ...opts }; st = fresh(); offs = [];
  const on = (name, fn) => { const off = game.on?.(name, fn); if (typeof off === "function") offs.push(off); };
  on("terrain:ready", () => { st.terrainReadyAt = Math.round(now() - st.t0); st.framesAtTerrainReady = st.frames; check(); });
  game.streaming = { status, config: () => ({ ...cfg }), ringComplete: (r = cfg.ringM) => { const f = focus(); return ringComplete(game.terrain, f.x, f.z, r); }, whenReady: () => new Promise((res) => { if (st.ready) res(status()); else on("streaming:ready", () => res(status())); }) };
  // Zones (Ben) : `whenReady` couvre les props, les bâtiments importés, les arbres importés et le mobilier ; absent : on n'attend rien.
  const zr = game.zones?.whenReady?.();
  if (zr?.then) zr.then(() => { st.zonesReady = true; st.zonesAt = Math.round(now() - st.t0); check(); }); else { st.zonesReady = true; st.zonesAt = 0; }
  if (game.terrain?.ready) { st.terrainReadyAt = 0; st.framesAtTerrainReady = 0; }
  check();
}

function check() {
  if (!st || !game) return;
  if (!st.ringReady) {
    const f = focus();
    if (ringComplete(game.terrain, f.x, f.z, cfg.ringM)) { st.ringReady = true; st.ringAt = Math.round(now() - st.t0); game.emit?.("streaming:ring-ready", { ringM: cfg.ringM, at_ms: st.ringAt }); }
  }
  if (!st.ready && game.terrain?.ready && st.zonesReady) { st.ready = true; st.readyAt = Math.round(now() - st.t0); game.emit?.("streaming:ready", status()); }
}

export function update() {
  if (!game || !st) return;
  st.frames++;
  if (!cfg.enabled || game.terrain?.ready) { if (!st.ready) check(); return; }
  const t0 = now();
  const n = boost(game.terrain, { budgetMs: cfg.boostMs, leaveTasks: cfg.leaveTasks });
  if (n > 0) { st.boostFrames++; st.boostTasks += n; st.boostMs += now() - t0; if (st.firstBoostAt === null) st.firstBoostAt = Math.round(t0 - st.t0); }
  check();
}

export function dispose() {
  while (offs.length) offs.pop()();
  if (game?.streaming) delete game.streaming;
  game = null; st = null;
}

export default { init, update, dispose, status, boost, ringComplete };
