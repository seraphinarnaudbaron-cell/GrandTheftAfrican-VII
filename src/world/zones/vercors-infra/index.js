// Module « vercors-infra » (Po, #445) : parkings et gare routière aux contours OpenStreetMap (parkings.json, © contributeurs OSM, ODbL 1.0).
// Carte du Vercors seulement. Places et voitures filtrées par terrain.checkPlacement. Un seul maillage.
import * as THREE from "../../../render/three.js";
import { fusionner, buildPoteletBois, buildPoteauRougeBlanc } from "./parking.js";

let game = null, mesh = null, stats = {};

// Véhicules garés (Chef_main, demande du propriétaire : conduisibles, et on ne passe pas à travers) : de VRAIS véhicules
// (game.vehicles.spawn) : physique, collisions, on monte dedans. Créés autour du joueur seulement (MAX sous RAYON m), retirés au loin.
// Un véhicule que le joueur a pris devient « persistant » : on ne le retire plus et sa place reste vide.
const RAYON = 100, MARGE = 30, MAX = 18, places = new Map(), prises = new Set();
let attente = 0;
function majVehicules() {
  const V = game.vehicles, p = game.player?.position;
  if (!V?.spawn || !p) return;
  for (const [i, id] of places) {
    const veh = V.get(id), v = stats.vehicules[i];
    if (!veh) { places.delete(i); continue; }
    if (veh.persistent) { places.delete(i); prises.add(i); continue; }
    const libre = !veh.seats?.some(Boolean);
    if (libre && Math.hypot(v.x - p.x, v.z - p.z) > RAYON + MARGE) { V.remove(id); places.delete(i); }
  }
  const proches = stats.vehicules.map((v, i) => [Math.hypot(v.x - p.x, v.z - p.z), i, v]).filter((e) => e[0] < RAYON && e[0] > 5).sort((x, y) => x[0] - y[0]);
  for (const [, i, v] of proches) {
    if (places.size >= MAX) break;
    if (places.has(i) || prises.has(i) || !V.types[v.type] || V.nearest?.(v.x, v.z, 2)) continue; // place déjà occupée
    try { places.set(i, V.spawn(v.type, { x: v.x, z: v.z, heading: v.heading, color: v.color }).id); } catch (e) { console.warn("[vercors-infra] véhicule garé :", e.message); }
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
  places.clear();
  prises.clear();
}
export function update(dt = 0) {
  if (!game?.vehicles || !stats.vehicules?.length) return;
  attente -= dt;
  if (attente > 0) return;
  attente = 1.5;
  majVehicules();
}
export function dispose() {
  for (const id of places.values()) game?.vehicles?.remove(id);
  places.clear();
  prises.clear();
  if (mesh) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); mesh = null; }
  if (game) delete game.vercorsInfra;
}
