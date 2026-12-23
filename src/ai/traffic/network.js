// Réseau de voies : transforme le graphe de routes d'Elsa en segments de voie orientés.
// Circulation à droite. Un segment = une voie, dans un sens, sur une arête du graphe.
// Repère (celui de Dante) : avant = (sin h, cos h), droite = (-cos h, sin h) = (-fz, fx).

import { realRoadRule } from "./realroads.js";

export const wrapPi = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/**
 * @param {{nodes:object[], edges:object[]}} graph  format de getRoadGraph() (Elsa)
 * @param {{rightHand?:boolean}} opts
 */
export function createNetwork(graph, { rightHand = true, crosswalks = [], stops = null, realRules = true } = {}) {
  const nodes = new Map(graph.nodes.map((n) => [n.id, n]));
  const edges = new Map(graph.edges.map((e) => [e.id, e]));
  const cache = new Map();
  // Zones interdites : une impasse qui se termine à un nœud `gate` (portail de la base militaire d'Elsa) est fermée à la circulation
  // aléatoire : on remonte la chaîne de nœuds à deux branches jusqu'au premier vrai carrefour et on marque ces arêtes.
  const restricted = new Set();
  for (const n of nodes.values()) {
    if (!n.gate) continue;
    let cur = n, prev = -1;
    for (let guard = 0; guard < 60; guard++) {
      const next = cur.edges.filter((id) => id !== prev);
      if (next.length !== 1) break;
      restricted.add(next[0]); prev = next[0];
      const e = edges.get(prev); cur = nodes.get(e.a === cur.id ? e.b : e.a);
      if (cur.edges.length >= 3) break;
    }
  }
  // Routes réelles (BD TOPO, Issue #335) : une arête qui porte `bd` ({ nature, importance, largeur, voies, sens }) reçoit sa vitesse, ses voies, sa
  // largeur et son sens de la règle `realRoadRule` (realroads.js) ; une nature non carrossable (sentier, chemin) est interdite aux voitures.
  // Copie de l'arête : le graphe d'Elsa n'est pas modifié. Un `oneway` déjà posé par le constructeur du graphe (nœuds permutés) l'emporte.
  // Bascule : `realRules: false` ignore `bd` (vitesses et voies du graphe telles quelles). Sans `bd`, rien ne change (ville actuelle).
  if (realRules) {
    for (const e of graph.edges) {
      if (!e.bd) continue;
      const r = realRoadRule(e.bd);
      if (!r) { restricted.add(e.id); continue; }
      edges.set(e.id, { ...e, type: r.type, width: r.width, lanes: r.lanes, speed: r.speed, narrow: r.narrow, oneway: e.oneway ?? (r.oneway || undefined) });
    }
    // Impasses courtes (≤ 300 m, jusqu'au premier carrefour) : fermées à la circulation aléatoire. Le Vercors en compte beaucoup (accès, cours) et
    // un demi-tour à leur bout, sur 4 à 5 m de chaussée, fait se chevaucher les voitures. Les longues routes en cul-de-sac restent ouvertes.
    for (const n of nodes.values()) {
      if (n.edges.length !== 1 || !edges.get(n.edges[0])?.bd) continue;
      const chain = []; let cur = n, prev = -1, len = 0, junction = false;
      for (let guard = 0; guard < 200; guard++) {
        const next = cur.edges.filter((id) => id !== prev);
        if (next.length !== 1) { junction = next.length > 1; break; }
        const e = edges.get(next[0]); chain.push(e.id); len += e.length; prev = e.id;
        cur = nodes.get(e.a === cur.id ? e.b : e.a);
        if (len > 300) break;
      }
      if (junction && len <= 300) for (const id of chain) restricted.add(id);
    }
  }
  const isRestricted = (edgeId) => restricted.has(edgeId);
  // Passages piétons (format d'Elsa : getCrosswalks()), indexés par arête.
  const cwByEdge = new Map();
  for (const c of crosswalks) { if (!cwByEdge.has(c.edgeId)) cwByEdge.set(c.edgeId, []); cwByEdge.get(c.edgeId).push(c); }
  const crosswalksOf = (edgeId) => cwByEdge.get(edgeId);
  const halfCache = new Map();
  const side = rightHand ? 1 : -1;

  // Sens unique (`edge.oneway` : 1 = de a vers b seulement, −1 = de b vers a) : toutes les voies vont dans le même sens et la chaussée est centrée.
  const lanesPerDir = (e) => (e.oneway ? Math.max(1, e.lanes || 1) : Math.max(1, Math.floor((e.lanes || 2) / 2)));
  const allows = (e, dir) => !e.oneway || e.oneway === dir;
  const laneWidth = (e) => (e.width || 8) / (e.lanes || 2);

  /** Segment de voie (mis en cache) : arête, sens (+1 : a→b, −1 : b→a), numéro de voie (0 = la plus proche du centre). */
  function segment(edgeId, dir, lane = 0) {
    const key = `${edgeId}:${dir}:${lane}`;
    let s = cache.get(key);
    if (s) return s;
    const e = edges.get(edgeId);
    let dx = e.bx - e.ax, dz = e.bz - e.az;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len; dz /= len;
    if (dir < 0) { dx = -dx; dz = -dz; }
    const off = e.oneway ? ((lane + 0.5) * laneWidth(e) - (e.width || 8) / 2) * side : (lane + 0.5) * laneWidth(e) * side;
    const ox = -dz * off, oz = dx * off; // droite × décalage
    const [sx, sz, sy, ex, ez, ey] = dir > 0 ? [e.ax, e.az, e.ay ?? 0, e.bx, e.bz, e.by ?? 0] : [e.bx, e.bz, e.by ?? 0, e.ax, e.az, e.ay ?? 0];
    s = {
      key, edge: e, edgeId, dir, lane, len,
      dx, dz, heading: Math.atan2(dx, dz),
      x0: sx + ox, z0: sz + oz, y0: sy, x1: ex + ox, z1: ez + oz, y1: ey,
      speed: e.speed || 12,
      from: dir > 0 ? e.a : e.b,   // id du nœud de départ
      to: dir > 0 ? e.b : e.a,     // id du nœud d'arrivée
    };
    cache.set(key, s);
    return s;
  }

  /** Abscisse curviligne s (m depuis le début) et écart latéral (>0 = à droite de la voie) d'un point. */
  function project(seg, x, z) {
    const rx = x - seg.x0, rz = z - seg.z0;
    return { s: rx * seg.dx + rz * seg.dz, lat: rx * -seg.dz + rz * seg.dx };
  }

  /** Comme `project`, sans allocation : écrit s et lat dans `out` (chemins chauds du conducteur). */
  function projectInto(seg, x, z, out) {
    const rx = x - seg.x0, rz = z - seg.z0;
    out.s = rx * seg.dx + rz * seg.dz; out.lat = rx * -seg.dz + rz * seg.dx;
    return out;
  }
  /** Comme `pointAt`, sans allocation : écrit x, z, y dans `out`. */
  function pointInto(seg, s, out) {
    const t = Math.min(1, Math.max(0, s / seg.len));
    out.x = seg.x0 + (seg.x1 - seg.x0) * t; out.z = seg.z0 + (seg.z1 - seg.z0) * t; out.y = seg.y0 + (seg.y1 - seg.y0) * t;
    return out;
  }

  function pointAt(seg, s) {
    const t = Math.min(1, Math.max(0, s / seg.len));
    return { x: seg.x0 + (seg.x1 - seg.x0) * t, z: seg.z0 + (seg.z1 - seg.z0) * t, y: seg.y0 + (seg.y1 - seg.y0) * t };
  }

  /** Demi-largeur de carrefour : moitié de la plus large route du nœud (la ligne d'arrêt est en retrait). */
  function nodeHalf(nodeId) {
    let h = halfCache.get(nodeId);
    if (h === undefined) {
      h = 0;
      for (const id of nodes.get(nodeId).edges) h = Math.max(h, (edges.get(id).width || 8) / 2);
      halfCache.set(nodeId, h);
    }
    return h;
  }

  const degree = (nodeId) => nodes.get(nodeId).edges.length;
  /** Carrefour réel (3 branches ou plus) : c'est là qu'on s'arrête et qu'on se partage le passage. */
  const isJunction = (nodeId) => { const n = nodes.get(nodeId); return n.signal || n.edges.length >= 3; };

  /**
   * Piège : parcourir `edgeId` dans le sens `dir` mène (en suivant les nœuds à une seule sortie) à un cul-de-sac pour la circulation, où le seul
   * choix serait un demi-tour. Sur une chaussée étroite la corde entre les deux voies (2 à 5 m) est plus courte que le rayon de braquage : la
   * voiture tourne en rond (orbite, rapportée par Inès, #460). Un cul-de-sac peut aussi venir d'un sens unique qui arrive au nœud. Les conducteurs
   * évitent les pièges tant qu’une autre sortie existe (`pickNext`) et ne roulent pas vers eux à l’apparition ; s’ils y vont quand même, demi-tour en
   * plusieurs manœuvres (kturn.js).
   */
  const trapCache = new Map();
  function isTrap(edgeId, dir) {
    const key = edgeId * 2 + (dir > 0 ? 1 : 0);
    let v = trapCache.get(key);
    if (v !== undefined) return v;
    v = false;
    let eid = edgeId, d = dir;
    for (let hop = 0; hop < 100; hop++) {
      const e = edges.get(eid), node = d > 0 ? e.b : e.a;
      const out = exits(node, eid);
      if (out.length === 1 && out[0].edgeId === eid) { v = true; break; } // seul le demi-tour : piège
      if (out.length !== 1) break;                                         // carrefour (ou rien) : pas un piège
      eid = out[0].edgeId; d = out[0].dir;
    }
    trapCache.set(key, v);
    return v;
  }

  /** Sorties possibles d'un nœud en venant de `fromEdgeId` : [{edgeId, dir}]. Demi-tour seulement en cul-de-sac. */
  // `allowRestricted` : les itinéraires voulus (missions, taxis) peuvent entrer dans une zone interdite ; la marche aléatoire non
  // (sauf pour en sortir quand on y est déjà).
  function exits(nodeId, fromEdgeId, allowRestricted = false) {
    const out = [];
    for (const id of nodes.get(nodeId).edges) {
      if (id === fromEdgeId) continue;
      if (!allowRestricted && restricted.has(id) && !restricted.has(fromEdgeId)) continue;
      const e = edges.get(id), dir = e.a === nodeId ? 1 : -1;
      if (allows(e, dir)) out.push({ edgeId: id, dir });
    }
    if (!out.length && fromEdgeId !== undefined) { // cul-de-sac : demi-tour si la route le permet
      const e = edges.get(fromEdgeId), dir = e.a === nodeId ? 1 : -1;
      if (allows(e, dir)) out.push({ edgeId: fromEdgeId, dir });
    }
    return out;
  }

  // ---------- Mouvements (une voie d'arrivée -> une voie de sortie) ----------
  // Un mouvement est un tracé lissé à travers le carrefour : une droite pour aller tout droit, une courbe de Bézier
  // quadratique pour tourner (point de contrôle = intersection des deux lignes de voie ; `leg` = longueur des
  // jambes de la courbe, plus grande pour les gros véhicules à grand rayon de braquage). Mis en cache.
  // Mis en cache sur la voie d'arrivée (par voie de sortie, puis par longueur de jambe) : pas de clé en chaîne, donc aucune allocation
  // quand la voiture redemande son tracé à chaque pas.
  function movement(seg, next, leg = 8) {
    const byNext = seg.moves || (seg.moves = new Map());
    let slot = byNext.get(next);
    if (!slot) byNext.set(next, (slot = []));
    const idx = leg >> 2;
    let m = slot[idx];
    if (m) return m;
    const key = seg.key + ">" + next.key + ":" + leg;
    const cross = seg.dx * next.dz - seg.dz * next.dx;
    const dot = seg.dx * next.dx + seg.dz * next.dz;
    const half = nodeHalf(seg.to);
    let pts, sA, sB, straight = false;
    if (Math.abs(cross) < 0.05) { // voies parallèles : tout droit (même sens) ou demi-tour (sens opposé) : simple corde
      // Les virages obtus (de 90° à ~126°) ne sont PAS des demi-tours : ils ont leur courbe (Issue #132).
      straight = dot > 0;
      sA = Math.max(0, seg.len - half); sB = Math.min(next.len, half);
      const A = pointAt(seg, sA), B = pointAt(next, sB);
      pts = [[A.x, A.z], [B.x, B.z]];
    } else {
      const rx = next.x0 - seg.x0, rz = next.z0 - seg.z0;
      const t1 = (rx * next.dz - rz * next.dx) / cross;   // position de l'apex sur la voie d'arrivée
      const t2 = (rx * seg.dz - rz * seg.dx) / cross;     // et sur la voie de sortie
      // La jambe ne dépend pas de la longueur de l'arête de sortie : une arête très courte (jonctions rapprochées) rendrait
      // le virage plus serré que le rayon de braquage et la voiture tournerait en rond (Issue #132).
      const c = Math.max(2, Math.min(leg, t1 - 0.5));
      sA = t1 - c; sB = t2 + c;
      const P = [seg.x0 + seg.dx * t1, seg.z0 + seg.dz * t1];
      const A = [seg.x0 + seg.dx * sA, seg.z0 + seg.dz * sA];
      const B = [next.x0 + next.dx * sB, next.z0 + next.dz * sB];
      pts = [];
      for (let i = 0; i <= 6; i++) {
        const u = i / 6, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), d = u * u;
        pts.push([a * A[0] + b * P[0] + d * B[0], a * A[1] + b * P[1] + d * B[1]]);
      }
    }
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    m = { key, seg, next, pts, cum, len: cum[cum.length - 1], sA, sB, straight, turn: Math.abs(wrapPi(next.heading - seg.heading)) };
    slot[idx] = m;
    return m;
  }
  /** Point à l'abscisse u (m) depuis le début du tracé ; au-delà de la fin, on suit la voie de sortie. */
  function pathAt(m, u) {
    if (u >= m.len) return pointAt(m.next, m.sB + (u - m.len));
    const i = Math.min(m.pts.length - 2, m.cum.findIndex((c) => c > u) - 1);
    const k = i < 0 ? 0 : i;
    const t = (u - m.cum[k]) / ((m.cum[k + 1] - m.cum[k]) || 1);
    const a = m.pts[k], b = m.pts[k + 1];
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t };
  }
  /** Comme `pathAt`, sans allocation : écrit x, z dans `out`. */
  function pathInto(m, u, out) {
    if (u >= m.len) { const sg = m.next, t = Math.min(1, Math.max(0, (m.sB + (u - m.len)) / sg.len)); out.x = sg.x0 + (sg.x1 - sg.x0) * t; out.z = sg.z0 + (sg.z1 - sg.z0) * t; return out; }
    let k = 0;
    while (k < m.pts.length - 2 && m.cum[k + 1] <= u) k++;
    const t = (u - m.cum[k]) / ((m.cum[k + 1] - m.cum[k]) || 1), a = m.pts[k], b = m.pts[k + 1];
    out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t;
    return out;
  }
  /** Abscisse du point du tracé le plus proche de (x, z). */
  function pathProject(m, x, z) {
    let best = Infinity, bu = 0;
    for (let i = 0; i < m.pts.length - 1; i++) {
      const a = m.pts[i], b = m.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
      const qx = a[0] + dx * t - x, qz = a[1] + dz * t - z, d2 = qx * qx + qz * qz;
      if (d2 < best) { best = d2; bu = m.cum[i] + t * Math.sqrt(l2); }
    }
    return bu;
  }

  // ---------- Arrêts de bus et de taxi ----------
  // Un arrêt = un point sur une voie (la plus à droite), au milieu d'un long tronçon d'avenue, dans un sens de circulation.
  // Un tronçon d'avenue sur trois en reçoit, dans les deux sens. `stops` peut être fourni de l'extérieur (même format).
  const stopList = stops ?? [];
  if (!stops) {
    for (const e of edges.values()) {
      if (!((e.width || 0) >= 12 && e.length >= 90) || (Math.imul(e.id + 1, 2654435761) >>> 0) % 3 !== 0) continue;
      for (const dir of [1, -1]) {
        if (!allows(e, dir)) continue;
        const lane = lanesPerDir(e) - 1, seg = segment(e.id, dir, lane), s = seg.len / 2, pt = pointAt(seg, s);
        stopList.push({ id: `stop-${e.id}${dir > 0 ? "a" : "b"}`, edgeId: e.id, dir, lane, s, x: pt.x, y: pt.y, z: pt.z, heading: seg.heading });
      }
    }
  }
  const stopsByEdge = new Map();
  for (const st of stopList) { const k = st.edgeId * 2 + (st.dir > 0 ? 1 : 0); if (!stopsByEdge.has(k)) stopsByEdge.set(k, []); stopsByEdge.get(k).push(st); }
  const stopsOf = (seg) => stopsByEdge.get(seg.edgeId * 2 + (seg.dir > 0 ? 1 : 0));

  // ---------- Places de stationnement ----------
  // Bord de trottoir des rues (pas des avenues : leur voie extérieure sert à rouler), des deux côtés, tous les 6,5 m, une roue sur le trottoir (centre à largeur/2 − 0,4 m de l'axe), à l'écart des
  // carrefours (demi-largeur + 16 m : passages piétons et feux) ; le véhicule garé est dans le sens de circulation du côté où il est.
  // Mesuré : des voitures posées sur ces places ne gênent pas la circulation (aucun arrêt, aucun contact), contrairement à des voitures
  // posées dans la voie. Calculé à la première demande.
  let parkingCache = null;
  function parkingSpots() {
    if (parkingCache) return parkingCache;
    parkingCache = [];
    for (const e of edges.values()) {
      if (e.type !== "street" || (e.width || 0) > 11 || e.length < 50) continue;
      for (const dir of [1, -1]) {
        if (!allows(e, dir)) continue;
        const seg = segment(e.id, dir, 0);
        const extra = ((e.width || 10) / 2 - 0.4) - 0.5 * laneWidth(e); // de l'axe de la voie au centre du véhicule garé : une roue sur le trottoir, comme en ville (laisse 0,4 m de jeu aux voitures qui passent)
        const from = nodeHalf(seg.from) + 16, to = seg.len - nodeHalf(seg.to) - 16;
        let k = 0;
        for (let s = from; s <= to; s += 6.5, k++) {
          const p = pointAt(seg, s);
          parkingCache.push({ id: `park-${e.id}${dir > 0 ? "a" : "b"}-${k}`, edgeId: e.id, dir, s, x: p.x - seg.dz * extra * side, y: p.y, z: p.z + seg.dx * extra * side, heading: seg.heading });
        }
      }
    }
    return parkingCache;
  }

  // ---------- Itinéraires ----------
  function nearestNode(x, z) {
    let best = null, bd = Infinity;
    for (const n of nodes.values()) { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = n; } }
    return best;
  }
  /**
   * Plus court chemin (par temps de parcours) depuis `nodeId`, en arrivant par `fromEdgeId` (pas de demi-tour sauf cul-de-sac),
   * jusqu'au nœud `targetId`. Renvoie [{edgeId, dir}] (vide si on y est déjà), ou null si inaccessible.
   */
  function route(nodeId, fromEdgeId, targetId) {
    if (nodeId === targetId) return [];
    const dist = new Map(), prev = new Map(), open = [];
    const keyOf = (edgeId, dir) => edgeId * 2 + (dir > 0 ? 1 : 0);
    const push = (item) => { open.push(item); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p].c <= open[i].c) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < open.length && open[l].c < open[m].c) m = l; if (r < open.length && open[r].c < open[m].c) m = r; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } } return top; };
    const cost = (e) => e.length / (e.speed || 12);
    for (const o of exits(nodeId, fromEdgeId, true)) { const e = edges.get(o.edgeId), k = keyOf(o.edgeId, o.dir); dist.set(k, cost(e)); prev.set(k, null); push({ k, c: cost(e), edgeId: o.edgeId, dir: o.dir }); }
    while (open.length) {
      const cur = pop();
      if (cur.c > dist.get(cur.k)) continue;
      const e = edges.get(cur.edgeId), end = cur.dir > 0 ? e.b : e.a;
      if (end === targetId) {
        const out = [];
        for (let k = cur.k; k !== null; k = prev.get(k)) out.push({ edgeId: k >> 1, dir: k & 1 ? 1 : -1 });
        return out.reverse();
      }
      for (const o of exits(end, cur.edgeId, true)) {
        const k = keyOf(o.edgeId, o.dir), c = cur.c + cost(edges.get(o.edgeId));
        if (c < (dist.get(k) ?? Infinity)) { dist.set(k, c); prev.set(k, cur.k); push({ k, c, edgeId: o.edgeId, dir: o.dir }); }
      }
    }
    return null;
  }
  /** Voie la plus proche d'un point et d'un cap (pour mettre un véhicule existant sous contrôle du trafic). */
  function nearestLane(x, z, heading, maxDist = 8) {
    const fx = Math.sin(heading), fz = Math.cos(heading);
    let best = null, bd = maxDist;
    for (const e of edges.values()) {
      const dir = (e.bx - e.ax) * fx + (e.bz - e.az) * fz >= 0 ? 1 : -1;
      if (!allows(e, dir)) continue;
      for (let lane = 0; lane < lanesPerDir(e); lane++) {
        const seg = segment(e.id, dir, lane), p = project(seg, x, z);
        if (p.s < 0 || p.s > seg.len) continue;
        const d = Math.abs(p.lat);
        if (d < bd) { bd = d; best = { seg, s: p.s }; }
      }
    }
    return best;
  }

  return { parkingSpots, projectInto, pointInto, pathInto, isRestricted, allows, stops: stopList, stopsOf, crosswalksOf, nearestNode, route, nearestLane, nodes, edges, movement, pathAt, pathProject, segment, project, pointAt, nodeHalf, degree, isJunction, exits, isTrap, lanesPerDir, laneWidth };
}
