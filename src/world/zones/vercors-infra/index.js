// Module « vercors-infra » (Po, #445) : grand parking de P1 (est de la D531) et gare routière près de P3. Carte du Vercors seulement.
// Repères CALCULÉS de claude/reports/d2/fidelite-reel.md (non confirmés). Chaque objet passe par terrain.checkPlacement. Un seul maillage.
import * as THREE from "../../../render/three.js";
import { fusionner, buildPoteletBois, buildPoteauRougeBlanc, buildBorneCovoiturage, buildMarquagePlaces, buildDalleBitume } from "./parking.js";

const P1 = { x: 139, z: -284 }, P3 = { x: 89, z: -220 };
let game = null, mesh = null, stats = {};

/** Point de route le plus proche et direction (unitaire) du tronçon. */
export function routeProche(routes, p) {
  let best = null;
  for (const r of routes) for (let i = 1; i < r.pts.length; i++) {
    const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    if (l2 < 4 || (r.largeur ?? 0) < 4) continue;
    const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / l2)), x = ax + t * dx, z = az + t * dz, d = Math.hypot(p.x - x, p.z - z);
    if (!best || d < best.d) best = { d, x, z, ux: dx / Math.sqrt(l2), uz: dz / Math.sqrt(l2), demi: (r.largeur ?? 6) / 2 };
  }
  return best;
}

/** Rectangle libre (largeur le long de la route, profondeur vers l'est) : essaie des décalages croissants, renvoie le repère ou null. */
export function placer(terrain, p, long, prof) {
  const r = routeProche(terrain.real.routes, p);
  if (!r) return null;
  let nx = -r.uz, nz = r.ux, ux = r.ux, uz = r.uz;
  if (nx < 0) { nx = -nx; nz = -nz; ux = -ux; uz = -uz; } // côté est
  for (let dec = r.demi + 1; dec <= r.demi + 40; dec += 1) for (let g = 0; g <= 60; g += 3) for (const s of g ? [g, -g] : [0]) {
    const at = (a, b) => ({ x: r.x + ux * (s + a) + nx * (dec + b), z: r.z + uz * (s + a) + nz * (dec + b) });
    let libre = true;
    for (let a = -long / 2; libre && a <= long / 2; a += 1.25) for (let b = 0; libre && b <= prof; b += 1.25) { const q = at(a, b); libre = !terrain.checkPlacement(q.x, q.z, 0.5); }
    if (libre) return { at, angle: Math.atan2(-uz, ux), sens: (nx * -uz + nz * ux) > 0 ? 1 : -1 };
  }
  return null;
}

// Véhicules garés (Chef_main, demande du propriétaire : « c'est quoi ces véhicules cubiques ?! ») : les vrais modèles du jeu
// (game.zinedine.build), et non plus des boîtes. Le modèle détaillé arrive parfois après le premier affichage : on réessaie.
const TAILLES = { city_hatch: { l: 3.9, w: 1.7, h: 1.5 }, sport_coupe: { l: 4.4, w: 1.9, h: 1.3 }, suv: { l: 4.8, w: 2, h: 1.9 }, van: { l: 5.4, w: 2, h: 2.3 }, bus: { l: 11.5, w: 2.55, h: 3.2 } };
let garees = new Map(), attente = 0, essais = 0;
function poserVehicules() {
  let manque = 0;
  (stats.vehicules || []).forEach((v, i) => {
    if (garees.get(i)?.userData.external) return;
    const size = { ...TAILLES[v.type], ...(game.vehicles?.types?.[v.type]?.size || {}) };
    let m = null;
    try { m = game.zinedine?.build({ type: v.type, kind: v.type === "bus" ? "bus" : "car", size, color: v.color, seed: 7919 * (i + 1), model: null }); } catch (e) { console.warn("[vercors-infra] véhicule garé :", e.message); }
    if (m && (m.userData.external || !garees.has(i))) {
      garees.get(i)?.removeFromParent();
      m.position.set(v.x, v.y, v.z); m.rotation.set(0, v.heading, 0); m.name = `vercors-infra-vehicule-${i}`;
      game.render.addToScene(m, { castShadow: true, receiveShadow: false });
      garees.set(i, m);
    }
    if (!garees.get(i)?.userData.external) manque++;
  });
  return manque;
}

export function construire(terrain) {
  const morceaux = [], s = { poses: 0, ecartes: 0, emprises: {}, vehicules: [] };
  const h = terrain.getHeightAt;
  // Copie une géométrie locale (x le long de la route, z vers le large) dans le monde, chaque sommet posé sur le terrain sous le centre de l'objet.
  const poser = (objet, rep, a, b, rot = 0, drape = false) => {
    const g = objet.geometry, c = rep.at(a, b), y = h(c.x, c.z), p = g.attributes.position, n = g.attributes.normal;
    g.rotateY(rot);
    for (let i = 0; i < p.count; i++) {
      const q = rep.at(a + p.getX(i), b + p.getZ(i) * rep.sens);
      p.setXYZ(i, q.x, (drape ? h(q.x, q.z) : y) + p.getY(i), q.z);
      const lx = n.getX(i), lz = n.getZ(i), o = rep.at(0, 0), u = rep.at(1, 0), v = rep.at(0, 1);
      n.setXYZ(i, lx * (u.x - o.x) + lz * rep.sens * (v.x - o.x), n.getY(i), lx * (u.z - o.z) + lz * rep.sens * (v.z - o.z));
    }
    morceaux.push(g); s.poses++;
  };

  // Emplacement d'un véhicule : en travers des places (cap vers le large) ou le long de la route (bus).
  const garer = (rep, a, b, leLong, type, color) => {
    const c = rep.at(a, b), o = rep.at(0, 0), q = leLong ? rep.at(1, 0) : rep.at(0, 1);
    s.vehicules.push({ type, color, x: c.x, y: h(c.x, c.z), z: c.z, heading: Math.atan2(q.x - o.x, q.z - o.z) }); s.poses++;
  };

  const park = placer(terrain, P1, 25, 11.5);
  if (park) {
    for (const a of [-6.25, 6.25]) poser(buildDalleBitume(12.5, 12), park, a, 6, 0, true);
    poser(buildMarquagePlaces(10), park, 0, 9, 0, true);
    for (let i = 0; i < 10; i++) if (i !== 3 && i !== 8) garer(park, -11.25 + 2.5 * i, 9, false, ["city_hatch", "sport_coupe", "suv", "city_hatch", "van"][i % 5], [0xb8bcc2, 0x23252a, 0xf2f2f2, 0x8e2b25, 0x2e4d7a][i % 5]);
    for (let a = -12; a <= 12; a += 3) poser(buildPoteletBois(), park, a, 0.3);
    for (const a of [-12.5, 12.5]) for (let b = 1.5; b <= 6; b += 1.5) poser(buildPoteauRougeBlanc(), park, a, b);
    poser(buildBorneCovoiturage(), park, -11.5, 1.5);
    s.emprises.parking = [park.at(-12.5, 0), park.at(12.5, 0), park.at(12.5, 12), park.at(-12.5, 12)];
  } else s.ecartes++;

  const gare = placer(terrain, P3, 30, 9);
  if (gare) {
    for (const a of [-7.5, 7.5]) poser(buildDalleBitume(15, 9), gare, a, 4.5, 0, true);
    poser(fusionner([[new THREE.BoxGeometry(24, 0.18, 2), 0xb9b6ae, 0, 0.09, 0]]), gare, 0, 7.5); // quai
    garer(gare, -6, 4.6, true, "bus", 0xf1f1ee);
    garer(gare, 7, 4.6, true, "bus", 0xf1f1ee);
    for (const a of [-7, 5]) poser(fusionner([[new THREE.BoxGeometry(3, 0.08, 1.4), 0x3a4046, 0, 2.4, 0], [new THREE.BoxGeometry(3, 2.2, 0.06), 0x8fb3c4, 0, 1.2, 0.65]]), gare, a, 7.7);
    s.emprises.gare = [gare.at(-15, 0), gare.at(15, 0), gare.at(15, 9), gare.at(-15, 9)];
  } else s.ecartes++;

  const geometry = new THREE.BufferGeometry();
  for (const k of ["position", "normal", "color"]) {
    const tout = [];
    for (const g of morceaux) for (const v of g.attributes[k].array) tout.push(v);
    geometry.setAttribute(k, new THREE.Float32BufferAttribute(tout, 3));
  }
  morceaux.forEach((g) => g.dispose());
  s.triangles = geometry.attributes.position.count / 3;
  return { geometry, stats: s };
}

export function init(g) {
  game = g; mesh = null; stats = {};
  g.vercorsInfra = { getStats: () => stats };
  const t = g.terrain;
  if (!t?.real?.routes || !t.checkPlacement || !g.render?.addToScene) return;
  const r = construire(t); stats = r.stats;
  mesh = new THREE.Mesh(r.geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.name = "vercors-infra";
  g.render.addToScene(mesh, { castShadow: true, receiveShadow: false });
  garees = new Map(); attente = 0; essais = 0;
}
export function update(dt = 0) {
  if (!game?.zinedine || essais > 30 || !stats.vehicules?.length) return;
  attente -= dt;
  if (attente > 0) return;
  attente = 2; essais++;
  if (!poserVehicules()) essais = 99;
}
export function dispose() {
  for (const m of garees.values()) m.removeFromParent();
  garees.clear();
  if (mesh) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); mesh = null; }
  if (game) delete game.vercorsInfra;
}
