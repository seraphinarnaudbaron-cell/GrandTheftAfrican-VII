// Module « vercors-devantures-ha » : repeint les vitrines de Walter (`vercors-vitrines`) avec devantures.json. Aucun maillage ni appel de rendu en plus.
// Attend que ses vitrines soient construites, rejoue son `shopfrontsSteps` (déterministe) pour savoir quelle instance est à quel bâtiment,
// vérifie que les positions coïncident, puis change seulement les couleurs d'instance. Si ça ne coïncide pas : ne peint rien, `stats.erreur`.
import * as THREE from "../../../render/three.js";
import { shopfrontsSteps } from "../../buildings/vercors-shops.js";
import { appliquer } from "./appliquer.mjs";

const BUDGET_MS = 4;
let game = null, job = null, stats = { pret: false, devantures: 0, instances: 0, erreur: null };

export function peindre(mesh, fronts, buildings, couleurs) {
  const boites = fronts.flatMap((f) => f.solids);
  const m = new THREE.Matrix4(), p = new THREE.Vector3();
  if (boites.length !== mesh.count) return { erreur: `${boites.length} boîtes pour ${mesh.count} instances` };
  for (let i = 0; i < boites.length; i++) {
    mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m);
    const b = boites[i];
    if (Math.hypot(p.x - b.cx, p.y - b.cy, p.z - b.cz) > 0.01) return { erreur: `instance ${i} déplacée` };
  }
  const col = new THREE.Color();
  let i = 0, devantures = 0, instances = 0;
  for (const f of fronts) {
    const c = couleurs[buildings.indexOf(f.b)];
    const peint = appliquer(f, c);
    for (const s of peint.solids) { if (c) { mesh.setColorAt(i, col.setRGB(...s.color)); instances++; } i++; }
    if (c) devantures++;
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return { devantures, instances, erreur: null };
}

function* travail(g) {
  const t = g.terrain;
  while (!g.vercorsVitrines?.ready()) yield "attente";
  const reponse = yield fetch(new URL("./devantures.json", import.meta.url));
  const data = yield reponse.json();
  const fronts = yield* shopfrontsSteps(t.real.batiments, { groundAt: (x, z) => t.getHeightAt(x, z), routes: t.real.routes ?? [] });
  const mesh = g.vercorsVitrines.getGroup()?.getObjectByName("vitrines-menuiseries");
  Object.assign(stats, mesh ? peindre(mesh, fronts, t.real.batiments, data.batiments) : { erreur: "maillage introuvable" });
  stats.pret = true;
}

export function init(g) {
  if (!g.terrain?.real?.batiments?.length) return; // carte procédurale : rien à faire
  game = g; job = travail(g);
  g.vercorsDevanturesHa = { getStats: () => stats };
}

let attendu = false, valeur;
export function update() {
  if (!job || attendu) return;
  const t0 = performance.now(), courant = job;
  do {
    const r = courant.next(valeur); valeur = undefined;
    if (r.done) { job = null; return; }
    if (r.value === "attente") return;
    if (typeof r.value?.then === "function") {
      attendu = true;
      r.value.then((v) => { if (job === courant) { valeur = v; attendu = false; } }, (e) => { if (job === courant) { stats = { ...stats, erreur: String(e) }; job = null; attendu = false; } });
      return;
    }
  } while (performance.now() - t0 < BUDGET_MS);
}

export function dispose() {
  if (game) delete game.vercorsDevanturesHa;
  game = null; job = null; attendu = false; valeur = undefined;
  stats = { pret: false, devantures: 0, instances: 0, erreur: null };
}
export default { init, update, dispose };
