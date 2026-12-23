// Caméras de jeu (Nina) : touche B = changer de vue. Ne modifie pas le rendu : passe par render.setCameraMode.
// Enregistré APRÈS render (deps) : ses écouteurs passent après les siens et rétablissent la vue choisie.
import { createViewState, toggleView, preferredMode } from './views.js';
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

  offs.push(game.on('vehicle:enter', (d) => { if (isPlayerVehicleEvent(game, d)) { driving = true; restore(); } }));
  offs.push(game.on('vehicle:exit', (d) => { if (isPlayerVehicleEvent(game, d)) { driving = false; restore(); } }));
  offs.push(game.on('player:aim', restore));

  const onKey = (e) => {
    if (e.code !== VIEW_KEY || e.repeat || e.ctrlKey || e.altKey || e.metaKey || game.paused) return;
    if (e.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return;
    toggle();
  };
  target?.addEventListener('keydown', onKey);
  offs.push(() => target?.removeEventListener('keydown', onKey));

  return { state, toggle, dispose() { for (const off of offs.splice(0)) if (typeof off === 'function') off(); } };
}
