// Contournement des obstacles par les agents à pied (Max, mission « Police : poursuite et barrages »).
// Utilise le A* de Cy (game.navigation, #420). Sans effet tant que officers.js ne l'appelle pas, ou sans game.navigation.
import { createPathSearch } from "../../navigation/path.js";

const DEF = {
  clearance: 0.5,   // m : marge autour des murs (rayon de la capsule : 0,35 m)
  maxDist: 60,      // m : au-delà, pas de recherche
  budget: 40,       // nœuds A* par appel et par agent
  replanMove: 6,    // m : le joueur s'est déplacé, on recalcule
  reach: 0.8,       // m : point de passage atteint
  maxTime: 30,      // s : au-delà, l'agent n'est plus considéré « en route »
  retry: 2,         // s : attente après un échec
  checkEvery: 0.25, // s : entre deux tests de la ligne droite
};

export function createContournement(game, options = {}) {
  const cfg = { ...DEF, ...options };
  const agents = new Map();   // id -> { search, path, i, goal, time, wait }

  // Les bâtiments et le relief ne bougent pas : chaque point n'est testé qu'une fois (pas de 0,25 m).
  const cache = new Map();
  const walkable = (x, z) => {
    const key = Math.round(x * 4) * 1000003 + Math.round(z * 4);
    let v = cache.get(key);
    if (v === undefined) {
      if (cache.size > 100000) cache.clear();
      cache.set(key, v = game.navigation.isWalkable(Math.round(x * 4) / 4, Math.round(z * 4) / 4));
    }
    return v;
  };
  const roomy = (x, z) => walkable(x, z) && walkable(x + cfg.clearance, z) && walkable(x - cfg.clearance, z)
    && walkable(x, z + cfg.clearance) && walkable(x, z - cfg.clearance);

  // Libre seulement avec la marge (sauf tout près des deux bouts) : sinon on accroche les angles des murs.
  const marginTest = (from, to) => {
    const near = (x, z, p) => Math.abs(x - p.x) <= 1 && Math.abs(z - p.z) <= 1;
    return (x, z) => (near(x, z, from) || near(x, z, to) ? walkable(x, z) : roomy(x, z));
  };

  function straightClear(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.25), test = marginTest(a, b);
    for (let k = 1; k < n; k++) if (!test(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n)) return false;
    return true;
  }

  function plan(from, to) {
    const test = marginTest(from, to);
    return createPathSearch({ start: { x: from.x, z: from.z }, goal: { x: to.x, z: to.z }, walkable: test, maxNodes: 12000 });
  }

  /** Direction unitaire {x, z} à suivre pour atteindre `target`, ou null (aller tout droit). */
  function direction(o, target, dt) {
    if (!game.navigation?.isWalkable) return null;
    let s = agents.get(o.id);
    if (!s) agents.set(o.id, s = { search: null, path: null, i: 0, goal: null, time: 0, wait: 0, check: 0, clear: true });
    s.check -= dt;
    // La ligne droite n'est retestée que quelques fois par seconde.
    if (s.check <= 0) { s.check = cfg.checkEvery; s.clear = Math.hypot(target.x - o.x, target.z - o.z) > cfg.maxDist || straightClear(o, target); }
    if (s.clear) { s.search = s.path = null; s.time = 0; return null; }
    s.time += dt;
    if (s.wait > 0) { s.wait -= dt; return null; }
    if (s.goal && Math.hypot(target.x - s.goal.x, target.z - s.goal.z) > cfg.replanMove) { s.search = s.path = null; }
    if (!s.search && !s.path) { s.goal = { x: target.x, z: target.z }; s.search = plan(o, target); }
    if (s.search) {
      const status = s.search.step(cfg.budget);
      if (status === "running") return null;
      if (status === "failed") { s.search = null; s.wait = cfg.retry; return null; }
      s.path = s.search.path; s.search = null; s.i = 0;
    }
    while (s.i < s.path.length && Math.hypot(s.path[s.i].x - o.x, s.path[s.i].z - o.z) < cfg.reach) s.i++;
    if (s.i >= s.path.length) { s.path = null; return null; }
    const w = s.path[s.i], d = Math.hypot(w.x - o.x, w.z - o.z);
    return { x: (w.x - o.x) / d, z: (w.z - o.z) / d };
  }

  /** Vrai tant qu'un agent cherche ou suit un chemin : officers.js ne doit pas le retirer pour « perte de vue ». */
  const enRoute = (id) => { const s = agents.get(id); return !!s && s.time < cfg.maxTime && !!(s.search || s.path); };
  const forget = (id) => agents.delete(id);
  return { direction, enRoute, forget };
}
