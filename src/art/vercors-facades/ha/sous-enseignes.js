// Ha — devantures sous les enseignes de He posées sur des bâtiments que Walter ne couvre pas (pas « Commercial et services »).
// Reçoit les enseignes déjà placées par `placer` (He) et réutilise `shopfrontFor` (Walter : géométrie). Aucun nom, aucun texte. 2 appels de rendu.
import * as THREE from "../../../render/three.js";
import { shopfrontFor, isShop } from "../../buildings/vercors-shops.js";
import { appliquer } from "./appliquer.mjs";
import { AMBIANCES } from "./ambiances.js";

const PLINTH = "0.3,0.27,0.24";

// Arête du bâtiment qui porte l'enseigne : la plus proche du panneau parmi celles orientées comme lui.
function arete(pts, s) {
  let best = null;
  pts.forEach(([ax, az], i) => {
    const [bx, bz] = pts[(i + 1) % pts.length], len = Math.hypot(bx - ax, bz - az);
    if (len < 2) return;
    const tx = (bx - ax) / len, tz = (bz - az) / len;
    if (Math.abs(tx * Math.sin(s.yaw) + tz * Math.cos(s.yaw)) > 0.05) return;
    const u = (s.x - ax) * tx + (s.z - az) * tz, d = Math.hypot(s.x - ax - tx * u, s.z - az - tz * u);
    if (u > -0.5 && u < len + 0.5 && d < 0.5 && (!best || d < best.d)) best = { i, d, u, len, tx, tz, mx: (ax + bx) / 2, mz: (az + bz) / 2 };
  });
  return best;
}

export function devanturesSous(places, { buildings, groundAt, exclus = {} }) {
  const fronts = [], refus = [];
  for (const e of places) {
    const b = buildings[e.bati];
    if (isShop(b) || exclus[e.bati]) continue;
    const s = e.sign, a = arete(b.pts, s);
    if (!a) { refus.push({ bati: e.bati, raison: "mur de l'enseigne introuvable" }); continue; }
    // Faux tronçon de route devant le panneau : fait choisir ce mur par `shopfrontFor`.
    const nx = Math.sin(s.yaw), nz = Math.cos(s.yaw), p = [a.mx + nx * 2, a.mz + nz * 2];
    const f = shopfrontFor({ ...b, usage: "Commercial et services" }, { groundAt, others: buildings.filter((o) => o !== b), segments: [[p, [p[0] + 0.1, p[1]], 0]] });
    if (!f || f.edge !== a.i) { refus.push({ bati: e.bati, raison: "mur encombré, trop court ou trop en pente" }); continue; }
    // Recentre sous l'enseigne sans dépasser du mur.
    const jeu = Math.max(0, (a.len - f.width) / 2 - 0.2), du = Math.max(-jeu, Math.min(jeu, a.u - a.len / 2));
    const bas = s.y - s.h / 2;
    let solids = f.sign ? f.solids.slice(0, -1) : f.solids; // sans le panneau vide de Walter
    solids = solids.filter((x) => !(x.sz >= 0.9 && x.cy + x.sy / 2 > bas)); // pas d'auvent qui mordrait l'enseigne
    const deplacer = (x) => ({ ...x, cx: x.cx + a.tx * du, cz: x.cz + a.tz * du });
    const [, menuiserie, soubassement] = AMBIANCES[e.bati % AMBIANCES.length];
    const peint = appliquer({ solids: solids.map(deplacer) }, { store: e.fond, menuiserie, soubassement });
    fronts.push({ bati: e.bati, edge: a.i, width: f.width, enseigne: s, solids: peint.solids, glass: f.glass.map(deplacer), source: "enseigne de he ; couleurs : choix plausible" });
  }
  return { fronts, refus };
}

export function maillage(fronts) {
  const group = new THREE.Group(); group.name = "vercors-devantures-ha";
  const o = new THREE.Object3D(), col = new THREE.Color();
  for (const [nom, cle, rugosite] of [["ha-menuiseries", "solids", 0.85], ["ha-vitrages", "glass", 0.2]]) {
    const boites = fronts.flatMap((f) => f[cle]);
    if (!boites.length) continue;
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: rugosite }), boites.length);
    mesh.name = nom;
    boites.forEach((e, i) => { o.position.set(e.cx, e.cy, e.cz); o.rotation.set(0, e.yaw, 0); o.scale.set(e.sx, e.sy, e.sz); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, col.setRGB(...e.color)); });
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group;
}
