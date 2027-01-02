// Module « eau-visuelle » (Léa, #440 ; dossier accordé par Boris, #567). Habille l'eau du Vercors construite par Soren (`src/world/terrain/vercors-eau/`) :
// le matériau transparent du groupe `terrain-vercors-eau` reçoit vaguelettes et reflet. Aucun objet ni appel de dessin en plus. Sans ce groupe, ne fait rien.
import * as THREE from '../three.js';
import { patcher } from './vagues.js';

const uniforms = { uEauT: { value: 0 }, uEauCiel: { value: new THREE.Color(0x6f93ad) }, uEauCaus: { value: 0.5 } };
const faits = new WeakSet();
let game = null, attente = 1;

export function equiper() {
  game?.render?.scene?.getObjectByName('terrain-vercors-eau')?.traverse((o) => {
    const m = o.isMesh && o.material?.transparent ? o.material : null;
    if (!m || faits.has(m)) return;
    faits.add(m);
    const avant = m.onBeforeCompile, cle = m.customProgramCacheKey;
    m.onBeforeCompile = function (shader, renderer) { avant.call(this, shader, renderer); patcher(shader, uniforms); };
    m.customProgramCacheKey = function () { return `${cle.call(this)}|eau-lea`; };
    m.needsUpdate = true;
  });
}
export async function init(g) {
  game = g;
  g['eau-visuelle'] = { setCaustiques(v) { uniforms.uEauCaus.value = Math.max(0, +v || 0); } };
}
export function update(dt) {
  uniforms.uEauT.value = (uniforms.uEauT.value + dt) % 3600;
  if ((attente += dt) >= 1) { attente = 0; equiper(); } // l'eau arrive après un chargement asynchrone
}
