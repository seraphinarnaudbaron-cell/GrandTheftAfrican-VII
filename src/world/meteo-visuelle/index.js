// Météo visuelle (Léa, Issue #440). Premier élément : la neige en altitude sur le sol du Vercors.
// Aucune géométrie ni appel de dessin en plus : le matériau des morceaux de sol (`terrain-chunk-*`, src/world/terrain/mesh.js) reçoit
// quelques lignes de shader au lancement. Sans effet sur `?carte=baie-nova`. `?neige=0` coupe. API : game['meteo-visuelle'].setForce(0..1).
import { limiteY, patcher, FONDU } from './neige.js';

const uniforms = { uNeigeY: { value: 1e9 }, uNeigeFondu: { value: FONDU }, uNeigeForce: { value: 1 } };
const faits = new WeakSet();
let game = null, actif = false, attente = 0;

function equiper() {
  game.render?.scene?.traverse((o) => {
    const m = o.isMesh && o.name.startsWith('terrain-chunk-') ? o.material : null;
    if (!m || faits.has(m)) return;
    faits.add(m);
    const avant = m.onBeforeCompile, cle = m.customProgramCacheKey;
    m.onBeforeCompile = function (shader, renderer) { avant.call(this, shader, renderer); patcher(shader, uniforms); };
    m.customProgramCacheKey = function () { return `${cle.call(this)}|neige-lea`; };
    m.needsUpdate = true;
  });
}

const api = { setForce(v) { uniforms.uNeigeForce.value = Math.min(1, Math.max(0, +v || 0)); }, get force() { return uniforms.uNeigeForce.value; } };

export async function init(g) {
  game = g;
  g['meteo-visuelle'] = api;
  if (!String(g.terrain?.map?.name || '').startsWith('Vercors')) return;
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('neige') === '0') return;
  const rep = await fetch(new URL('../terrain/data/villard-5m.json', import.meta.url));
  if (!rep.ok) return;
  uniforms.uNeigeY.value = limiteY((await rep.json()).offsetY);
  actif = true; equiper();
}

export function update(dt) { // des morceaux de sol peuvent apparaître plus tard : nouveau passage chaque seconde (le même matériau n'est équipé qu'une fois)
  if (!actif || (attente += dt) < 1) return;
  attente = 0; equiper();
}
