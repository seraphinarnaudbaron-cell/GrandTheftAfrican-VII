// Graphe de routes : nœuds, arêtes, blocs constructibles.
// Construit à partir de la carte et de la hauteur brute. Pas de dépendance à Three.js.
//
// Nœud : { id, x, y, z, edges:[idArête], kind:'intersection'|'bend'|'end', signal:boolean }
// Arête : { id, a, b (ids de nœuds), type, width, lanes, speed, length, flatten, ax,az,bx,bz,... }
// Les arêtes sont des segments droits. Les routes de campagne sont des suites de segments.

import { ROAD_TYPES } from "./map.js";
import { clamp } from "./noise.js";
import { catmullRom } from "./spline.js";

export function buildRoadGraph(map, field) {
  const nodes = [];
  const edges = [];

  const addNode = (x, z, y) => {
    const n = { id: nodes.length, x, y: y ?? field.baseHeight(x, z), z, edges: [], kind: "bend", signal: false };
    nodes.push(n);
    return n;
  };
  const addEdge = (na, nb, type, flatten) => {
    const T = ROAD_TYPES[type];
    const e = {
      id: edges.length, a: na.id, b: nb.id, type,
      width: T.width, lanes: T.lanes, speed: T.speed, flatten: flatten ?? T.flatten,
      length: Math.hypot(nb.x - na.x, nb.z - na.z),
    };
    na.edges.push(e.id); nb.edges.push(e.id);
    edges.push(e);
    return e;
  };

  /** Haut de berge de la rivière la plus proche : niveau de l'eau local + hauteur de berge (là où le sol se raccorde au pont). */
  const bankTop = (x, z) => field.riverNearest(x, z).level + map.river.bank;
  /**
   * Arête de pont entre deux nœuds dont la hauteur `y` est celle de leur berge (bankTop) : le sol se raccorde exactement à
   * chaque extrémité, le tablier est en légère pente entre les deux (l'eau descend le long de la rivière).
   * Pas d'aplanissement : le lit reste creusé dessous.
   */
  const addBridge = (na, nb, type, river) => {
    const e = addEdge(na, nb, type, false);
    e.bridge = true; e.river = river;
    e.deckA = na.y; e.deckB = nb.y; e.deckY = (na.y + nb.y) / 2;
    e.waterY = field.riverNearest((na.x + nb.x) / 2, (na.z + nb.z) / 2).level;
    return e;
  };

  // ---- Grille urbaine -------------------------------------------------------
  const { spacing, half } = map.grid;
  const coords = [];
  for (let c = -half; c <= half; c += spacing) coords.push(c);
  const grid = coords.map((x) => coords.map((z) => addNode(map.city.x + x, map.city.z + z, map.city.height)));
  const lineType = (c) => (Math.abs(c) % 400 === 0 ? "avenue" : "street");
  for (let i = 0; i < coords.length; i++) {
    for (let j = 0; j < coords.length; j++) {
      if (i + 1 < coords.length) addEdge(grid[i][j], grid[i + 1][j], lineType(coords[j])); // le long de x, ligne z = coords[j]
      if (j + 1 < coords.length) addEdge(grid[i][j], grid[i][j + 1], lineType(coords[i])); // le long de z, ligne x = coords[i]
    }
  }
  const gridNode = (cx, cz) => grid[coords.indexOf(cx)][coords.indexOf(cz)];
  const gridIds = new Set(grid.flat().map((n) => n.id));

  // Tronçon droit de STUB m depuis (ou vers) un nœud, dans la direction (dx, dz) : fait partir et arriver les routes
  // hors grille à l'équerre. La circulation (poursuite de trajectoire) tourne en rond autour d'un carrefour quand la route
  // de sortie part trop de travers ; la grille urbaine, toujours à 90°, n'a pas ce problème. Voir test/traffic-sim.mjs.
  const STUB = 36;
  const BRIDGE_HALF = 18; // demi-longueur d'un pont : le lit creusé fait ±11 m autour de l'axe de la rivière
  const stub = (n, dx, dz) => ({ x: n.x + dx * STUB, z: n.z + dz * STUB });
  /** Direction unitaire d'une chaîne au nœud donné (tangente moyenne entre voisins), et sa perpendiculaire côté z croissant. */
  const perpAt = (res, node) => {
    const i = res.chain.indexOf(node), a = res.chain[Math.max(i - 1, 0)], b = res.chain[Math.min(i + 1, res.chain.length - 1)];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    let px = -(b.z - a.z) / l, pz = (b.x - a.x) / l;
    if (pz < 0) { px = -px; pz = -pz; }
    return { x: px, z: pz };
  };

  // ---- Périphérique : octogone autour de la grille, relié par des rues ---------
  // Les nœuds prennent la hauteur naturelle du sol ; le sol est aplani sous le périphérique (flatten).
  const RH = map.ring.half, RC = map.ring.corner;
  const sideCoords = [-RC, ...coords.filter((c) => Math.abs(c) < RC), RC];
  const asc = sideCoords, desc = [...sideCoords].reverse();
  const ringSpec = []; // { x, z, g: nœud de grille à relier ou null }
  for (const z of asc) ringSpec.push({ x: RH, z, g: Math.abs(z) < RC ? gridNode(half, z) : null });
  ringSpec.push({ x: (RH + RC) / 2, z: (RH + RC) / 2, g: null });
  for (const x of desc) ringSpec.push({ x, z: RH, g: Math.abs(x) < RC ? gridNode(x, half) : null });
  ringSpec.push({ x: -(RH + RC) / 2, z: (RH + RC) / 2, g: null });
  for (const z of desc) ringSpec.push({ x: -RH, z, g: Math.abs(z) < RC ? gridNode(-half, z) : null });
  ringSpec.push({ x: -(RH + RC) / 2, z: -(RH + RC) / 2, g: null });
  for (const x of asc) ringSpec.push({ x, z: -RH, g: Math.abs(x) < RC ? gridNode(x, -half) : null });
  ringSpec.push({ x: (RH + RC) / 2, z: -(RH + RC) / 2, g: null });
  const ring = ringSpec.map((p) => addNode(map.city.x + p.x, map.city.z + p.z));
  const ringAt = (x, z) => ring.find((n) => n.x === map.city.x + x && n.z === map.city.z + z);
  ring.forEach((n, i) => {
    addEdge(n, ring[(i + 1) % ring.length], "avenue", true);
    if (ringSpec[i].g) addEdge(ringSpec[i].g, n, "street", false); // rue de liaison grille <-> périphérique
  });
  const ringIds = new Set(ring.map((n) => n.id));

  // ---- Routes hors ville : chaînes de segments ------------------------------
  /** Construit une route lissée. `ctrl` : points de contrôle. Les extrémités peuvent être des nœuds existants. */
  function buildChain(ctrl, type, startNode, endNode, flatten) {
    const dense = catmullRom(ctrl, 60);
    const chain = [];
    const ctrlNodes = [];
    dense.forEach((p, i) => {
      let node;
      if (i === 0 && startNode) node = startNode;
      else if (i === dense.length - 1 && endNode) node = endNode;
      else node = addNode(p.x, p.z);
      chain.push(node);
      if (p.ctrl >= 0) ctrlNodes[p.ctrl] = node;
    });
    // Lisse les hauteurs le long de la route (extrémités fixes) pour éviter les à-coups.
    let ys = chain.map((n) => n.y);
    for (let pass = 0; pass < 8; pass++) {
      const next = ys.slice();
      for (let i = 1; i < ys.length - 1; i++) next[i] = (ys[i - 1] + 2 * ys[i] + ys[i + 1]) / 4;
      ys = next;
    }
    chain.forEach((n, i) => { if (i > 0 && i < chain.length - 1) n.y = ys[i]; });
    for (let i = 0; i < chain.length - 1; i++) addEdge(chain[i], chain[i + 1], type, flatten);
    return { chain, ctrlNodes };
  }

  // Autoroute vers l'est depuis le bout de l'avenue z = 0.
  const east = ringAt(RH, 0);
  const hw = buildChain(
    [{ x: east.x, z: east.z }, stub(east, 1, 0), { x: 600, z: 15 }, { x: 720, z: 90 }, { x: 900, z: 40 }, { x: 1080, z: -120 }, { x: 1190, z: -200 }],
    "highway", east, null);
  // Route de campagne vers les contreforts de la montagne.
  const fork = hw.ctrlNodes[4]; // (900, 40)
  buildChain(
    [{ x: fork.x, z: fork.z }, { x: 940, z: -130 }, { x: 985, z: -250 }, { x: 960, z: -340 }],
    "country", fork, null);
  // Route côtière nord-sud, le long de la plage (à ~170 m de la côte).
  const coastCtrl = [];
  for (let z = -1200; z <= 1200; z += 100) coastCtrl.push({ x: field.coastX(z) + 170, z });
  // Pont sur l'émissaire : on cherche où il croise la route côtière (polygone de contrôle), puis on coupe la route en deux
  // chaînes de part et d'autre d'une arête de pont de 36 m, perpendiculaire à la rivière.
  const outflow = field.rivers[1].points;
  let crossing = null;
  for (let i = 0; i + 1 < outflow.length && !crossing; i++) {
    for (let k = 0; k + 1 < coastCtrl.length && !crossing; k++) {
      const p = outflow[i], q = outflow[i + 1], r = coastCtrl[k], c2 = coastCtrl[k + 1];
      const d1x = q.x - p.x, d1z = q.z - p.z, d2x = c2.x - r.x, d2z = c2.z - r.z, den = d1x * d2z - d1z * d2x;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((r.x - p.x) * d2z - (r.z - p.z) * d2x) / den, u = ((r.x - p.x) * d1z - (r.z - p.z) * d1x) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
        const len = Math.hypot(d2x, d2z);
        crossing = { x: p.x + d1x * t, z: p.z + d1z * t, level: p.level + (q.level - p.level) * t, dx: d2x / len, dz: d2z / len, along: u * len, len };
      }
    }
  }
  if (crossing && (crossing.along - BRIDGE_HALF < 6 || crossing.along + BRIDGE_HALF > crossing.len - 6)) {
    throw new Error(`pont de la côtière trop près d'un point de contrôle (${crossing.along.toFixed(0)} m sur ${crossing.len.toFixed(0)} m) : déplacer l'embouchure`);
  }
  let cr;
  if (crossing) {
    const sx = crossing.x - crossing.dx * BRIDGE_HALF, sz = crossing.z - crossing.dz * BRIDGE_HALF;
    const ex = crossing.x + crossing.dx * BRIDGE_HALF, ez = crossing.z + crossing.dz * BRIDGE_HALF;
    const cS = addNode(sx, sz, bankTop(sx, sz)), cE = addNode(ex, ez, bankTop(ex, ez));
    // les points de contrôle de la partie nord gardent leurs indices (utilisés plus bas pour les jonctions)
    cr = buildChain([...coastCtrl.filter((p) => p.z < cS.z - 20), { x: cS.x, z: cS.z }], "coastal", null, cS);
    buildChain([{ x: cE.x, z: cE.z }, ...coastCtrl.filter((p) => p.z > cE.z + 20)], "coastal", cE, null);
    addBridge(cS, cE, "coastal", "émissaire");
  } else {
    cr = buildChain(coastCtrl, "coastal", null, null);
  }
  const coastMid = cr.ctrlNodes[coastCtrl.findIndex((p) => p.z === 0)];
  // Liaison ville <-> route côtière depuis le bout de l'avenue ouest.
  const west = ringAt(-RH, 0);
  buildChain([{ x: west.x, z: west.z }, stub(west, -1, 0), { x: coastMid.x + STUB, z: coastMid.z }, { x: coastMid.x, z: coastMid.z }], "street", west, coastMid, true);
  // Routes de campagne nord et sud : périphérique -> route côtière.
  for (const s of [1, -1]) {
    const start = ringAt(0, s * RH);
    const coastNode = cr.ctrlNodes[coastCtrl.findIndex((p) => p.z === s * 800)];
    buildChain([
      { x: start.x, z: start.z }, stub(start, 0, s), { x: -90, z: s * 640 }, { x: -260, z: s * 740 }, { x: -420, z: s * 790 },
      { x: coastNode.x + STUB, z: coastNode.z }, { x: coastNode.x, z: coastNode.z },
    ], "country", start, coastNode);
  }

  // ---- Village : grille 3×3 sur un plateau plat, relié à l'autoroute ---------
  const TW = map.town, tcoords = [-TW.spacing, 0, TW.spacing];
  const townGrid = tcoords.map((dx) => tcoords.map((dz) => addNode(TW.x + dx, TW.z + dz, field.townLevel)));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    if (i + 1 < 3) addEdge(townGrid[i][j], townGrid[i + 1][j], "street", false);
    if (j + 1 < 3) addEdge(townGrid[i][j], townGrid[i][j + 1], "street", false);
  }
  const townIds = new Set(townGrid.flat().map((n) => n.id));
  const townNorth = townGrid[1][0]; // (x = centre, z = centre - spacing)
  const vroad = buildChain([
    { x: townNorth.x, z: townNorth.z }, { x: 1010, z: 420 }, { x: 980, z: 250 }, { x: 935, z: 120 }, { x: fork.x, z: fork.z },
  ], "country", townNorth, fork);

  // ---- Pont : route autoroute <-> village qui franchit le ruisseau ------------------
  // Le tablier est perpendiculaire au ruisseau, ±18 m autour de son axe ; chaque extrémité est au haut de sa berge
  // (niveau de l'eau local + hauteur de berge) : les routes d'approche rejoignent donc le sol sans marche.
  const rp = field.riverPoints;
  const X = rp.reduce((best, p) => (Math.hypot(p.x - 825, p.z - 345) < Math.hypot(best.x - 825, best.z - 345) ? p : best));
  const xi = rp.indexOf(X), ra = rp[Math.max(xi - 1, 0)], rb = rp[Math.min(xi + 1, rp.length - 1)];
  const tl = Math.hypot(rb.x - ra.x, rb.z - ra.z);
  let bnx = -(rb.z - ra.z) / tl, bnz = (rb.x - ra.x) / tl;
  if (bnx + bnz < 0) { bnx = -bnx; bnz = -bnz; } // orienté vers le sud-est
  const bsx = X.x - bnx * BRIDGE_HALF, bsz = X.z - bnz * BRIDGE_HALF, bex = X.x + bnx * BRIDGE_HALF, bez = X.z + bnz * BRIDGE_HALF;
  const bS = addNode(bsx, bsz, bankTop(bsx, bsz)), bE = addNode(bex, bez, bankTop(bex, bez));
  const hwJunction = hw.ctrlNodes[3]; // (720, 90) : l'embranchement du pont, à l'équerre de l'autoroute
  const hp = perpAt(hw, hwJunction), hwStub = stub(hwJunction, hp.x, hp.z);
  buildChain([{ x: hwJunction.x, z: hwJunction.z }, hwStub, { x: 770, z: 260 }, { x: bS.x, z: bS.z }], "country", hwJunction, bS);
  addBridge(bS, bE, "country", "ruisseau");
  buildChain([{ x: bE.x, z: bE.z }, { x: 895, z: 405 }, { x: vroad.ctrlNodes[1].x - STUB, z: vroad.ctrlNodes[1].z }, { x: vroad.ctrlNodes[1].x, z: vroad.ctrlNodes[1].z }], "country", bE, vroad.ctrlNodes[1]);

  // Route du désert : du village vers le sud à travers les dunes, jusqu'au bord de la carte.
  const townSouth = townGrid[1][2];
  buildChain([
    { x: townSouth.x, z: townSouth.z }, stub(townSouth, 0, 1), { x: 900, z: 880 }, { x: 760, z: 1000 }, { x: 700, z: 1100 }, { x: 690, z: 1200 },
  ], "country", townSouth, null);

  // Base militaire : route d'accès depuis le périphérique nord jusqu'au portail (milieu du côté sud du plateau).
  const BSE = map.base, gate = addNode(BSE.x, BSE.z + BSE.halfZ, field.baseLevel);
  gate.gate = true;
  const baseRingNode = ringAt(BSE.x, -RH);
  buildChain([
    { x: baseRingNode.x, z: baseRingNode.z }, stub(baseRingNode, 0, -1), { x: BSE.x + 6, z: -640 }, { x: BSE.x - 4, z: -760 },
    stub(gate, 0, 1), { x: gate.x, z: gate.z },
  ], "country", baseRingNode, gate);

  // ---- Rond-point au carrefour de l'autoroute (900, 40) ---------------------------------------------
  // Voie circulaire à sens unique, ANTI-HORAIRE vu de dessus (circulation à droite), branches radiales. Contrat de Gaia
  // (claude/gaia.md) : `edge.oneway = 1` = de a vers b seulement, priorité à l'anneau à l'entrée ; sa référence : anneau de
  // 24 m de rayon, nœuds tous les ≤ 45°, arêtes width 9 / lanes 1 / speed 8. Le nœud d'origine devient le 1er nœud de
  // l'anneau (ids contigus, aucun nœud isolé). Validé avec test/traffic-sim.mjs (points "rond-point").
  const roundabouts = [];
  function makeRoundabout(center, radius) {
    const cx = center.x, cz = center.z, cy = center.y;
    // angle mesuré comme sur la carte (nord en haut, z vers le sud) : θ croissant = anti-horaire
    const arms = center.edges.map((id) => {
      const e = edges[id], other = nodes[e.a === center.id ? e.b : e.a];
      return { e, centerIsA: e.a === center.id, theta: Math.atan2(-(other.z - cz), other.x - cx) };
    }).sort((p, q) => p.theta - q.theta);
    const at = (th) => [cx + Math.cos(th) * radius, cz - Math.sin(th) * radius];
    const ring = [];
    center.edges = [];
    arms.forEach((arm, i) => {
      const next = arms[(i + 1) % arms.length];
      let d = next.theta - arm.theta; if (d <= 0) d += Math.PI * 2;
      let node;
      if (i === 0) { node = center; [node.x, node.z] = at(arm.theta); } else node = addNode(...at(arm.theta), cy);
      arm.node = node; ring.push(node);
      const extra = Math.max(0, Math.ceil((d * 180) / Math.PI / 45) - 1);
      for (let k = 1; k <= extra; k++) ring.push(addNode(...at(arm.theta + (d * k) / (extra + 1)), cy));
    });
    for (const arm of arms) {
      if (arm.centerIsA) arm.e.a = arm.node.id; else arm.e.b = arm.node.id;
      arm.node.edges.push(arm.e.id);
      arm.e.length = Math.hypot(nodes[arm.e.b].x - nodes[arm.e.a].x, nodes[arm.e.b].z - nodes[arm.e.a].z);
    }
    ring.forEach((n, k) => {
      const e = addEdge(n, ring[(k + 1) % ring.length], "street", true);
      e.width = 9; e.lanes = 1; e.speed = 8; e.oneway = 1; e.roundabout = true;
    });
    for (const n of ring) n.roundabout = true;
    roundabouts.push({ x: cx, z: cz, y: cy, radius, island: radius - 4.5 - 1, nodeIds: ring.map((n) => n.id), arms: arms.length });
  }
  makeRoundabout(fork, 24);

  // ---- Classification des nœuds --------------------------------------------
  for (const n of nodes) {
    const deg = n.edges.length;
    n.kind = deg >= 3 ? "intersection" : deg === 2 ? "bend" : "end";
    n.signal = deg >= 3 && (gridIds.has(n.id) || ringIds.has(n.id)) && !townIds.has(n.id);
  }
  // ---- Passages piétons : un par branche des carrefours à feux (grille et périphérique) ------
  // `roadDir` : sens de la branche (du carrefour vers l'extérieur). `walkDir` : sens de traversée (perpendiculaire à
  // la route, vers la gauche de roadDir) ; a -> b suit walkDir. a et b sont côté trottoir (bord de chaussée + 1,5 m).
  const CW_LEN = 3, CW_SETBACK = 3, WALK_MARGIN = 1.5;
  const crosswalks = [];
  for (const n of nodes) {
    if (!n.signal) continue;
    let maxHalf = 0;
    for (const eid of n.edges) maxHalf = Math.max(maxHalf, edges[eid].width / 2);
    for (const eid of n.edges) {
      const e = edges[eid];
      if (e.length < 30) continue; // le passage est à demi-largeur + 4,5 m (≈ 13 m) du carrefour : 30 m suffisent
      const out = e.a === n.id ? { x: (nodes[e.b].x - n.x) / e.length, z: (nodes[e.b].z - n.z) / e.length } : { x: (nodes[e.a].x - n.x) / e.length, z: (nodes[e.a].z - n.z) / e.length };
      const s = maxHalf + CW_SETBACK + CW_LEN / 2;
      const cx = n.x + out.x * s, cz = n.z + out.z * s;
      const wx = -out.z, wz = out.x, half = e.width / 2 + WALK_MARGIN;
      const other = nodes[e.a === n.id ? e.b : e.a];
      crosswalks.push({
        id: crosswalks.length, nodeId: n.id, edgeId: e.id, type: e.type, signal: true,
        x: cx, y: n.y + (other.y - n.y) * (s / e.length), z: cz,
        roadDir: { x: out.x, z: out.z }, walkDir: { x: wx, z: wz },
        length: e.width, width: CW_LEN, // longueur = largeur de la chaussée traversée, width = épaisseur du zébra
        a: { x: cx - wx * half, z: cz - wz * half }, b: { x: cx + wx * half, z: cz + wz * half },
      });
    }
  }

  // Géométrie des arêtes (pour les requêtes).
  for (const e of edges) {
    const a = nodes[e.a], b = nodes[e.b];
    e.ax = a.x; e.ay = a.y; e.az = a.z; e.bx = b.x; e.by = b.y; e.bz = b.z;
    e.dirX = (b.x - a.x) / e.length; e.dirZ = (b.z - a.z) / e.length;
  }

  // ---- Blocs constructibles (pour Fidel) ------------------------------------
  const blocks = [];
  const margin = 3; // trottoir
  for (let i = 0; i + 1 < coords.length; i++) {
    for (let j = 0; j + 1 < coords.length; j++) {
      const hwX0 = ROAD_TYPES[lineType(coords[i])].width / 2 + margin;
      const hwX1 = ROAD_TYPES[lineType(coords[i + 1])].width / 2 + margin;
      const hwZ0 = ROAD_TYPES[lineType(coords[j])].width / 2 + margin;
      const hwZ1 = ROAD_TYPES[lineType(coords[j + 1])].width / 2 + margin;
      const minX = map.city.x + coords[i] + hwX0, maxX = map.city.x + coords[i + 1] - hwX1;
      const minZ = map.city.z + coords[j] + hwZ0, maxZ = map.city.z + coords[j + 1] - hwZ1;
      const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
      blocks.push({
        id: blocks.length, minX, maxX, minZ, maxZ, cx, cz, y: map.city.height, margin,
        district: Math.max(Math.abs(cx - map.city.x), Math.abs(cz - map.city.z)) < map.city.core ? "downtown" : "residential",
      });
    }
  }

  // Blocs du village : traités comme résidentiels par la ville (district), repérables par area.
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const m = ROAD_TYPES.street.width / 2 + margin;
    const minX = TW.x + tcoords[i] + m, maxX = TW.x + tcoords[i + 1] - m;
    const minZ = TW.z + tcoords[j] + m, maxZ = TW.z + tcoords[j + 1] - m;
    blocks.push({ id: blocks.length, minX, maxX, minZ, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, y: field.townLevel, district: "residential", area: "village", margin });
  }
  for (const b of blocks) b.area ??= "city";
  // Le village déclare sa propre marge (3 m) ; `margin` = largeur du trottoir autour du bloc.

  // ---- Requêtes -------------------------------------------------------------
  function closestOnEdge(e, x, z) {
    const t = clamp(((x - e.ax) * e.dirX + (z - e.az) * e.dirZ) / e.length, 0, 1);
    const px = e.ax + e.dirX * e.length * t, pz = e.az + e.dirZ * e.length * t;
    return { t, x: px, y: e.ay + (e.by - e.ay) * t, z: pz, distance: Math.hypot(x - px, z - pz) };
  }

  return {
    nodes, edges, blocks, crosswalks, roundabouts, gridNodeIds: gridIds, ringNodeIds: ringIds,
    getNode: (id) => nodes[id],
    getEdge: (id) => edges[id],
    /** Voisins d'un nœud : [{ node, edge }]. */
    neighbors(id) {
      return nodes[id].edges.map((eid) => {
        const e = edges[eid];
        return { node: nodes[e.a === id ? e.b : e.a], edge: e };
      });
    },
    /** Nœud le plus proche de (x, z). `filter(node)` optionnel. Balayage linéaire (~300 nœuds). */
    nearestNode(x, z, filter) {
      let best = null, bd = Infinity;
      for (const n of nodes) {
        if (filter && !filter(n)) continue;
        const d = (n.x - x) ** 2 + (n.z - z) ** 2;
        if (d < bd) { bd = d; best = n; }
      }
      return best;
    },
    /** Arête la plus proche : { edge, t, x, y, z, distance } ou null. Balayage linéaire (~330 arêtes). */
    nearestEdge(x, z) {
      let best = null;
      for (const e of edges) {
        // Rejet rapide par boîte englobante élargie.
        const m = e.width + 60;
        if (x < Math.min(e.ax, e.bx) - m || x > Math.max(e.ax, e.bx) + m || z < Math.min(e.az, e.bz) - m || z > Math.max(e.az, e.bz) + m) continue;
        const c = closestOnEdge(e, x, z);
        if (!best || c.distance < best.distance) best = { edge: e, ...c };
      }
      return best;
    },
    /** Passage piéton le plus proche : { crosswalk, distance } ou null (au-delà de `maxDist`, défaut illimité). */
    nearestCrosswalk(x, z, maxDist = Infinity) {
      let best = null;
      for (const c of crosswalks) {
        const d = Math.hypot(c.x - x, c.z - z);
        if (d <= maxDist && (!best || d < best.distance)) best = { crosswalk: c, distance: d };
      }
      return best;
    },
    /** Si (x, z) est sur la chaussée : l'arête, sinon null. */
    roadAt(x, z) {
      const r = this.nearestEdge(x, z);
      return r && r.distance <= r.edge.width / 2 ? r.edge : null;
    },
  };
}
