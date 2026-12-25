// Conducteur PNJ : suit une voie (poursuite pure), règle sa vitesse avec un modèle IDM
// (voiture devant, ligne d'arrêt rouge ou partagée, virages) et produit des entrées pour game.vehicles.setInput.
// Fonctions pures autant que possible : tout l'état est dans l'objet `d` et le contexte `ctx`.
import { needsKTurn, startKTurn, stepKTurn } from "./kturn.js";
import { wrapPi } from "./network.js";

export const IDM = { aMax: 2.2, b: 3.5, s0: 2.5, T: 1.3 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// Objets de travail réutilisés à chaque appel (le trafic tourne 30 fois par seconde : chaque objet créé par pas pèse sur le
// ramasse-miettes). Un par fonction, pour que deux appels imbriqués ne s'écrasent pas.
const _pe = { s: 0, lat: 0 }, _pl = { s: 0, lat: 0 }, _pr = { s: 0, lat: 0 }, _pa = { s: 0, lat: 0 }, _pb = { s: 0, lat: 0 }, _pc = { s: 0, lat: 0 };
const _pf = { s: 0, lat: 0 }, _pd = { s: 0, lat: 0 }, _po = { s: 0, lat: 0 }, _tgt = { x: 0, z: 0, y: 0 };
const LEAD = { gap: 0, vLead: 0, o: null, lat: 0, s: 0 }; // résultat de findLeader, réutilisé
const _mov = { pts: null, in: "", out: "", h: 0, straight: false, rad: 0 }; // trajectoire testée, réutilisée

function torqueAt(points, t) {
  if (t <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    if (t <= points[i][0]) { const a = points[i - 1], b = points[i]; return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]); }
  }
  return points[points.length - 1][1];
}


// ---------- Conflits de trajectoires dans un carrefour ----------
// Chaque conducteur qui va traverser un nœud enregistre son mouvement : la diagonale entre la fin de sa voie
// d'arrivée et le début de sa voie de sortie. Deux mouvements sont en conflit si leurs diagonales se croisent
// (ou passent trop près l'une de l'autre, selon la taille des véhicules : un camion balaie plus large qu'une citadine)
// ou s'ils visent la même voie de sortie. Premier arrivé, premier servi.
function pointSegDist2(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 ? clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1) : 0;
  const qx = ax + dx * t - px, qz = az + dz * t - pz;
  return qx * qx + qz * qz;
}
function segSegDist2(a0, a1, b0, b1) {
  const d1 = (b1[0] - b0[0]) * (a0[1] - b0[1]) - (b1[1] - b0[1]) * (a0[0] - b0[0]);
  const d2 = (b1[0] - b0[0]) * (a1[1] - b0[1]) - (b1[1] - b0[1]) * (a1[0] - b0[0]);
  const d3 = (a1[0] - a0[0]) * (b0[1] - a0[1]) - (a1[1] - a0[1]) * (b0[0] - a0[0]);
  const d4 = (a1[0] - a0[0]) * (b1[1] - a0[1]) - (a1[1] - a0[1]) * (b1[0] - a0[0]);
  if (d1 * d2 < 0 && d3 * d4 < 0) return 0;
  return Math.min(pointSegDist2(a0[0], a0[1], b0[0], b0[1], b1[0], b1[1]), pointSegDist2(a1[0], a1[1], b0[0], b0[1], b1[0], b1[1]),
    pointSegDist2(b0[0], b0[1], a0[0], a0[1], a1[0], a1[1]), pointSegDist2(b1[0], b1[1], a0[0], a0[1], a1[0], a1[1]));
}
function pathsClose(pa, pb, d2) {
  for (let i = 0; i < pa.length - 1; i++) for (let j = 0; j < pb.length - 1; j++) if (segSegDist2(pa[i], pa[i + 1], pb[j], pb[j + 1]) < d2) return true;
  return false;
}
function hasConflict(ctx, node, id, mov) {
  const m = ctx.reservations.get(node);
  if (!m) return false;
  for (const r of m.values()) {
    if (r.id === id) continue;
    if (r.until < ctx.time) { m.delete(r.id); continue; }
    if (r.in === mov.in) continue; // même voie d'arrivée : l'un suit l'autre, le suivi de voiture s'en charge
    if (r.out === mov.out) return true;
    // Deux trajets droits dans le même sens (voies parallèles d'une avenue) ne se gênent pas.
    if (mov.straight && r.straight && Math.abs(wrapPi(mov.h - r.h)) < 0.2) continue;
    if (pathsClose(mov.pts, r.pts, (mov.rad + r.rad) ** 2)) return true;
  }
  return false;
}
function reserve(ctx, d, node, mov) {
  let m = ctx.reservations.get(node);
  if (!m) ctx.reservations.set(node, (m = new Map()));
  const r = m.get(d.id);
  if (r) { r.pts = mov.pts; r.in = mov.in; r.out = mov.out; r.h = mov.h; r.straight = mov.straight; r.rad = mov.rad; r.until = ctx.time + 6; }
  else m.set(d.id, { id: d.id, pts: mov.pts, in: mov.in, out: mov.out, h: mov.h, straight: mov.straight, rad: mov.rad, until: ctx.time + 6 });
  d.reserved.add(node);
}




/** Le point est-il sur la chaussée d'un carrefour : dans la case du carrefour, ou sur l'une des branches (à moins d'une demi-largeur de l'axe) ? */
function onCarriageway(net, node, half, x, z) {
  if ((x - node.x) ** 2 + (z - node.z) ** 2 <= (half + 0.5) ** 2) return true;
  for (const id of node.edges) {
    const e = net.edges.get(id), dx = e.bx - e.ax, dz = e.bz - e.az, len = e.length || 1;
    const t = ((x - e.ax) * dx + (z - e.az) * dz) / len, lat = Math.abs((x - e.ax) * (-dz / len) + (z - e.az) * (dx / len));
    if (t >= -0.5 && t <= len + 0.5 && lat <= (e.width || 8) / 2 - 0.3) return true;
  }
  return false;
}

/** Un véhicule (même arrêté, même sans réservation) se trouve-t-il dans le balayage de notre trajectoire ? */
function pathBlocked(ctx, self, mov, node, half) {
  for (const o of ctx.others) {
    if (o.id === self.id) continue;
    // Un véhicule à l'arrêt à sa propre ligne d'arrêt (hors du carrefour) attend son tour : il ne nous bloque pas.
    if (o.speed < 1 && (o.x - node.x) ** 2 + (o.z - node.z) ** 2 > (half + 3) ** 2) continue;
    // Piéton lu dans la liste de Hugo (pas dans ses obstacles) : il ne bloque que s'il est sur la chaussée, pas sur un trottoir ou au coin.
    if (o.src === "list" && !onCarriageway(ctx.net, node, half, o.x, o.z)) continue;
    const r = mov.rad + o.len * 0.25 + o.w / 2, r2 = r * r;
    for (let i = 0; i < mov.pts.length - 1; i++) {
      if (pointSegDist2(o.x, o.z, mov.pts[i][0], mov.pts[i][1], mov.pts[i + 1][0], mov.pts[i + 1][1]) < r2) return true;
    }
  }
  return false;
}


/** La voie voisine (même sens) est-elle libre pour s'y glisser : personne dans les 14 m derrière et 28 m devant, et aucun véhicule rapide qui arrive derrière ? */
function laneFree(ctx, self, edgeId, dir, lane, s, v) {
  const seg2 = ctx.net.segment(edgeId, dir, lane), hw = self.w / 2 + 0.3; // couloir de notre carrosserie dans la voie visée, pas de toute la voie
  for (const o of ctx.others) {
    if (o.id === self.id) continue;
    const p = ctx.net.projectInto(seg2, o.x, o.z, _pf);
    if (Math.abs(p.lat) > hw + o.w / 2) continue;
    const rel = p.s - s;
    if (rel > -14 && rel < 28) return false;
    if (rel <= -14 && rel > -40 && o.speed > v + 3) return false; // quelqu'un arrive vite par derrière dans cette voie
  }
  return true;
}

/** Voie de sortie encombrée par des véhicules lents ou arrêtés : on n'entre pas dans le carrefour (pas de blocage du carrefour). */
function exitBlocked(ctx, self, next) {
  const hw = ctx.net.laneWidth(next.edge) / 2;
  for (const o of ctx.others) {
    if (o.id === self.id || o.speed > 2) continue;
    const p = ctx.net.projectInto(next, o.x, o.z, _pe);
    if (p.s > -3 && p.s < 16 && Math.abs(p.lat) < (o.src === "list" ? hw - 1 : hw + o.w / 2 - 0.2)) return true;
  }
  return false;
}


/** Zone à gauche de la voie libre (pas de véhicule en face ni dans la voie voisine) pour contourner un obstacle ? */
function leftClear(ctx, self, seg, s, exceptId) {
  const w = ctx.net.laneWidth(seg.edge);
  for (const o of ctx.others) {
    if (o.id === self.id || o.id === exceptId) continue;
    const p = ctx.net.projectInto(seg, o.x, o.z, _pl);
    if (p.s > s - 14 && p.s < s + 60 && p.lat < -0.8 && p.lat > -w * 2.6) return false;
  }
  return true;
}


// ---------- Freinage d'urgence prédictif ----------
// Dernier filet de sécurité : si, en prolongeant les mouvements actuels pendant 1,2 s, deux carrosseries se chevauchent,
// on freine fort (tous les cas de priorité non prévus : camion qui balaie large, piéton qui traverse, véhicule du joueur).
function obbOverlap(ax, az, ah, al, aw, bx, bz, bh, bl, bw) {
  // axes de A : (a0x, a0z) avant, (a1x, a1z) côté ; de B : (b0x, b0z), (b1x, b1z) ; tests sur les 4 axes, sans tableau.
  const a0x = Math.sin(ah), a0z = Math.cos(ah), a1x = -a0z, a1z = a0x, b0x = Math.sin(bh), b0z = Math.cos(bh), b1x = -b0z, b1z = b0x;
  const dx = bx - ax, dz = bz - az, hal = al / 2, haw = aw / 2, hbl = bl / 2, hbw = bw / 2;
  for (let k = 0; k < 4; k++) {
    const ux = k === 0 ? a0x : k === 1 ? a1x : k === 2 ? b0x : b1x, uz = k === 0 ? a0z : k === 1 ? a1z : k === 2 ? b0z : b1z;
    const dist = Math.abs(dx * ux + dz * uz);
    const ra = hal * Math.abs(a0x * ux + a0z * uz) + haw * Math.abs(a1x * ux + a1z * uz);
    const rb = hbl * Math.abs(b0x * ux + b0z * uz) + hbw * Math.abs(b1x * ux + b1z * uz);
    if (dist > ra + rb) return false;
  }
  return true;
}
function collisionImminent(ctx, self) {
  const fx = Math.sin(self.heading), fz = Math.cos(self.heading);
  const svx = fx * self.vf, svz = fz * self.vf;
  for (const o of ctx.others) {
    if (o.id === self.id) continue;
    const dx = o.x - self.x, dz = o.z - self.z;
    if (dx * dx + dz * dz > 30 * 30 || dx * fx + dz * fz < -self.len / 2) continue; // loin, ou derrière nous
    if (o.kind === "other" && o.speed < 0.3 && !o.ped) { // véhicule arrêté longé de près : géré par la poussée latérale, pas par le freinage d'urgence
      const lat = dx * -fz + dz * fx; // (-cos h, sin h) = (-fz, fx) : latéral à droite
      if (Math.abs(lat) - (self.w + o.w) / 2 >= -0.6) continue;
    }
    const oh = o.heading ?? Math.atan2(o.vx, o.vz);
    for (let t = 0.3; t <= 1.21; t += 0.3) {
      if (obbOverlap(self.x + svx * t, self.z + svz * t, self.heading, self.len + 0.4, self.w + 0.3, o.x + o.vx * t, o.z + o.vz * t, oh, o.len, o.w)) return true;
    }
  }
  return false;
}


/** Un piéton (obstacle fourni par Hugo, id « ped-… ») est-il engagé sur ce passage ou sur le point d'y entrer ? */
function crosswalkBusy(ctx, cw) {
  let m = ctx.cwBusy.get(cw.id);
  if (m !== undefined) return m;
  m = false;
  for (const o of ctx.others) {
    if (o.kind !== undefined || o.src === "list" || !o.ped) continue; // les piétons lus dans la liste (pas sur la chaussée) ne bloquent pas le passage
    const dx = o.x - cw.x, dz = o.z - cw.z;
    const u = dx * cw.walkDir.x + dz * cw.walkDir.z, w = dx * cw.roadDir.x + dz * cw.roadDir.z;
    if (Math.abs(u) <= cw.length / 2 + 0.8 && Math.abs(w) <= cw.width / 2 + 1.2) { m = true; break; }
  }
  ctx.cwBusy.set(cw.id, m);
  return m;
}


/**
 * Rond-point : une voiture qui s'y engage cède aux véhicules qui y circulent, dans les 30 m avant l'entrée (priorité à l'anneau).
 * Sur les routes réelles, l'anneau se reconnaît à `bd.nature === "Rond-point"` : les entrées à îlot y sont souvent à sens unique (#620).
 * Sans `bd` (ville), on garde l'ancien indice : on passe d'une arête à double sens à une arête à sens unique.
 * Les arcs d'anneau réels sont courts : on remonte l'anneau arête par arête jusqu'à 30 m.
 */
export function ringYield(ctx, self, seg, next, node) {
  const real = Boolean(next.edge.bd);
  const isRing = (e) => (real ? e.bd?.nature === "Rond-point" : true) && Boolean(e.oneway);
  if (real ? seg.edge.bd?.nature === "Rond-point" || !isRing(next.edge) : seg.edge.oneway || !next.edge.oneway) return false;
  const { net } = ctx;
  const upstream = (n, left, hops) => {
    for (const id of net.nodes.get(n).edges) {
      const e = net.edges.get(id);
      if (!isRing(e) || (e.oneway > 0 ? e.b : e.a) !== n) continue; // arête d'anneau qui arrive à ce nœud
      for (let lane = 0; lane < net.lanesPerDir(e); lane++) {
        const s2 = net.segment(id, e.oneway, lane), hw = net.laneWidth(e) / 2 + 1.5;
        for (const o of ctx.others) {
          if (o.id === self.id) continue;
          const p = net.projectInto(s2, o.x, o.z, _pr);
          if (p.s > s2.len - left && p.s <= s2.len + 1 && Math.abs(p.lat) < hw) return true;
        }
      }
      const rest = left - net.segment(id, e.oneway, 0).len;
      if (real && rest > 0 && hops < 8 && upstream(e.oneway > 0 ? e.a : e.b, rest, hops + 1)) return true;
    }
    return false;
  };
  return upstream(node, 30, 0);
}

/** Choisit la voie suivante au hasard à la fin de `seg` (pas de demi-tour sauf cul-de-sac). */
export function pickNext(net, rng, seg, d) {
  let o;
  if (d && d.plan && d.plan.length) o = d.plan.shift();
  else {
    let list = net.exits(seg.to, seg.edgeId);
    const turnOf = (x) => { const e = net.edges.get(x.edgeId); return Math.abs(wrapPi(Math.atan2((e.bx - e.ax) * x.dir, (e.bz - e.az) * x.dir) - seg.heading)); };
    // Pas d'épingle à cheveux (plus de ~125°) : aucun véhicule ne tient un tel virage ; seulement s'il n'y a pas d'autre sortie.
    const open = list.filter((x) => turnOf(x) <= 2.2);
    if (open.length) list = open;
    // Pas dans un cul-de-sac de circulation (demi-tour impossible sur une chaussée étroite, voir net.isTrap) tant qu'une autre sortie existe.
    const free = list.filter((x) => !net.isTrap(x.edgeId, x.dir));
    if (free.length) list = free;
    // Bus et camions : pas de virage serré sur une rue étroite (ils s'y coinceraient) ; seulement tout droit, virage doux ou carrefour d'avenues.
    if (d && d.big) {
      const ok = list.filter((x) => turnOf(x) < 0.6 || Math.min(seg.edge.width, net.edges.get(x.edgeId).width) >= 12);
      if (ok.length) list = ok;
      // Routes étroites (< 5 m, routes réelles) : ni bus ni camion tant qu'une autre sortie existe (sinon ils bloquent le croisement).
      const wide = list.filter((x) => !net.edges.get(x.edgeId).narrow);
      if (wide.length) list = wide;
    }
    o = rng.pick(list);
  }
  const n = net.lanesPerDir(net.edges.get(o.edgeId));
  const lane = n === 1 ? 0 : rng() < 0.6 ? Math.min(seg.lane, n - 1) : rng.int(n);
  return net.segment(o.edgeId, o.dir, lane);
}

/** Trouve le véhicule / obstacle devant sur la trajectoire (voie courante puis voie suivante). */
function findLeader(ctx, d, self, s, remaining, v) {
  const { net } = ctx, seg = d.seg, next = d.next;
  const maxLook = 25 + v * 3;
  const myHalf = self.len / 2;
  let best = null;
  d.pedNear = false;
  d.sqNeed = 0; // poussée latérale voulue pour longer un véhicule arrêté de près (voiture garée) : voir plus bas
  for (const o of ctx.others) {
    if (o.id === self.id) continue;
    // Piéton au bord de la voie, devant (moins de 28 m, à moins de 3 m du bord de la voie) : on lève le pied (voir drive).
    if (!d.pedNear && o.ped && o.kind === undefined) {
      const q = net.projectInto(seg, o.x, o.z, _pa);
      if (q.s > s - 2 && q.s < s + 28 && Math.abs(q.lat - d.shift) < net.laneWidth(seg.edge) / 2 + 3) d.pedNear = true;
    }
    // Obstacle qu'on est en train de contourner : on ne le suit plus dès que le décalage est pris.
    if (d.overtake && o.id === d.overtake.id && Math.abs(d.shift - d.overtake.shift) < 0.5) continue;
    const dx = o.x - self.x, dz = o.z - self.z;
    if (dx * dx + dz * dz > (maxLook + 8) ** 2) continue;
    const halfW = net.laneWidth(seg.edge) / 2 + o.w / 2 - 0.1;
    let gap = Infinity;
    const p1 = net.projectInto(seg, o.x, o.z, _pb);
    // Véhicule arrêté (garé, épave) : on juge au jeu réel entre carrosseries, pas à la largeur de la voie. Assez de jeu : il ne
    // gêne pas ; un peu juste : on se pousse de côté sans freiner ; sinon c'est un obstacle dans notre trajectoire.
    let skipLane = false;
    if (o.kind === "other" && o.speed < 0.3 && !o.ped && p1.s > s) {
      const g = p1.lat - d.shift, clearance = Math.abs(g) - (self.w / 2 + o.w / 2);
      if (clearance >= 0.15) skipLane = true;
      else if (clearance > -0.6) {
        skipLane = true;
        if (p1.s < s + 25) { const need = 0.15 - clearance, signed = g > 0 ? -need : need; if (Math.abs(signed) > Math.abs(d.sqNeed)) d.sqNeed = signed; }
      }
    }
    if (skipLane) { /* ignoré dans la voie courante */ }
    else if (p1.s > s && Math.abs(p1.lat - d.shift) < halfW) gap = p1.s - s;
    else if (next) {
      const p2 = net.projectInto(next, o.x, o.z, _pc);
      if (p2.s > -2 && Math.abs(p2.lat) < net.laneWidth(next.edge) / 2 + o.w / 2 - 0.1) gap = remaining + Math.max(0, p2.s);
    }
    if (gap === Infinity && d.reserved.size === 0) { // filet de sécurité : cône étroit juste devant (véhicule hors voie)
      const fwd = dx * Math.sin(self.heading) + dz * Math.cos(self.heading);
      const lat = dx * -Math.cos(self.heading) + dz * Math.sin(self.heading);
      if (fwd > 0 && fwd < 10 && Math.abs(lat) < (self.w + o.w) / 2) gap = fwd;
    }
    gap -= o.len / 2 + myHalf;
    if (gap < maxLook && (!best || gap < best.gap)) { best = LEAD; LEAD.gap = gap; LEAD.vLead = Math.max(0, o.vx * seg.dx + o.vz * seg.dz); LEAD.o = o; LEAD.lat = p1.lat; LEAD.s = p1.s; }
  }
  return best;
}

function idm(v, v0, gap, vLead, T) {
  const free = 1 - (v / Math.max(v0, 0.1)) ** 4;
  if (gap === undefined) return IDM.aMax * free;
  const dv = v - vLead;
  const sStar = IDM.s0 + Math.max(0, v * T + (v * dv) / (2 * Math.sqrt(IDM.aMax * IDM.b)));
  return IDM.aMax * (free - (sStar / Math.max(gap, 0.1)) ** 2);
}

/**
 * Un pas de conduite. Met à jour d.seg / d.next / d.stuck / d.reserved et renvoie {throttle, brake, steer, handbrake}.
 * @param ctx {net, signals, rng, time, dt, others:[{id,x,z,vx,vz,len,w}], reservations:Map}
 * @param self {id, x, z, heading, vf, len, w, params}
 */
export function drive(ctx, d, self) {
  const { net, signals, time, dt } = ctx;
  const p = self.params;
  const v = Math.max(0, self.vf);
  // Longueur des jambes des courbes de virage : suit le rayon de braquage minimal (citadine ≈ 8 m, camion ≈ 16 m).
  const leg = clamp(Math.round(((p.wheelbase / Math.tan(p.maxSteerAngle)) * 1.4) / 4) * 4, 8, 20);

  // --- Position sur la voie, passage au segment suivant ---
  // On change de voie à la fin du segment, ou plus tôt dès qu'on a dépassé le milieu de la courbe d'un virage
  // (sinon, après un virage à gauche, la projection sur l'ancienne voie n'atteindrait jamais sa fin).
  let s = net.projectInto(d.seg, self.x, self.z, _pd).s;
  // Cul-de-sac : demi-tour en plusieurs manœuvres (kturn.js). La conduite normale reprend une fois le cap retourné.
  if (!d.kturn && needsKTurn(net, d, s, leg, v)) { releaseNode(ctx, d); d.lc = null; d.shift = 0; d.shiftTarget = 0; startKTurn(d, self); if (ctx.onKTurn) ctx.onKTurn(d); }
  if (d.kturn) {
    const cmd = d.cmd || (d.cmd = { throttle: 0, brake: 0, steer: 0, handbrake: false, horn: false });
    const done = stepKTurn(d.kturn, self, ctx.others, dt, cmd, d.seg.edge.width / 2 + 1.5);
    d.stuck = 0; d.blocked = 0; d.turnAcc = 0; d.why = "demi-tour"; d.lastHeading = self.heading;
    if (done) { d.kturn = null; d.seg = d.next; d.next = pickNext(net, ctx.rng, d.seg, d); }
    return cmd;
  }
  for (let guard = 0; guard < 2; guard++) {
    let advance = d.seg.len - s < 1.0;
    if (!advance) {
      const m = net.movement(d.seg, d.next, leg);
      advance = m.pts.length > 2 && m.sA - s <= 0 && net.pathProject(m, self.x, self.z) >= 0.6 * m.len;
    }
    if (!advance) break;
    d.seg = d.next;
    d.next = pickNext(net, ctx.rng, d.seg, d);
    s = net.projectInto(d.seg, self.x, self.z, _pd).s;
    if (d.dest && d.seg.from === d.dest.node) { const dest = d.dest; d.dest = null; if (ctx.onArrive) ctx.onArrive(d, dest); }
  }
  // Libère les carrefours réservés une fois dégagés (ou perdus de vue).
  for (const node of d.reserved) { // (supprimer l'élément courant d'un Set pendant le parcours est permis)
    if (d.seg.to === node) continue;
    if (d.seg.from === node && s <= net.nodeHalf(node) + 3) continue;
    releaseNode(ctx, d, node);
  }
  for (const node of d.reserved) { const r = ctx.reservations.get(node)?.get(d.id); if (r) r.until = time + 6; } // tant qu'on est engagé, on garde sa place
  // Filet de sécurité (Issue #132) : un conducteur qui tient un carrefour et a déjà tourné de plus d'un tour complet
  // tourne en rond. On lui rend le carrefour et on lui choisit une autre sortie ; au deuxième tour, on le signale à retirer.
  // Le compteur repart de zéro à chaque changement de voie : faire le tour d'un rond-point en passant d'une arête à l'autre n'est pas une orbite.
  if (d.orbitSeg !== d.seg.key) { d.orbitSeg = d.seg.key; d.turnAcc = 0; }
  if (d.reserved.size > 0) {
    const dh = Math.abs(wrapPi(self.heading - (d.lastHeading ?? self.heading)));
    d.turnAcc = (d.turnAcc ?? 0) + dh;
    if (d.turnAcc > 2 * Math.PI + 0.6) {
      d.turnAcc = 0; d.orbits = (d.orbits ?? 0) + 1;
      releaseNode(ctx, d);
      if (d.orbits >= 2) d.broken = true;
      else { d.plan = []; d.next = pickNext(net, ctx.rng, d.seg, d); }
      if (ctx.onOrbit) ctx.onOrbit(d);
    }
  } else d.turnAcc = 0;
  d.lastHeading = self.heading;
  const seg = d.seg, next = d.next;
  const remaining = seg.len - s;

  // --- Direction : poursuite pure vers un point du tracé (voie, puis courbe du virage, puis voie de sortie) ---
  d.shift += clamp(d.shiftTarget - d.shift, -1.6 * dt, 1.6 * dt); // décalage latéral lissé (sirène, dépassement)
  const L = clamp(3 + v * 0.6, 4, 16);
  const mv = net.movement(seg, next, leg);
  const toStart = mv.sA - s; // distance avant le début du virage / du carrefour
  let target;
  if (toStart > 0) target = L <= toStart ? net.pointInto(seg, s + L, _tgt) : net.pathInto(mv, L - toStart, _tgt);
  else target = net.pathInto(mv, net.pathProject(mv, self.x, self.z) + L, _tgt);
  if (d.shift) { target.x += -seg.dz * d.shift; target.z += seg.dx * d.shift; }
  const alpha = wrapPi(Math.atan2(target.x - self.x, target.z - self.z) - self.heading);
  const Ld = Math.max(Math.hypot(target.x - self.x, target.z - self.z), 1);
  const steerAngle = Math.atan((2 * p.wheelbase * Math.sin(alpha)) / Ld);
  // Le modèle de Dante réduit l'angle de braquage avec la vitesse : on compense.
  let steer = clamp((-steerAngle * (1 + (v / p.steerSpeedRef) ** 2)) / p.maxSteerAngle, -1, 1);

  // --- Vitesse voulue ---
  let v0 = Math.min(seg.speed * d.cruise * ctx.speedFactor, p.maxSpeed * 0.8);
  const turn = mv.turn;
  if (turn > 0.12) {
    const vTurn = clamp(14 - 10 * turn, 4, v0);
    v0 = Math.min(v0, Math.sqrt(vTurn * vTurn + 2 * IDM.b * Math.max(0, toStart - 1)));
  }

  const panic = time < d.panicUntil;
  if (panic) v0 = Math.min(p.maxSpeed * 0.85, Math.max(v0 * 1.5, 14));
  // Sirène qui arrive derrière nous (même sens, moins de 80 m) : on se serre à droite et on ralentit.
  d.yield = false;
  for (const sr of ctx.sirens) {
    if (sr.id === self.id) continue;
    const dx = sr.x - self.x, dz = sr.z - self.z;
    const fwd = dx * Math.sin(self.heading) + dz * Math.cos(self.heading);
    const lat = dx * -Math.cos(self.heading) + dz * Math.sin(self.heading);
    if (fwd < 0 && fwd > -80 && Math.abs(lat) < 9 && Math.cos(sr.heading - self.heading) > 0.3) { d.yield = true; break; }
  }
  if (d.yield) v0 = Math.min(v0, 6);
  const lead = findLeader(ctx, d, self, s, remaining, v);
  d.leadGap = lead ? lead.gap : Infinity;
  if (d.pedNear && !panic) v0 = Math.min(v0, ctx.pedCautionSpeed); // piétons au bord de la chaussée : prudence (en dessous du seuil de renversement)

  // --- Ligne d'arrêt : feu rouge/orange ou mouvement en conflit dans le carrefour ---
  let stopGap, why = ""; // `why` : raison d'un arrêt, pour le diagnostic (d.why)
  const N = seg.to;
  const dStop = remaining - net.nodeHalf(N) - 1.5 - self.len / 2;
  if (remaining > 0.5 && net.degree(N) >= 2) {
    const light = signals.stateFor(N, seg.edge, time);
    // Passé la ligne à plus de 2 m/s, on ne peut plus s'arrêter proprement : on va au bout.
    const canStop = dStop > -0.5 || v <= 2;
    const committed = d.reserved.has(N); // engagé dans le carrefour : on va au bout, quelle que soit la couleur du feu
    let stop = false;
    if (!committed && canStop && !panic) {
      if (light === "red") { stop = true; why = "feu"; }
      else if (light === "yellow" && dStop > 1 && (v * v) / (2 * IDM.b) < dStop - 1) { stop = true; why = "feu"; }
    }
    if (!stop) {
      const mov = _mov; // objet de travail : reserve() en copie les champs s'il doit enregistrer la réservation
      mov.pts = mv.pts; mov.in = seg.key; mov.out = next.key; mov.h = seg.heading; mov.straight = mv.straight;
      mov.rad = self.len * (self.len > 6 ? 0.4 : 0.25) + self.w / 2 + (self.len > 6 ? 0.5 : 0.3);
      if (committed) reserve(ctx, d, N, mov); // déjà engagé : on rafraîchit
      else if (dStop < 8 + (0.6 * v * v) / (2 * IDM.b) && !(lead && lead.vLead < 2 && lead.gap < dStop + 8)) { // pas d'engagement derrière une voiture à l'arrêt
        if (canStop && (hasConflict(ctx, N, d.id, mov) || ringYield(ctx, self, seg, next, N) || exitBlocked(ctx, self, next) || pathBlocked(ctx, self, mov, net.nodes.get(N), net.nodeHalf(N)))) { stop = true; why = "carrefour"; }
        else reserve(ctx, d, N, mov);
      }
      if (light === null && net.degree(N) >= 3 && dStop < 30) v0 = Math.min(v0, 9);
    }
    if (stop) stopGap = Math.max(dStop, 0.1);
  }


  // --- Passages piétons : on cède à un piéton engagé, même au vert ---
  const cws = net.crosswalksOf(seg.edgeId);
  if (cws) {
    for (const cw of cws) {
      const sCw = (cw.x - seg.x0) * seg.dx + (cw.z - seg.z0) * seg.dz;
      const gapCw = sCw - s - cw.width / 2 - self.len / 2 - 1.2; // arrêt 1,2 m avant le zébra
      if (gapCw < -2.5 || gapCw > 60 || !crosswalkBusy(ctx, cw)) continue;
      stopGap = stopGap === undefined ? Math.max(gapCw, 0.1) : Math.min(stopGap, Math.max(gapCw, 0.1)); why = "passage";
    }
  }

  // --- Arrêts de bus et de taxi : s'arrêter, attendre, repartir ---
  if (d.kind && !panic) {
    const stopsHere = net.stopsOf(seg);
    if (stopsHere) {
      for (const st of stopsHere) {
        if (d.skipStop === st.id) continue;
        const gap = st.s - s + 1.0;
        if (gap < -1 || gap > 80) continue;
        if (d.stopPlan?.id !== st.id) d.stopPlan = { id: st.id, stop: d.kind === "bus" || ctx.rng() < 0.35 };
        if (!d.stopPlan.stop) { d.skipStop = st.id; continue; }
        if (d.dwell && d.dwell.id === st.id) {
          if (time >= d.dwell.until) { d.skipStop = st.id; d.dwell = null; if (ctx.onStop) ctx.onStop(d, st, "depart"); continue; }
          stopGap = 0.1; why = "arrêt de bus"; break; // en attente à l'arrêt
        }
        if (gap < 3.5 && v < 0.6) { // arrivé (le modèle de suivi s arrête à ~1 m du point visé)
          d.dwell = { id: st.id, until: time + (d.kind === "bus" ? ctx.rng.range(8, 14) : ctx.rng.range(4, 7)) };
          if (ctx.onStop) ctx.onStop(d, st, "arrive");
          stopGap = 0.1;
        } else stopGap = stopGap === undefined ? Math.max(gap, 0.1) : Math.min(stopGap, Math.max(gap, 0.1));
        break;
      }
    }
  }

  // --- Accélération IDM : le plus contraignant gagne ---
  const T = IDM.T * d.patience * (panic ? 0.6 : 1);
  let a = idm(v, v0, undefined, 0, T);
  // Blocage mutuel dans un carrefour : après 6 s à l'arrêt on avance doucement, la physique (Nils) tranchera.
  const inBox = d.reserved.size > 0 || remaining < net.nodeHalf(seg.to) + 3 || s < net.nodeHalf(seg.from) + 3;
  const creep = lead && inBox && d.stuck > 8;
  if (creep) v0 = Math.min(v0, 3);
  if (lead && !creep) a = Math.min(a, idm(v, v0, lead.gap, lead.vLead, T));
  if (stopGap !== undefined) a = Math.min(a, idm(v, v0, stopGap, 0, T));
  if (v > 1.5 && collisionImminent(ctx, self)) a = Math.min(a, -6);
  a = clamp(a, -9, IDM.aMax);

  // --- Traduction en commandes (résistances naturelles du modèle de Dante comprises) ---
  const dn = p.engineBrake + p.rolling + p.drag * v * v;
  const tq = Math.max(0.25, torqueAt(p.torque, v / p.maxSpeed));
  let throttle = 0, brake = 0, handbrake = false;
  if (a >= -dn) throttle = clamp((a + dn) / (p.accel * tq), 0, 1);
  else brake = clamp((-a - dn) / p.brake, 0, 1);
  // À l'arrêt, un frein serait lu comme marche arrière : on serre le frein à main.
  if (v < 0.7 && (brake > 0 || (a < 0.3 && (stopGap !== undefined || (lead && lead.gap < 4))))) { brake = 0; throttle = 0; handbrake = true; steer = 0; }

  // --- Décalage latéral voulu au prochain pas : se serrer à droite (sirène) ou contourner un obstacle arrêté ---
  let st = 0;
  const nearNode = remaining < 35 || toStart < 30 || d.reserved.size > 0;
  if (d.yield && !nearNode) st = Math.max(0, net.laneWidth(seg.edge) / 2 - self.w / 2 - 0.25);
  else if (d.sqNeed && !nearNode) st = clamp(d.sqNeed, -0.8, 0.8); // se pousse un peu pour passer à côté d'une voiture garée
  if (d.overtake) {
    const o = ctx.others.find((x) => x.id === d.overtake.id);
    const pr = o && net.projectInto(seg, o.x, o.z, _po);
    if (!o || d.overtake.edge !== seg.edgeId || pr.s < s - self.len / 2 - o.len / 2 - 5 || time - d.overtake.t > 30) d.overtake = null;
    else st = d.overtake.shift;
  } else if (!d.lc && lead && lead.o.kind === "other" && lead.o.speed < 0.5 && lead.gap < 25 && !nearNode && !panic && net.lanesPerDir(seg.edge) < 2 && leftClear(ctx, self, seg, s, lead.o.id)) {
    // Voiture arrêtée dans la voie (en panne, abandonnée) : on la contourne par la gauche si c'est libre.
    const shift = Math.max(-net.laneWidth(seg.edge) * 1.5, lead.lat - (lead.o.w / 2 + self.w / 2 + 0.5));
    d.overtake = { id: lead.o.id, shift, edge: seg.edgeId, t: time };
    st = shift;
  }
  // --- Changement de voie : sur une avenue (plusieurs voies par sens), derrière un véhicule arrêté (bus à l'arrêt, panne, voiture
  // garée dans la voie) ou un bus / taxi qui va s'arrêter, on passe dans la voie voisine si elle est libre, au lieu d'attendre ou
  // de rouler à contresens. On démarre tant qu'on roule encore : à l'arrêt derrière le véhicule, on ne pourrait plus s'en dégager.
  if (d.lc) {
    const lc = d.lc; st = lc.dist;
    if (Math.abs(d.shift - lc.dist) < 0.25) { // dans l'axe de la voie voisine : on change de voie pour de bon
      d.seg = net.segment(seg.edgeId, seg.dir, lc.to); d.shift -= lc.dist; st = 0; d.lc = null; ctx.laneChanged(d);
    } else if (time - lc.t > 8) { d.lc = null; st = 0; } // trop long : on abandonne et on revient dans sa voie
  } else if (ctx.laneChange && !d.overtake && !panic && !d.yield && lead && lead.gap < 35 && remaining > 60 && s > 12 && d.reserved.size === 0 && stopGap === undefined
    && (lead.o.kind === "traffic" || lead.o.kind === "other") && (lead.o.speed < 0.5 || lead.o.planStop)) {
    const nl = net.lanesPerDir(seg.edge);
    if (nl > 1) {
      for (let k = 0; k < 2; k++) {
        const to = k === 0 ? seg.lane - 1 : seg.lane + 1; // voie intérieure d'abord (on double par la gauche), puis extérieure
        if (to < 0 || to >= nl || !laneFree(ctx, self, seg.edgeId, seg.dir, to, s, v)) continue;
        d.lc = { to, dist: (to - seg.lane) * net.laneWidth(seg.edge), t: time }; st = d.lc.dist;
        break;
      }
    }
  }
  d.shiftTarget = st;

  d.why = v >= 1 ? "" : stopGap !== undefined ? why : lead ? (lead.o.ped ? (lead.o.src === "list" ? "piéton (liste)" : "piéton") : lead.o.kind === "traffic" ? "voiture devant" : "obstacle") : "libre";
  // Klaxon : bloqué quelques secondes par un piéton hors passage, un obstacle ou un véhicule arrêté (jamais au feu rouge, au passage
  // piéton ni dans une file normale) ; une courte séquence, puis un répit de 7 à 12 s.
  if (v < 0.5 && d.stuck > 5 && (d.why === "piéton" || d.why === "piéton (liste)" || d.why === "obstacle") && time >= (d.nextHonk ?? 0) && ctx.audible(self.x, self.z)) {
    d.hornUntil = time + 0.45; d.nextHonk = time + 9 + ctx.rng() * 9;
    if (ctx.onHonk) ctx.onHonk(d);
  }
  // Temps passé bloqué pour une raison anormale (pas un feu, un passage piéton, un arrêt de bus, ni le simple démarrage) : sert au retrait rapide au loin.
  d.blocked = v < 1 && d.why !== "feu" && d.why !== "arrêt de bus" && d.why !== "passage" && d.why !== "libre" ? (d.blocked || 0) + ctx.dt : 0;
  d.stuck = v < 1 ? d.stuck + dt : v > 2.5 ? 0 : d.stuck;
  const cmd = d.cmd || (d.cmd = { throttle: 0, brake: 0, steer: 0, handbrake: false, horn: false }); // un seul objet de commandes par conducteur (Dante en copie les champs)
  cmd.throttle = throttle; cmd.brake = brake; cmd.steer = steer; cmd.handbrake = handbrake; cmd.horn = time < d.hornUntil;
  return cmd;
}

export function releaseNode(ctx, d, node) {
  if (node === undefined) { for (const n of [...d.reserved]) releaseNode(ctx, d, n); return; }
  const m = ctx.reservations.get(node);
  if (m) { m.delete(d.id); if (!m.size) ctx.reservations.delete(node); }
  d.reserved.delete(node);
}
