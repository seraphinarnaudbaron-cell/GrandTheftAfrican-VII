// Caméras de jeu (Nina) : touche B = changer de vue ; effet d'écran pendant le ralenti. Passe par l'API publique du rendu.
// Enregistré APRÈS render (deps) : ses écouteurs passent après les siens et rétablissent la vue choisie.
import { createViewState, toggleView, preferredMode } from './views.js';
import { createSlowmo } from './ralenti.js';
import { isPlayerVehicleEvent } from '../index.js';

export const VIEW_KEY = 'KeyB';

export function init(game, { target = globalThis.window } = {}) {
  const state = createViewState();
  const offs = [];
  let driving = false;

  const rig = () => game.render?.rig;
  const apply = (mode) => {
    if (!mode || !rig()) return;
    game.render.setCameraMode(mode);
    if (mode === 'first' || mode === 'cockpit') rig().pitch = 0;   // regard à l'horizontale en entrant dans la vue
  };
  const restore = () => { if (rig()) apply(preferredMode(state, rig().mode, driving)); };
  const toggle = () => { if (rig()) apply(toggleView(state, rig().mode)); };

  offs.push(game.on('vehicle:enter', (d) => { if (isPlayerVehicleEvent(game, d)) { driving = true; state.vehicleType = d?.type ?? null; restore(); } }));
  offs.push(game.on('vehicle:exit', (d) => { if (isPlayerVehicleEvent(game, d)) { driving = false; state.vehicleType = null; restore(); } }));
  offs.push(game.on('player:aim', restore));

  const slowmo = createSlowmo(
    () => { const u = game.render?.post?.uniforms; return u ? { saturation: u.uSaturation.value, vignette: u.uVignette.value } : null; },
    (fx) => game.render.setScreenEffects(fx),
  );
  offs.push(game.on('special:changed', (d) => slowmo.special(d?.active)));
  offs.push(game.on('core:timescale', (d) => { if (d) slowmo.scale(d.target); }));
  offs.push(game.on('player:underwater', (d) => slowmo.underwater(d?.underwater)));
  offs.push(() => slowmo.dispose());

  const onKey = (e) => {
    if (e.code !== VIEW_KEY || e.repeat || e.ctrlKey || e.altKey || e.metaKey || game.paused) return;
    if (e.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return;
    toggle();
  };
  target?.addEventListener('keydown', onKey);
  offs.push(() => target?.removeEventListener('keydown', onKey));

  return { state, toggle, dispose() { for (const off of offs.splice(0)) if (typeof off === 'function') off(); } };
}
