// Météo visuelle (Léa, Issue #440). Premier élément : la neige en altitude sur le sol du Vercors.
// Aucune géométrie ni appel de dessin en plus : le matériau des morceaux de sol (`terrain-chunk-*`, src/world/terrain/mesh.js) reçoit
// quelques lignes de shader au lancement. Sans effet sur `?carte=baie-nova`. En option : `?neige=1` l'active (désactivée par défaut, #786). API : game['meteo-visuelle'].setForce(0..1).
import { limiteY, patcher, evoluer, FONDU, ALTITUDE_NEIGE } from './neige.js';

const uniforms = { uNeigeY: { value: 1e9 }, uNeigeFondu: { value: FONDU }, uNeigeForce: { value: 1 } };
const faits = new WeakSet();
let game = null, actif = false, attente = 0;
let altitude = ALTITUDE_NEIGE, pluie = 0, offsetY = 0; // limite actuelle (m), pluie 0..1 reçue par weather:change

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

const api = { setForce(v) { uniforms.uNeigeForce.value = Math.min(1, Math.max(0, +v || 0)); }, get force() { return uniforms.uNeigeForce.value; }, get altitude() { return altitude; },
  setAltitude(m) { altitude = evoluer(+m || ALTITUDE_NEIGE, 0, 0); uniforms.uNeigeY.value = limiteY(offsetY, altitude); } }; // pour les captures et les essais

export async function init(g) {
  game = g;
  g['meteo-visuelle'] = api;
  g.on?.('weather:change', (e) => { pluie = +e?.rain || 0; });
  if (!String(g.terrain?.map?.name || '').startsWith('Vercors')) return;
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('neige') !== '1') return; // en option : les photos de référence sont prises en été (#786)
  const rep = await fetch(new URL('../terrain/data/villard-5m.json', import.meta.url));
  if (!rep.ok) return;
  offsetY = (await rep.json()).offsetY;
  uniforms.uNeigeY.value = limiteY(offsetY, altitude);
  actif = true; equiper();
}

export function update(dt) { // des morceaux de sol peuvent apparaître plus tard : nouveau passage chaque seconde (le même matériau n'est équipé qu'une fois)
  if (!actif) return;
  altitude = evoluer(altitude, pluie, dt);
  uniforms.uNeigeY.value = limiteY(offsetY, altitude);
  if ((attente += dt) < 1) return;
  attente = 0; equiper();
}
