// Enseignes des commerces réels (He). Seules les entrées `"valide": true` de enseignes.json (validées par le propriétaire) s'affichent.
// Le panneau recouvre celui de Walter (vercors-shops.js), quelques centimètres devant. Texte seul, aucun logo.
import * as THREE from "../../../render/three.js";
import { shopfrontFor, roadSegments } from "../../buildings/vercors-shops.js";

export function placer(entrees, { buildings, groundAt, routes = [] }) {
  const segments = roadSegments(routes), out = [];
  for (const e of entrees) {
    if (e.valide !== true) continue;
    const b = buildings[e.bati];
    const s = b && shopfrontFor(b, { groundAt, segments, others: buildings })?.sign;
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
  for (const m of group?.children ?? []) { m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); }
  group = null;
}
export default { init, dispose };
