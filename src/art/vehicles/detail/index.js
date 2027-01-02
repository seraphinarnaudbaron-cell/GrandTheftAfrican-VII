// Module de jeu : applique le détail (detail.js) aux voitures les plus proches de la caméra (modèles de D5 ou importés), et le retire quand elles s'éloignent.
// Ne lit que `game.render` (scène, caméra) et `game.vehicles.list()` ; les maillages sont nommés `vehicle-<id>` par src/render/world.js (Boris).
// Désactivable pour comparer : `?detailVehicules=0`.
import { createLights } from './lights.js';
import { detailVehicle, detailImported, DETAIL_TYPES } from './detail.js';
import { mulberry32, hashSeed, hashString } from '../rng.js';

export const NEAR = 28, FAR = 36, MAX = 6, PERIOD = 0.25;

export function createDetailManager(game) {
  const live = new Map();   // Group → { h: détail, feux, v: véhicule }
  let t = PERIOD;
  const api = {
    enabled: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('detailVehicules') === '0'),
    stats: () => ({ vehicules: live.size, trianglesAjoutes: [...live.values()].reduce((a, e) => a + e.h.extraTris, 0), plaques: [...live.values()].map((e) => e.h.plate).filter(Boolean), feux: [...live.values()].map((e) => ({ id: e.v.id, ...e.feux.etat() })) }),
    update(dt) {
      for (const e of live.values()) e.feux.update(e.v.state || {}, dt);   // les feux suivent le véhicule à chaque image
      if ((t += dt) < PERIOD) return; t = 0;
      const render = game.render, veh = game.vehicles;
      if (!render || !render.scene || !render.camera || !veh || !veh.list) return;
      const meshes = new Map();
      for (const c of render.scene.children) if (c.name && c.name.startsWith('vehicle-')) meshes.set(c.name.slice(8), c);
      const cam = render.camera.position, near = [];
      if (api.enabled) for (const v of veh.list()) {
        const m = meshes.get(String(v.id));
        if (!m || !m.visible || !DETAIL_TYPES.includes(m.userData.external ? v.type : m.userData.art && m.userData.art.type)) continue;
        const d = Math.hypot(m.position.x - cam.x, m.position.y - cam.y, m.position.z - cam.z);
        if (d <= (live.has(m) ? FAR : NEAR)) near.push({ m, v, d });
      }
      near.sort((a, b) => a.d - b.d);
      const keep = new Map(near.slice(0, MAX).map((x) => [x.m, x]));
      for (const [m, e] of live) if (!keep.has(m)) { e.feux.dispose(); e.h.dispose(m.parent !== render.scene); live.delete(m); }
      for (const [m, x] of keep) if (!live.has(m)) { const h = m.userData.external
        ? detailImported(m, x.v.params.size, { seed: hashSeed(x.v.id, hashString('nino')), wear: mulberry32(hashSeed(x.v.id, hashString('usure')))() })
        : detailVehicle(m, x.v.params.size); if (h) { live.set(m, { h, feux: createLights(m, x.v.params.size), v: x.v }); break; } }   // un seul véhicule neuf par passe : pas de saccade
    },
    dispose() { for (const e of live.values()) { e.feux.dispose(); e.h.dispose(false); } live.clear(); },
  };
  return api;
}

let manager = null;
export function init(game) { manager = createDetailManager(game); game.detailVehicules = manager; }   // `game.detailVehicules.stats()` pour les mesures
export function update(dt) { if (manager) manager.update(dt); }
