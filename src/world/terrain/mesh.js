// Maillage Three.js du terrain : chunks de sol (couleurs de sommets), routes, eau.
// Le sol est découpé en chunks de map.chunkSize m (frustum culling automatique par Three).
// Les normales viennent de getNormalAt : pas de couture visible entre chunks.

import * as THREE from "../../render/three.js";
import { ROAD_TYPES } from "./map.js";
import { GROUND } from "../../style/palettes.js";
import { groundColorLinear } from "../../style/index.js";
import { applyGroundDetail } from "../../art/buildings/ground-detail.js";
import { clamp, smoothstep } from "./noise.js";
import { createWaterLook } from "./water.js";
import { buildRealRoads, buildRealBuildings } from "./vercors-mesh.js";

const C = (hex) => new THREE.Color(hex);

// Palette sol / route / eau de la direction artistique (D5, Urus) : `GROUND` dans src/style/palettes.js.
// Règle du guide : pas de noir ni de blanc purs, lisible en niveaux de gris (l'asphalte était à ~11/255).
const COL = {
  militaryWall: C(0x6b6f63),
  grass: C(GROUND.grass),
  sidewalk: C(GROUND.sidewalk), curb: C(GROUND.curb), concrete: C(0x8d8c86), asphalt: C(GROUND.asphalt), dashWhite: C(GROUND.roadMarking), dashYellow: C(GROUND.roadMarkingYellow),
};
// Couleur du sol : bibliothèque de style (D5, Urus : `groundColorLinear`, src/style/ground-colors.js, Issues #236 et #296). Elle rend des
// valeurs LINÉAIRES (comme `THREE.Color`) et ne connaît pas le terrain : on lui passe ses entrées (zone, pente, poids urbains, côte). Objets
// de travail réutilisés : aucune allocation par sommet.
const gIn = { x: 0, z: 0, h: 0, slope: 0, zone: "", desertW: 0, lakeDepth: 0, urbanW: 0, residential: 0, coast: 0, beachWidth: 0 };
const gOut = [0, 0, 0];

const tmp = new THREE.Color(); // couleur de travail réutilisée par la fabrique de chunks

/** Couleur du sol en (x, z) : écrit dans `out`. */
export function groundColor(t, x, z, h, normal, out) { // exportée pour test/ground-profile.mjs et les tests
  if (t.groundColorAt) return t.groundColorAt(x, z, h, normal, out); // terrain réel (vercors.js) : sa propre règle de couleur
  const f = t._field;
  // Sol « construit » (ville, village) fondu dans la campagne, sans coupure de teinte (Issue #204 : bandes grises). Le sol urbain ne doit pas
  // déborder des derniers blocs : plein jusqu'à 330 m du centre (le dernier bloc finit à ~392 m, ses bâtiments plus tôt), nul à 480 m
  // (périphérique). Le gris du centre se fond dans le vert résidentiel entre 220 et 280 m. Village : plateau de ±130 m, blocs jusqu'à ±82 m.
  const c = t.map.city, box = Math.max(Math.abs(x - c.x), Math.abs(z - c.z));
  const cityW = 1 - smoothstep(330, 480, box);
  const townW = 1 - smoothstep(90, 140, f.townBox(x, z));
  gIn.x = x; gIn.z = z; gIn.h = h; gIn.slope = 1 - normal.y; gIn.zone = t.bare.getZoneAt(x, z);
  gIn.desertW = clamp(f.desertWeight(x, z) * 1.6, 0, 1);
  gIn.lakeDepth = t.lake.level - h;
  gIn.urbanW = Math.max(cityW, townW);
  gIn.residential = townW > cityW ? 1 : smoothstep(220, 280, box);
  gIn.coast = f.coastDistance(x, z);
  gIn.beachWidth = t.map.coast.beachWidth;
  groundColorLinear(gIn, gOut);
  return out.setRGB(gOut[0], gOut[1], gOut[2]);
}

/** Fabrique de chunks de sol : build(cx, cz) -> THREE.Mesh. Partage matériau et index entre chunks. */
function createChunkFactory(t) {
  const { map } = t;
  const cs = map.chunkSize, cell = map.cellSize, n = cs / cell, vn = n + 1;
  const index = new Uint16Array(n * n * 6);
  let k = 0;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * vn + i, b = a + 1, c = a + vn, d = c + 1;
      index[k++] = a; index[k++] = c; index[k++] = b; // sens trigo vu du dessus => face visible vers le haut
      index[k++] = b; index[k++] = c; index[k++] = d;
    }
  }
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  applyGroundDetail(material, { strength: 0.35, tilesPerMeter: 0.5, fadeStart: 12, fadeEnd: 70 }); // grain proche (Walter, D5), atténué : à pleine force le sable pâle ressemblait à de la boue craquelée

  function build(cx, cz) {
    const x0 = -map.half + cx * cs, z0 = -map.half + cz * cs;
    const pos = new Float32Array(vn * vn * 3), nor = new Float32Array(vn * vn * 3), col = new Float32Array(vn * vn * 3);
    let minY = Infinity, maxY = -Infinity;
    for (let j = 0; j < vn; j++) {
      for (let i = 0; i < vn; i++) {
        const x = x0 + i * cell, z = z0 + j * cell;
        const h = t.bare.getHeightAt(x, z); // sol nu : le lit du ruisseau reste visible sous le pont
        const nm = t.bare.getNormalAt(x, z);
        groundColor(t, x, z, h, nm, tmp);
        const o = (j * vn + i) * 3;
        pos[o] = x; pos[o + 1] = h; pos[o + 2] = z;
        nor[o] = nm.x; nor[o + 1] = nm.y; nor[o + 2] = nm.z;
        col[o] = tmp.r; col[o + 1] = tmp.g; col[o + 2] = tmp.b;
        if (h < minY) minY = h;
        if (h > maxY) maxY = h;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material);
    mesh.name = `terrain-chunk-${cx}-${cz}`;
    mesh.userData.chunk = { cx, cz, minX: x0, maxX: x0 + cs, minZ: z0, maxZ: z0 + cs, minY, maxY };
    return mesh;
  }
  return { build, material, nChunks: map.size / cs, chunkSize: cs };
}

/** Un lot de routes (arêtes + disques de raccord des nœuds donnés) fusionné en un seul maillage. */
function buildRoads(t, edges, nodes, mat, blocks = [], roundabouts = []) {
  const pos = [], nor = [], col = [], idx = [];
  // 3 cm au-dessus du sol : les véhicules roulent à la hauteur du sol (getHeightAt), la chaussée ne doit pas les enterrer.
  // Le z-fighting est évité par polygonOffset sur le matériau.
  const lift = 0.03;

  // fixedY : hauteur absolue imposée (tablier de pont), sinon sol + dy.
  const pushVert = (x, z, dy, color, fixedY) => {
    if (fixedY !== undefined) { pos.push(x, (typeof fixedY === "function" ? fixedY(x, z) : fixedY) + dy, z); nor.push(0, 1, 0); }
    else { const nm = t.getNormalAt(x, z); pos.push(x, t.getHeightAt(x, z) + dy, z); nor.push(nm.x, nm.y, nm.z); }
    col.push(color.r, color.g, color.b);
    return pos.length / 3 - 1;
  };
  const quad = (p0, p1, p2, p3, dy, color, fixedY) => {
    // p0..p3 : [x, z] dans l'ordre gauche-départ, droite-départ, gauche-fin, droite-fin
    const a = pushVert(p0[0], p0[1], dy, color, fixedY), b = pushVert(p1[0], p1[1], dy, color, fixedY);
    const c = pushVert(p2[0], p2[1], dy, color, fixedY), d = pushVert(p3[0], p3[1], dy, color, fixedY);
    // vérifie le sens : on veut une face visible par le dessus
    idx.push(a, c, b, b, c, d);
  };

  for (const e of edges) {
    // perpendiculaire : (dirZ, -dirX) => côté "droite" quand on regarde vers +dir avec Y vers le haut
    const px = -e.dirZ, pz = e.dirX;
    const steps = Math.max(1, Math.ceil(e.length / 10));
    const hw = e.width / 2;
    // Sur un pont : hauteur du tablier (en pente entre les deux berges), pas celle du sol nu.
    const fy = e.bridge ? (x, z) => e.deckA + (e.deckB - e.deckA) * Math.min(1, Math.max(0, ((x - e.ax) * e.dirX + (z - e.az) * e.dirZ) / e.length)) : undefined;
    for (let s = 0; s < steps; s++) {
      const s0 = (s / steps) * e.length, s1 = ((s + 1) / steps) * e.length;
      const x0 = e.ax + e.dirX * s0, z0 = e.az + e.dirZ * s0;
      const x1 = e.ax + e.dirX * s1, z1 = e.az + e.dirZ * s1;
      quad([x0 + px * hw, z0 + pz * hw], [x0 - px * hw, z0 - pz * hw], [x1 + px * hw, z1 + pz * hw], [x1 - px * hw, z1 - pz * hw], lift, COL.asphalt, fy);
    }
    // Marquages : axe central (jaune si 2 voies, blanc pointillé sur les routes à 4 voies : axe jaune + séparateurs)
    const nodeA = t.roads.nodes[e.a], nodeB = t.roads.nodes[e.b];
    const skipA = nodeA.signal ? 14 : nodeA.edges.length >= 3 ? 12 : 0, skipB = nodeB.signal ? 14 : nodeB.edges.length >= 3 ? 12 : 0;
    const lines = e.lanes >= 4 ? [[0, COL.dashYellow, 0.3], [-hw / 2, COL.dashWhite, 0.2], [hw / 2, COL.dashWhite, 0.2]] : [[0, COL.dashWhite, 0.2]];
    for (const [off, color, w] of e.oneway ? [] : lines) { // pas de ligne d'axe sur une voie à sens unique (anneau)
      for (let s = skipA; s + 4.5 <= e.length - skipB; s += 9) {
        const xa = e.ax + e.dirX * s + px * off, za = e.az + e.dirZ * s + pz * off;
        const xb = e.ax + e.dirX * (s + 4.5) + px * off, zb = e.az + e.dirZ * (s + 4.5) + pz * off;
        quad([xa + px * w / 2, za + pz * w / 2], [xa - px * w / 2, za - pz * w / 2], [xb + px * w / 2, zb + pz * w / 2], [xb - px * w / 2, zb - pz * w / 2], lift + 0.03, color, fy);
      }
    }
  }
  // Trottoirs : anneau de `margin` m autour de chaque bloc (de la demi-largeur de chaussée à +3 m ; Hugo marche à +1,5 m).
  // Peints à plat (même hauteur que la chaussée) : le sol sur lequel marchent le joueur et les piétons ne change pas.
  // Un filet clair de 25 cm marque la bordure côté chaussée.
  const rect = (xa, za, xb, zb, dy, color, fy) => quad([xa, zb], [xa, za], [xb, zb], [xb, za], dy, color, fy);
  for (const b of blocks) {
    const m = b.margin, x0 = b.minX - m, x1 = b.maxX + m, z0 = b.minZ - m, z1 = b.maxZ + m, c = 0.25;
    rect(x0, z0, x1, b.minZ, lift, COL.sidewalk, b.y);
    rect(x0, b.maxZ, x1, z1, lift, COL.sidewalk, b.y);
    rect(x0, b.minZ, b.minX, b.maxZ, lift, COL.sidewalk, b.y);
    rect(b.maxX, b.minZ, x1, b.maxZ, lift, COL.sidewalk, b.y);
    rect(x0, z0, x1, z0 + c, lift + 0.02, COL.curb, b.y);
    rect(x0, z1 - c, x1, z1, lift + 0.02, COL.curb, b.y);
    rect(x0, z0 + c, x0 + c, z1 - c, lift + 0.02, COL.curb, b.y);
    rect(x1 - c, z0 + c, x1, z1 - c, lift + 0.02, COL.curb, b.y);
  }
  // Îlot central des ronds-points : disque d'herbe à la hauteur du carrefour.
  for (const rb of roundabouts) {
    const c = pushVert(rb.x, rb.z, lift + 0.01, COL.grass, rb.y), seg = 20, ringIdx = [];
    for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; ringIdx.push(pushVert(rb.x + Math.cos(a) * rb.island, rb.z + Math.sin(a) * rb.island, lift + 0.01, COL.grass, rb.y)); }
    for (let i = 0; i < seg; i++) idx.push(c, ringIdx[(i + 1) % seg], ringIdx[i]);
  }
  // Passages piétons : bandes blanches parallèles à la route, tous les mètres sur la largeur de la chaussée.
  const ids = new Set(edges.map((e) => e.id));
  for (const c of t.roads.crosswalks) {
    if (!ids.has(c.edgeId)) continue;
    const rx = c.roadDir.x, rz = c.roadDir.z, wx = c.walkDir.x, wz = c.walkDir.z, L = c.width / 2;
    const count = Math.floor(c.length);
    for (let k = 0; k < count; k++) {
      const o = -c.length / 2 + (k + 0.5) * (c.length / count); // décalage latéral du centre de la bande
      const h = 0.25;
      const x0 = c.x - rx * L, z0 = c.z - rz * L, x1 = c.x + rx * L, z1 = c.z + rz * L;
      quad([x0 + wx * (o + h), z0 + wz * (o + h)], [x0 + wx * (o - h), z0 + wz * (o - h)], [x1 + wx * (o + h), z1 + wz * (o + h)], [x1 + wx * (o - h), z1 + wz * (o - h)], lift + 0.03, COL.dashWhite, c.y); // c.y : hauteur de la route au carrefour (le sol y est aplani à cette valeur)
    }
  }
  // Disques de raccord aux virages (comblent les écarts entre segments successifs).
  for (const n of nodes) {
    if (n.kind !== "bend") continue;
    let r = 0;
    for (const eid of n.edges) r = Math.max(r, t.roads.edges[eid].width / 2);
    const c = pushVert(n.x, n.z, lift, COL.asphalt);
    const seg = 12, ring = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      ring.push(pushVert(n.x + Math.cos(a) * r, n.z + Math.sin(a) * r, lift, COL.asphalt));
    }
    for (let i = 0; i < seg; i++) idx.push(c, ring[(i + 1) % seg], ring[i]);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx.length > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = "terrain-roads-part";
  return mesh;
}

/** Ponts : dalle sous le tablier et deux garde-corps, en boîtes de béton. */
function buildBridgeMeshes(t, mat) {
  const out = [];
  for (const br of t.bridges) {
    const e = t.roads.getEdge(br.edgeId);
    const cx = (e.ax + e.bx) / 2, cz = (e.az + e.bz) / 2, yaw = Math.atan2(e.dirX, e.dirZ);
    const px = -e.dirZ, pz = e.dirX;
    const mk = (w, h, l, x, y, z, name) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat);
      m.position.set(x, y, z); m.rotation.y = yaw; m.name = name;
      return m;
    };
    const low = Math.min(br.deckA, br.deckB) - 0.02; // dalle sous le tablier, jamais au-dessus de la chaussée
    out.push(mk(e.width + 0.6, 0.5, e.length, cx, low - 0.25, cz, `terrain-bridge-deck-${br.edgeId}`));
    for (const s of [-1, 1]) {
      const off = s * (e.width / 2 + 0.15);
      out.push(mk(0.3, 0.9, e.length, cx + px * off, br.deckY + 0.45, cz + pz * off, `terrain-bridge-rail-${br.edgeId}-${s > 0 ? "r" : "l"}`));
    }
  }
  return out;
}

/** Base militaire : mur d'enceinte (ouvert au portail), 4 miradors, poteaux et guérite du portail, en boîtes. */
function buildBaseMeshes(t, mat) {
  const b = t.base, y0 = b.y, out = [];
  const box = (w, h, d, x, y, z, name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.name = name; return m; };
  const WALL_H = 2.6, T = 0.5, gapHalf = b.gate.width / 2;
  const x0 = b.x - b.halfX, x1 = b.x + b.halfX, z0 = b.z - b.halfZ, z1 = b.z + b.halfZ;
  out.push(box(2 * b.halfX + T, WALL_H, T, b.x, y0 + WALL_H / 2, z0, "terrain-base-wall-n"));
  out.push(box(T, WALL_H, 2 * b.halfZ + T, x0, y0 + WALL_H / 2, b.z, "terrain-base-wall-w"));
  out.push(box(T, WALL_H, 2 * b.halfZ + T, x1, y0 + WALL_H / 2, b.z, "terrain-base-wall-e"));
  // côté sud : deux tronçons de part et d'autre du portail
  const lenW = b.halfX - gapHalf, lenE = b.halfX - gapHalf;
  out.push(box(lenW, WALL_H, T, x0 + lenW / 2, y0 + WALL_H / 2, z1, "terrain-base-wall-s-w"));
  out.push(box(lenE, WALL_H, T, x1 - lenE / 2, y0 + WALL_H / 2, z1, "terrain-base-wall-s-e"));
  for (const [cx, cz, k] of [[x0, z0, "nw"], [x1, z0, "ne"], [x0, z1, "sw"], [x1, z1, "se"]]) out.push(box(4, 7, 4, cx, y0 + 3.5, cz, `terrain-base-tower-${k}`));
  for (const s of [-1, 1]) out.push(box(1.2, 4, 1.2, b.gate.x + s * gapHalf, y0 + 2, b.gate.z, `terrain-base-post-${s > 0 ? "e" : "w"}`));
  out.push(box(4, 3, 3, b.gate.x + gapHalf + 3.5, y0 + 1.5, b.gate.z - 3, "terrain-base-guardhouse"));
  return out;
}

/** Eau : groupe `terrain-water` avec la mer (plan immense au niveau 0) et la surface du lac. */
function buildWater(t) {
  const group = new THREE.Group();
  group.name = "terrain-water";
  const size = t.map.size * 3;
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: GROUND.water, roughness: 0.25, metalness: 0, transparent: true, opacity: 0.88 }));
  sea.position.y = t.map.seaLevel - 0.12;
  sea.name = "terrain-sea";
  const lake = new THREE.Mesh(
    new THREE.CircleGeometry(t.lake.radius, 48).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: GROUND.water, roughness: 0.2, metalness: 0, transparent: true, opacity: 0.9 }));
  lake.position.set(t.lake.x, t.lake.level - 0.1, t.lake.z);
  lake.name = "terrain-lake";
  group.add(sea, lake);
  // Cours d'eau : un ruban par rivière, à la hauteur de l'eau, du départ jusqu'au bord du lac (même matériau que le lac).
  // Le premier (ruisseau) s'appelle terrain-river, le second (émissaire) terrain-outflow.
  const hw = t.river.radius * 0.87 + 0.5; // un peu plus large que l'eau : le bord se cache sous la berge
  t.rivers.forEach((rv, k) => {
    const pts = rv.points.filter((p) => Math.hypot(p.x - t.lake.x, p.z - t.lake.z) > t.lake.radius * 0.8);
    const pos = [], idx = [];
    pts.forEach((p, i) => {
      const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)];
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l, nz = dx / l;
      pos.push(p.x + nx * hw, p.level - 0.1, p.z + nz * hw, p.x - nx * hw, p.level - 0.1, p.z - nz * hw);
      if (i > 0) { const j = i * 2; idx.push(j - 2, j, j - 1, j - 1, j, j + 1); }
    });
    const rg = new THREE.BufferGeometry();
    rg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    rg.setIndex(idx);
    rg.computeVertexNormals();
    const river = new THREE.Mesh(rg, lake.material);
    river.name = k === 0 ? "terrain-river" : "terrain-outflow";
    group.add(river);
  });
  return group;
}

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

/**
 * Constructeur progressif du terrain. Le groupe (`group`) existe tout de suite, vide, avec l'eau ;
 * `step(budgetMs)` construit des chunks (les plus proches de `focus` d'abord) puis les routes,
 * jusqu'à épuisement du budget, et renvoie vrai quand tout est fini. `finish()` construit tout d'un coup.
 *
 * @param {object} t terrain issu de createTerrain
 * @param {{ water?: boolean, focus?: {x:number,z:number} }} [opts]
 * @returns {{ group, ground, roads, water, progress, done, step, finish, setFocus, dispose }}
 */
export function createTerrainBuilder(t, opts = {}) {
  const group = new THREE.Group();
  group.name = "terrain";
  const ground = new THREE.Group();
  ground.name = "terrain-ground";
  group.add(ground);
  const factory = createChunkFactory(t);
  const roads = new THREE.Group(); // lots de routes ajoutés au fil de la construction
  roads.name = "terrain-roads";
  const roadMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  applyGroundDetail(roadMat, { strength: 0.35, tilesPerMeter: 0.5, fadeStart: 12, fadeEnd: 70 }); // même grain proche que le sol (#338, proposition d'Urus ; non vérifié sur GPU)
  const ROAD_BATCHES = 12, WATER_TASKS = 96; // la carte de profondeur de l'eau se relève en 96 tâches de 4 lignes (≈ 4 ms chacune)
  const bridges = new THREE.Group(); // dalles et garde-corps des ponts (ajoutés avec le premier lot de routes)
  bridges.name = "terrain-bridges";
  const bridgeMat = new THREE.MeshStandardMaterial({ color: COL.concrete, roughness: 0.95, metalness: 0 });
  const baseGroup = new THREE.Group(); // enceinte de la base militaire (ajoutée avec le premier lot de routes)
  baseGroup.name = "terrain-base";
  const baseMat = new THREE.MeshStandardMaterial({ color: COL.militaryWall, roughness: 0.95, metalness: 0 });
  const vBati = new THREE.Group(); // bâtiments réels du Vercors (terrain de vercors.js) : volumes simples en attendant les modules de bâtiments
  vBati.name = "terrain-vercors-bati-group";
  const vBatiMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const b = { group, ground, roads, bridges, base: baseGroup, buildings: vBati, water: null, done: false, progress: 0 };
  group.add(roads, bridges, baseGroup, vBati);
  if (opts.water !== false && !t.noWater) {
    b.water = buildWater(t); group.add(b.water);
    // aspect de l'eau (profondeur, écume, ondulations) : la texture de profondeur se remplit par tâches (voir WATER_TASKS)
    b.waterLook = createWaterLook(t, [...new Set(b.water.children.map((m) => m.material))]);
  }

  let queue = [];
  let total = 0, count = 0;
  let roadsQueued = false;
  let pendingRoads = [];
  const makeQueue = (focus) => {
    const n = factory.nChunks, cs = factory.chunkSize, half = t.map.half;
    const built = new Set(ground.children.map((m) => `${m.userData.chunk.cx},${m.userData.chunk.cz}`));
    const tasks = [];
    for (let cz = 0; cz < n; cz++) for (let cx = 0; cx < n; cx++) {
      if (built.has(`${cx},${cz}`)) continue;
      const mx = -half + (cx + 0.5) * cs, mz = -half + (cz + 0.5) * cs;
      tasks.push({ kind: "chunk", cx, cz, d: Math.hypot(mx - focus.x, mz - focus.z) });
    }
    tasks.sort((p, q) => p.d - q.d);
    // Lots de routes, juste après les 9 chunks les plus proches (une seule fois).
    if (!roadsQueued) {
      roadsQueued = true;
      const roadTasks = Array.from({ length: ROAD_BATCHES }, (_, i) => ({ kind: "roads", i }));
      if (b.waterLook) { const rows = Math.ceil(b.waterLook.size / WATER_TASKS); for (let i = 0; i < WATER_TASKS; i++) roadTasks.push({ kind: "water", row0: i * rows, row1: (i + 1) * rows }); }
      tasks.splice(Math.min(9, tasks.length), 0, ...roadTasks);
    } else {
      for (const r of pendingRoads) tasks.splice(Math.min(9, tasks.length), 0, r);
    }
    return tasks;
  };
  const spawn = t.getSpawnPoints().player;
  queue = makeQueue(opts.focus ?? { x: spawn.x, z: spawn.z });
  total = queue.length;

  b.setFocus = (x, z) => {
    pendingRoads = queue.filter((k) => k.kind === "roads" || k.kind === "water"); // les lots de routes et de relevé d'eau pas encore faits restent à faire
    queue = makeQueue({ x, z });
  };
  b.step = (budgetMs = 4) => {
    const t0 = now();
    while (queue.length) {
      const task = queue.shift();
      if (task.kind === "roads" && t.real) { // terrain réel : routes et bâtiments de la BD TOPO, par lots
        const part = (list) => list?.slice(Math.floor((task.i * list.length) / ROAD_BATCHES), Math.floor(((task.i + 1) * list.length) / ROAD_BATCHES)) ?? [];
        const R = part(t.real.routes).filter((r) => !t.hiddenRoadNatures?.has(r.nature)), cachees = new Set([...(t.hiddenBuildings ?? [])].map((i) => t.real.batiments[i])), B = part(t.real.batiments).filter((b) => !cachees.has(b)); // `hiddenRoadNatures` : natures non dessinées (Camille)
        if (R.length) roads.add(buildRealRoads(t, R, roadMat));
        if (B.length) vBati.add(buildRealBuildings(t, B, vBatiMat));
      }
      else if (task.kind === "roads") {
        const E = t.roads.edges, N = t.roads.nodes, ei = Math.ceil(E.length / ROAD_BATCHES), ni = Math.ceil(N.length / ROAD_BATCHES);
        const B = t.roads.blocks.filter((k) => k.id % ROAD_BATCHES === task.i);
        roads.add(buildRoads(t, E.slice(task.i * ei, (task.i + 1) * ei), N.slice(task.i * ni, (task.i + 1) * ni), roadMat, B, task.i === 0 ? t.roads.roundabouts : []));
        if (task.i === 0) { for (const m of buildBridgeMeshes(t, bridgeMat)) bridges.add(m); if (t.base) for (const m of buildBaseMeshes(t, baseMat)) baseGroup.add(m); }
      }
      else if (task.kind === "water") b.waterLook.fill(t, task.row0, task.row1);
      else ground.add(factory.build(task.cx, task.cz));
      count++;
      if (now() - t0 >= budgetMs) break;
    }
    b.progress = total ? Math.min(1, count / total) : 1;
    b.done = queue.length === 0;
    if (b.done) b.progress = 1;
    return b.done;
  };
  b.finish = () => { b.step(Infinity); return b; };
  b.dispose = () => {
    group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    factory.material.dispose();
    roadMat.dispose();
    bridgeMat.dispose();
    baseMat.dispose();
    vBatiMat.dispose();
    new Set(b.water?.children.map((m) => m.material)).forEach((m) => m.dispose());
    b.waterLook?.dispose();
  };
  return b;
}

/** Construction synchrone complète (tests, outils) : { group, ground, roads, water, dispose }. */
export function buildTerrainGroup(t, opts = {}) {
  return createTerrainBuilder(t, opts).finish();
}
