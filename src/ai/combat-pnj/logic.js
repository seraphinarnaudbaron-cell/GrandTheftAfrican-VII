// Combat des PNJ hostiles (Luc, #421) : logique PURE (testable sous Node). Valeurs de départ « à confirmer » en jeu.
export const CFG = {
  hp: 100, weaponId: "pistol", runSpeed: 4.2, radius: 0.35, height: 1.75,
  territoryRadius: 45, leashRadius: 110, hideTime: 3.2, peekTime: 2, fleeHp: 30, fleeRatio: 0.5, fleeDist: 90,
  chestY: 1.2, eyeY: 1.5, coverRadii: [2, 4, 6, 8, 11, 14], coverAngles: 16, minThreatDist: 6, peekSteps: [1.2, 2.2, 3.5], searchEvery: 3, retryAfter: 0.7, wideRadii: [17, 21, 26], wideAngles: 24, arrive: 0.35, margin: 0.4,
  aimMul: 1, gangShotGap: 1.1, coverCheck: 1,   // équilibrage : imprécision de la police (×aimMul), au plus un tir du groupe toutes les 1,1 s
};

// Faut-il fuir ? Blessé grave, ou la moitié du groupe au moins est tombée.
export const shouldFlee = ({ hp, alive, total }, cfg = CFG) => hp <= cfg.fleeHp || (total > 1 && alive / total <= cfg.fleeRatio);

// Cherche un abri : un point praticable d'où la ligne « poitrine → menace » est coupée tout près du PNJ,
// avec un point de tir voisin (pas de côté) qui voit la menace. `ray(a, b)` renvoie la distance du premier obstacle, ou null.
// Deux passes : près d'abord ; si rien, une passe large (plus chère, donc seulement en cas d'échec).
export function findCover(npc, threat, world, taken = [], cfg = CFG) {
  return searchCover(npc, threat, world, taken, cfg, cfg.coverRadii, cfg.coverAngles) || searchCover(npc, threat, world, taken, cfg, cfg.wideRadii, cfg.wideAngles);
}
function searchCover(npc, threat, { ray, walkable = () => true, ground = () => 0 }, taken, cfg, radii, angles) {
  let best = null;
  const see = (x, z, h) => ray({ x, y: ground(x, z) + h, z }, { x: threat.x, y: threat.y + cfg.eyeY, z: threat.z });
  const candidates = [];
  for (const r of radii) for (let i = 0; i < angles; i++) {
    const a = (i / angles) * Math.PI * 2, x = npc.x + Math.sin(a) * r, z = npc.z + Math.cos(a) * r;
    const d = Math.hypot(threat.x - x, threat.z - z);
    if (d >= cfg.minThreatDist) candidates.push({ x, z, cost: r + d * 0.1 });
  }
  candidates.sort((a, b) => a.cost - b.cost);
  for (const c of candidates) {
    if (taken.some((t) => Math.hypot(t.x - c.x, t.z - c.z) < 1.5) || !walkable(c.x, c.z)) continue;
    const hit = see(c.x, c.z, cfg.chestY);
    if (hit === null || hit > 2.5) continue;                       // rien qui protège près du PNJ
    const d = Math.hypot(threat.x - c.x, threat.z - c.z);
    // abri trop juste : un petit écart sur le côté découvrirait le PNJ
    const sx = -(threat.z - c.z) / d * cfg.margin, sz = (threat.x - c.x) / d * cfg.margin;
    if (see(c.x + sx, c.z + sz, cfg.chestY) === null || see(c.x - sx, c.z - sz, cfg.chestY) === null) continue;
    const px = -(threat.z - c.z) / d, pz = (threat.x - c.x) / d;
    for (const [step, side] of cfg.peekSteps.flatMap((s) => [[s, 1], [s, -1]])) {     // le pas le plus court d'abord
      const x = c.x + px * step * side, z = c.z + pz * step * side;
      if (walkable(x, z) && see(x, z, cfg.eyeY) === null) { best = { x: c.x, z: c.z, peek: { x, z } }; break; }
    }
    if (best) break;
  }
  return best;
}

// Automate d'un membre. États : idle (au repos), move (court vers l'abri), hide, peek (sort et tire), advance (pas d'abri), flee.
export function nextState(m, ctx, cfg = CFG) {
  if (!ctx.hostile) return "idle";
  if (m.state === "flee" || shouldFlee({ hp: m.hp, alive: ctx.alive, total: ctx.total }, cfg)) return "flee";
  if (!m.cover) return "advance";
  const at = (p) => Math.hypot(p.x - m.x, p.z - m.z) < cfg.arrive;
  if (m.state === "hide") return m.t >= cfg.hideTime ? "peek" : "hide";
  if (m.state === "peek") return m.t >= cfg.peekTime ? "move" : "peek";
  return at(m.cover) ? "hide" : "move";
}
