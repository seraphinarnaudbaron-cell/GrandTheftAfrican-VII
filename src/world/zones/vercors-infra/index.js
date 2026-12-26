// Module « vercors-infra » (Po, #445) : parkings et gare routière aux contours OpenStreetMap (parkings.json, © contributeurs OSM, ODbL 1.0).
// Carte du Vercors seulement. Places et voitures filtrées par terrain.checkPlacement. Un seul maillage.
import * as THREE from "../../../render/three.js";
import { fusionner, buildPoteletBois, buildPoteauRougeBlanc } from "./parking.js";

let game = null, mesh = null, stats = {};

// Véhicules garés : les vrais modèles du jeu (game.zinedine.build), jamais des boîtes (retour du propriétaire, Chef_main).
// Seuls les plus proches du joueur sont affichés (MAX dans un rayon de RAYON m) : chaque modèle coûte plusieurs appels de dessin.
const TAILLES = { city_hatch: { l: 3.9, w: 1.7, h: 1.5 }, sport_coupe: { l: 4.4, w: 1.9, h: 1.3 }, suv: { l: 4.8, w: 2, h: 1.9 }, van: { l: 5.4, w: 2, h: 2.3 }, bus: { l: 11.5, w: 2.55, h: 3.2 } };
const RAYON = 110, MAX = 28, garees = new Map();
let attente = 0;
function majVehicules() {
  const p = game.player?.position || { x: 0, z: 0 };
  const proches = (stats.vehicules || []).map((v, i) => [Math.hypot(v.x - p.x, v.z - p.z), i, v]).filter((e) => e[0] < RAYON).sort((x, y) => x[0] - y[0]).slice(0, MAX);
  const voulus = new Set(proches.map((e) => e[1]));
  for (const [i, m] of garees) if (!voulus.has(i)) { m.removeFromParent(); garees.delete(i); }
  for (const [, i, v] of proches) {
    if (garees.get(i)?.userData.external) continue;
    const size = { ...TAILLES[v.type], ...(game.vehicles?.types?.[v.type]?.size || {}) };
    let m = null;
    try { m = game.zinedine.build({ type: v.type, kind: v.type === "bus" ? "bus" : "car", size, color: v.color, seed: 7919 * (i + 1), model: null }); } catch (e) { console.warn("[vercors-infra] véhicule garé :", e.message); }
    if (!m || (garees.has(i) && !m.userData.external)) continue; // le modèle détaillé arrive parfois après : on réessaie
    garees.get(i)?.removeFromParent();
    m.position.set(v.x, v.y, v.z); m.rotation.set(0, v.heading, 0); m.name = `vercors-infra-vehicule-${i}`;
    game.render.addToScene(m, { castShadow: false, receiveShadow: false });
    garees.set(i, m);
  }
}

const dedans = (p, x, z) => { let in_ = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) in_ = !in_; } return in_; };

/** Dalle de bitume au contour exact, subdivisée (arêtes < 4 m) pour suivre le terrain. */
function dalle(pts, h) {
  const contour = pts.map(([x, z]) => new THREE.Vector2(x, z)), pos = [];
  const decoupe = (a, b, c) => {
    const l = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)], m = Math.max(...l);
    if (m < 4) { for (const v of [a, c, b]) pos.push(v.x, h(v.x, v.y) + 0.05, v.y); return; }
    const k = l.indexOf(m), [p, q, r] = k === 0 ? [a, b, c] : k === 1 ? [b, c, a] : [c, a, b], mi = p.clone().add(q).multiplyScalar(0.5);
    decoupe(p, mi, r); decoupe(mi, q, r);
  };
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) decoupe(contour[i], contour[j], contour[k]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const col = new THREE.Color(0x4a4a4c), n = pos.length / 3;
  g.setAttribute("normal", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [0, 1, 0]).flat(), 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [col.r, col.g, col.b]).flat(), 3));
  return g;
}

export function construire(terrain, donnees) {
  const morceaux = [], s = { poses: 0, places: 0, voitures: 0, emprises: {}, positions: [], vehicules: [] };
  const h = terrain.getHeightAt, libre = (x, z) => !terrain.checkPlacement(x, z, 0.2);
  const poser = (objet, x, z, angle = 0) => { const g = objet.geometry; g.rotateY(angle); g.translate(x, h(x, z) + 0.05, z); morceaux.push(g); s.poses++; };
  const garer = (type, x, z, heading, color) => { s.vehicules.push({ type, x, y: h(x, z), z, heading, color }); s.poses++; };
  let n = 0;
  for (const e of donnees.emprises) {
    const pts = e.pts.length > 2 && e.pts[0].join() === e.pts[e.pts.length - 1].join() ? e.pts.slice(0, -1) : e.pts;
    morceaux.push(dalle(pts, h));
    // Repère local aligné sur le plus long côté du contour.
    let u = [1, 0], o = pts[0], max = 0;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > max) { max = l; o = a; u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; } }
    const v = [-u[1], u[0]], loc = pts.map(([x, z]) => [(x - o[0]) * u[0] + (z - o[1]) * u[1], (x - o[0]) * v[0] + (z - o[1]) * v[1]]);
    const monde = (a, b) => [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b];
    const as = loc.map((p) => p[0]), bs = loc.map((p) => p[1]), angle = Math.atan2(-u[1], u[0]);
    s.emprises[e.name || e.id] = [monde((Math.min(...as) + Math.max(...as)) / 2, (Math.min(...bs) + Math.max(...bs)) / 2)];
    if (e.am === "bus_station") {
      const [cx, cz] = s.emprises[e.name || e.id][0];
      garer("bus", cx, cz, angle + Math.PI / 2, 0xf1f1ee); s.bus = [cx, cz];
      const [sx, sz] = [cx + v[0] * 2.6, cz + v[1] * 2.6];
      poser(fusionner([[new THREE.BoxGeometry(3, 0.08, 1.4), 0x3a4046, 0, 2.4, 0], [new THREE.BoxGeometry(3, 2.2, 0.06), 0x8fb3c4, 0, 1.2, 0.65]]), sx, sz, angle);
      continue;
    }
    // Modules de 16 m dans les deux sens de v : rangée (5 m), allée (6 m), rangée (5 m).
    for (let b0 = Math.min(...bs) + 0.3; b0 + 5 <= Math.max(...bs); b0 += (Math.round((b0 - Math.min(...bs) - 0.3)) % 16 === 0 ? 11 : 5)) {
      for (let a = Math.min(...as) + 1.5; a <= Math.max(...as); a += 2.5) {
        const coins = [[a - 1.2, b0], [a + 1.2, b0], [a - 1.2, b0 + 5], [a + 1.2, b0 + 5]];
        if (!coins.every(([p, q]) => dedans(loc, p, q) && libre(...monde(p, q)))) continue;
        s.places++;
        const [lx, lz] = monde(a - 1.25, b0 + 2.5);
        poser(fusionner([[new THREE.BoxGeometry(0.1, 0.01, 4.8), 0xe8e8e0, 0, 0.02, 0]]), lx, lz, angle);
        if ((n++ * 7) % 10 < 5) { s.voitures++; const [x, z] = monde(a, b0 + 2.5); s.positions.push([x, z]); garer(["city_hatch", "sport_coupe", "suv", "city_hatch", "van"][n % 5], x, z, angle, [0xe9e9e6, 0xb8bcc2, 0x23252a, 0xf2f2f2, 0x8e2b25, 0x2e4d7a][n % 6]); }
      }
    }
    if (e.name.startsWith("Fichetaire")) for (let a = 4; a < max; a += 3) { const [x, z] = monde(a, loc[1] && Math.max(...bs) > 0 ? 0.3 : -0.3); if (libre(x, z)) poser(a % 15 < 3 ? buildPoteauRougeBlanc() : buildPoteletBois(), x, z); }
  }
  const geometry = new THREE.BufferGeometry();
  for (const k of ["position", "normal", "color"]) {
    const tout = [];
    for (const g of morceaux) for (const x of g.attributes[k].array) tout.push(x);
    geometry.setAttribute(k, new THREE.Float32BufferAttribute(tout, 3));
  }
  morceaux.forEach((g) => g.dispose());
  s.triangles = geometry.attributes.position.count / 3;
  return { geometry, stats: s };
}

export async function init(g) {
  game = g; mesh = null; stats = {};
  g.vercorsInfra = { getStats: () => stats };
  const t = g.terrain;
  if (!t?.real?.routes || !t.checkPlacement || !g.render?.addToScene) return;
  const donnees = await (await fetch(new URL("./parkings.json", import.meta.url))).json();
  const r = construire(t, donnees); stats = r.stats;
  mesh = new THREE.Mesh(r.geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.name = "vercors-infra";
  g.render.addToScene(mesh, { castShadow: false, receiveShadow: false });
  attente = 0;
}
export function update(dt = 0) {
  if (!game?.zinedine || !stats.vehicules?.length) return;
  attente -= dt;
  if (attente > 0) return;
  attente = 1.5;
  majVehicules();
}
export function dispose() {
  for (const m of garees.values()) m.removeFromParent();
  garees.clear();
  if (mesh) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); mesh = null; }
  if (game) delete game.vercorsInfra;
}
