// Machine à états d'un piéton : walk, idle, wait (feu), flee, dead.
// Pur : dépend seulement du réseau (network.js), d'un rng et d'un callback canCross.

export const WALK_SPEED = [1.2, 1.7];
export const RUN_SPEED = [5, 6.5];
/** Libère le banc occupé par l'agent (fin de pause, fuite, mort, retrait). */
export function freeSeat(a) { if (a.sit) { if (a.sit.taken === a.id) a.sit.taken = null; a.sit = null; } }

export const IDLE_KINDS = ["chat", "phone", "watch", "rest", "smoke", "tablet", "eat", "drink"]; // poses animées par Paco (smoke, tablet, eat, drink) ; chat, watch, rest = idle

export function makeAgent(id, net, rng, edgeId, t) {
  const e = net.edges.get(edgeId);
  const dir = rng() < 0.5 ? 1 : -1;
  const a = {
    id, edge: edgeId, t, dir, s: rng() < 0.85 ? 1 : -1,
    state: "walk", timer: 0, waited: 0, pending: null, waitNode: null,
    walkSpeed: WALK_SPEED[0] + rng() * (WALK_SPEED[1] - WALK_SPEED[0]),
    runSpeed: RUN_SPEED[0] + rng() * (RUN_SPEED[1] - RUN_SPEED[0]),
    speed: 0, hp: 100, bold: rng() < 0.12, idleKind: null, threat: null,
    color: Math.floor(rng() * 8), x: 0, y: 0, z: 0, heading: 0, crossing: false, onRoad: false, age: 0,
  };
  a.speed = a.walkSpeed;
  const p = net.pointOn(e, t, a.s, a.dir);
  a.x = p.x; a.y = p.y; a.z = p.z;
  return a;
}

const TG = { x: 0, y: 0, z: 0 }; // cible temporaire réutilisée (aucune allocation par image)

function apply(a, net, ch, flip, ctx) {
  a.via = null; a.look = 0; a.lookDue = 0; a.hurry = false;
  if (flip && !ch.uturn && net.crosswalkAt) { // traversée : passer par le passage piéton de la branche traversée s'il existe
    const old = net.edges.get(a.edge), cw = old && net.crosswalkAt(a.dir > 0 ? old.b : old.a, ch.edgeId);
    if (cw) {
      const da = Math.hypot(a.x - cw.a.x, a.z - cw.a.z), db = Math.hypot(a.x - cw.b.x, a.z - cw.b.z);
      a.via = da <= db ? [cw.a, cw.b] : [cw.b, cw.a];
      a.viaNode = a.dir > 0 ? old.b : old.a; a.viaEdge = ch.edgeId;
      a.lookDue = ctx && ctx.rng ? 0.7 + ctx.rng() * 0.9 : 0.8; // regard de chaque côté, déclenché une fois au début du passage
    }
  }
  a.edge = ch.edgeId; a.dir = ch.dir; a.t = ch.t;
  if (ch.uturn || flip) a.s = -a.s; // demi-tour ou traversée : on change de côté
}

/** Démarre la fuite loin du point (tx, tz). */
export function startFlee(a, net, tx, tz, duration) {
  if (a.state === "dead") return;
  const e = net.edges.get(a.edge);
  a.via = null; a.look = 0; a.lookDue = 0; // en fuite, on ne suit plus le passage piéton
  a.state = "flee"; a.speed = a.runSpeed; a.fleeTimer = duration; a.threat = { x: tx, z: tz };
  a.pending = null;
  const along = (a.x - tx) * e.ux + (a.z - tz) * e.uz; // >0 : s'éloigner = vers b
  const want = along >= 0 ? 1 : -1;
  if (want !== a.dir) { a.dir = want; a.s = -a.s; } // même côté physique
}

export function kill(a, lifetime = 20) {
  a.state = "dead"; a.timer = lifetime; a.speed = 0; a.crossing = false;
}

/** ctx : { net, rng, canCross(nodeId, edgeId), wet?, pace? }. Renvoie rien ; met à jour a.x/y/z/heading. */
export function stepAgent(a, dt, ctx) {
  if (a.state === "dead") { a.timer -= dt; return; }
  const { net, rng } = ctx;
  a.age += dt;

  if (a.state === "idle") {
    if (ctx.wet && a.idleKind !== "watch") a.timer = Math.min(a.timer, (a.id % 5) * 0.5); // pluie : la pause en plein air s'achève en 2 s au plus, pas tous en même temps
    a.timer -= dt;
    if (a.timer <= 0) { a.state = "walk"; a.speed = a.walkSpeed; a.idleKind = null; }
  } else if (a.state === "wait") {
    a.timer -= dt; a.waited += dt;
    if (ctx.canCross(a.waitNode, a.pending.edgeId) || a.waited > 25) {
      apply(a, net, a.pending, true, ctx); a.pending = null; a.state = "walk"; a.speed = a.walkSpeed;
    }
  } else {
    if (a.state === "flee") {
      a.fleeTimer -= dt;
      if (a.fleeTimer <= 0) { a.state = "walk"; a.speed = a.walkSpeed; a.threat = null; }
    } else if (!a.crossing && !ctx.wet && rng() < 0.012 * dt * 4) { // pauses spontanées (aucune sous la pluie)
      a.state = "idle"; a.timer = 4 + rng() * 11; a.idleKind = IDLE_KINDS[Math.floor(rng() * IDLE_KINDS.length)];
    }
    if (a.state === "walk") a.speed = a.walkSpeed * (a.id % 5 ? ctx.pace || 1 : 1); // sous la pluie, 4 piétons sur 5 pressent le pas
    if (a.hold > 0) a.hold -= dt; // attente devant un obstacle (voiture arrêtée, joueur) quand aucun côté n'est libre
    if ((a.state === "walk" || a.state === "flee") && !a.via && !(a.hold > 0 && a.state === "walk")) advance(a, dt, ctx); // traversée guidée : seul le corps bouge
  }

  // Le corps rejoint le point de trottoir visé (traversées, coins) à vitesse limitée.
  const e = net.edges.get(a.edge);
  let tg = net.pointOn(e, a.t, a.s, a.dir);
  if (a.via) { // traversée guidée : on vise les extrémités du passage l'une après l'autre
    if (a.via.length && Math.hypot(a.via[0].x - a.x, a.via[0].z - a.z) < 0.5) {
      a.via.shift();
      if (a.via.length === 1 && a.lookDue) { a.look = a.lookDue; a.lookDue = 0; } // arrivé au bord du passage, pas avant
    }
    if (a.via.length) { TG.x = a.via[0].x; TG.y = tg.y; TG.z = a.via[0].z; tg = TG; } else a.via = null;
  }
  const d0 = Math.hypot(tg.x - a.x, tg.z - a.z); // distance à la cible avant décalage et avant déplacement : « en traversée » si > 1,5 m (le contournement ne compte pas)
  if (a.offX || a.offZ) { TG.x = tg.x + a.offX; TG.y = tg.y; TG.z = tg.z + a.offZ; tg = TG; } // contournement d'un obstacle : décalage latéral du corps
  if (a.sit && a.state === "idle") { TG.x = a.sit.x; TG.y = a.sit.y; TG.z = a.sit.z; tg = TG; } // assis : le corps rejoint le banc
  if (a.via && a.look > 0) { // pause avant de traverser : le piéton regarde à gauche et à droite
    a.look -= dt;
    a.heading = Math.atan2(tg.x - a.x, tg.z - a.z) + 0.7 * Math.sin(a.look * 7);
    TG.x = a.x; TG.y = tg.y; TG.z = a.z; tg = TG;
  }
  const dx = tg.x - a.x, dz = tg.z - a.z, d = Math.hypot(dx, dz);
  const step = Math.max(a.speed, 1.4) * dt * 1.6 * (a.hurry ? 1.8 : 1); // accélère si le feu change ou si une voiture coupe la route
  if (d > 12 && !a.via) { a.x = tg.x; a.z = tg.z; } // téléportation (spawn, rattrapage)
  else if (d > 1e-4) {
    const k = Math.min(1, step / d);
    a.x += dx * k; a.z += dz * k;
    if (a.speed > 0 || d > 0.3) a.heading = Math.atan2(dx, dz);
  }
  a.y = tg.y;
  if (a.sit && a.state === "idle" && d < 0.3) a.heading = a.sit.heading; // installé : regarde dans le sens du banc
  a.crossing = d0 > 1.5;
  const rx = a.x - e.ax, rz = a.z - e.az;
  a.onRoad = Math.abs(-rx * e.uz + rz * e.ux) < e.width / 2 + 0.3;
}

function advance(a, dt, ctx) {
  const { net } = ctx;
  const e = net.edges.get(a.edge);
  a.t += a.dir * a.speed * dt;
  if (a.t >= 0 && a.t <= e.length) return;
  const nodeId = a.dir > 0 ? e.b : e.a;
  a.t = a.dir > 0 ? e.length : 0;
  const fleeing = a.state === "flee" && a.threat;
  const ch = fleeing ? net.pickAway(nodeId, e.id, a.threat.x, a.threat.z) : net.pickNext(nodeId, e.id, ctx.rng);
  const flip = !fleeing && !ch.uturn && ctx.rng() < 0.3;
  if (flip && !ctx.canCross(nodeId, ch.edgeId)) {
    a.state = "wait"; a.pending = ch; a.waitNode = nodeId; a.waited = 0; a.timer = 0; a.speed = 0;
    return;
  }
  apply(a, net, ch, flip, ctx);
}
