// Enseignes des commerces réels (He). Seules les entrées `"valide": true` de enseignes.json (validées par le propriétaire) s'affichent.
// Le panneau recouvre celui de Walter (vercors-shops.js), quelques centimètres devant. Texte seul, aucun logo.
import * as THREE from "../../../render/three.js";
import { shopfrontFor, roadSegments } from "../../buildings/vercors-shops.js";

// Secours quand Walter n'a pas de vitrine : le mur touché par la visée de la photo (`vue` = [x, z, cap en degrés depuis le nord]).
function surMur(b, vue, groundAt) {
  if (!vue) return null;
  const [ox, oz, cap] = vue, dx = Math.sin((cap * Math.PI) / 180), dz = -Math.cos((cap * Math.PI) / 180);
  let best = null;
  b.pts.forEach(([ax, az], i) => {
    const [bx, bz] = b.pts[(i + 1) % b.pts.length], ex = bx - ax, ez = bz - az, den = dx * ez - dz * ex, len = Math.hypot(ex, ez);
    if (Math.abs(den) < 1e-9 || len < 2) return;
    const t = ((ax - ox) * ez - (az - oz) * ex) / den, u = ((ax - ox) * dz - (az - oz) * dx) / den;
    if (t > 0 && u >= 0 && u <= 1 && (!best || t < best.t)) best = { t, u, ax, az, ex, ez, len };
  });
  if (!best) return null;
  const { u, ax, az, ex, ez, len } = best, w = Math.min(len - 0.4, 5), m = (w / 2 + 0.2) / len;
  const v = Math.min(1 - m, Math.max(m, u));
  let nx = ez / len, nz = -ex / len;
  if (nx * dx + nz * dz > 0) { nx = -nx; nz = -nz; } // vers le photographe
  const x = ax + ex * v + nx * 0.14, z = az + ez * v + nz * 0.14;
  return { x, z, y: groundAt(x, z) + 3.1, yaw: Math.atan2(nx, nz), w, h: 0.6 };
}

export function placer(entrees, { buildings, groundAt, routes = [] }) {
  const segments = roadSegments(routes), out = [];
  for (const e of entrees) {
    if (e.valide !== true) continue;
    const b = buildings[e.bati];
    const s = b && ((e.mur ? surMur(b, e.vue, groundAt) : null) ?? shopfrontFor(b, { groundAt, segments, others: buildings })?.sign ?? surMur(b, e.vue, groundAt));
    if (!s) { console.warn(`enseignes : pas de place sur le bâtiment ${e.bati} (${e.nom})`); continue; }
    out.push({ ...e, sign: { ...s, x: s.x + Math.sin(s.yaw) * 0.03, z: s.z + Math.cos(s.yaw) * 0.03 } });
  }
  return out;
}

function panneau(p) {
  const { sign: s } = p, geo = new THREE.PlaneGeometry(s.w, s.h);
  let map = null;
  if (typeof document !== "undefined") {
    const cv = document.createElement("canvas"); cv.width = 1024; cv.height = Math.max(64, Math.round((1024 * s.h) / s.w));
    const c = cv.getContext("2d"); c.fillStyle = p.fond; c.fillRect(0, 0, cv.width, cv.height);
    c.fillStyle = p.texte; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `bold ${Math.round(cv.height * 0.6)}px sans-serif`;
    c.fillText(p.nom, cv.width / 2, cv.height / 2, cv.width - 40);
    map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  }
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, color: map ? 0xffffff : p.fond, roughness: 0.8 }));
  mesh.name = `enseigne-${p.bati}`; mesh.position.set(s.x, s.y, s.z); mesh.rotation.y = s.yaw;
  if (p.croix) {
    // Croix de pharmacie dessinée ici (deux barres vertes), en bout d'enseigne ; aucun logo recopié.
    const vert = new THREE.MeshStandardMaterial({ color: 0x1fa055, emissive: 0x0d5a2c, roughness: 0.6 });
    for (const [w, h] of [[0.8, 0.27], [0.27, 0.8]]) {
      const barre = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), vert);
      barre.position.set(-s.w / 2 + 0.4, s.h / 2 + 0.55, 0.04); mesh.add(barre);
    }
  }
  return mesh;
}

let group = null;
export async function init(g) {
  const t = g.terrain, buildings = t?.real?.batiments;
  if (!buildings?.length) return;
  const entrees = await (await fetch(new URL("./enseignes.json", import.meta.url))).json();
  const places = placer(entrees, { buildings, groundAt: (x, z) => t.getHeightAt(x, z), routes: t.real.routes });
  if (!places.length) return;
  group = new THREE.Group(); group.name = "vercors-enseignes-he";
  for (const p of places) group.add(panneau(p));
  g.render?.addToScene?.(group, { castShadow: false, receiveShadow: true });
}
export function dispose() {
  group?.parent?.remove(group);
  group?.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); } });
  group = null;
}
export default { init, dispose };
