// Module « vercors-devantures-ha » : repeint les vitrines de Walter (`vercors-vitrines`) avec devantures.json. Aucun maillage ni appel de rendu en plus.
// Attend que ses vitrines soient construites, rejoue son `shopfrontsSteps` (déterministe) pour savoir quelle instance est à quel bâtiment,
// vérifie que les positions coïncident, puis change seulement les couleurs d'instance. Si ça ne coïncide pas : ne peint rien, `stats.erreur`.
import * as THREE from "../../../render/three.js";
import { shopfrontsSteps } from "../../buildings/vercors-shops.js";
import { appliquer } from "./appliquer.mjs";
import { placer } from "../he/index.js";
import { devanturesSous, maillage } from "./sous-enseignes.js";

const BUDGET_MS = 4;
let game = null, job = null, groupe = null, stats = { pret: false, devantures: 0, instances: 0, erreur: null };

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
  // même liste que Walter : pas de vitrine sur les bâtiments « repères »
  // import tolérant : le fichier n'existe pas sur les branches d'avant les repères
  const reperes = yield import("../../buildings/vercors-reperes-ids.js").catch(() => null);
  const liste = reperes?.reperesActifs() ? t.real.batiments.filter((_, i) => !reperes.REPERES[i]) : t.real.batiments;
  const fronts = yield* shopfrontsSteps(liste, { groundAt: (x, z) => t.getHeightAt(x, z), routes: t.real.routes ?? [] });
  const mesh = g.vercorsVitrines.getGroup()?.getObjectByName("vitrines-menuiseries");
  Object.assign(stats, mesh ? peindre(mesh, fronts, t.real.batiments, data.batiments) : { erreur: "maillage introuvable" });
  // devantures sous les enseignes de He (bâtiments sans vitrine de Walter)
  const r = yield fetch(new URL("../he/enseignes.json", import.meta.url));
  const places = placer(yield r.json(), { buildings: t.real.batiments, groundAt: (x, z) => t.getHeightAt(x, z), routes: t.real.routes ?? [] });
  const { fronts: sous, refus } = devanturesSous(places, { buildings: t.real.batiments, groundAt: (x, z) => t.getHeightAt(x, z), exclus: reperes?.reperesActifs() ? reperes.REPERES : {} });
  if (sous.length) { groupe = maillage(sous); g.render?.addToScene?.(groupe, { castShadow: false, receiveShadow: true }); }
  stats.sousEnseignes = sous.map((f) => f.bati); stats.refus = refus;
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
  groupe?.parent?.remove(groupe);
  groupe?.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } });
  groupe = null;
  game = null; job = null; attendu = false; valeur = undefined;
  stats = { pret: false, devantures: 0, instances: 0, erreur: null };
}
export default { init, update, dispose };
