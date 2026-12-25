// Di : lecteur de cinématiques. `game.cinematiques.play('arrivee')`, ou `?cine=arrivee` dans l'adresse. Passer : Entrée, bouton « Passer », bouton A de la manette.
// Ne modifie aucun module : place `game.camera` dans son update (le rendu dessine ensuite en lateUpdate) et passe par les événements du jeu
// (`cutscene:start/end` : HUD ; `dialogue:line/clear` : sous-titres de Kira) et par `player.setInputLocked`.
import { duree, pose, versMonde } from './chronologie.js';
import arrivee from './data/arrivee.js';

const SCRIPTS = { arrivee };
const VU = 'gtawish.cine.arrivee';   // la scène d'arrivée ne se joue d'elle-même qu'une fois par navigateur
const dejaVue = () => { try { return !!localStorage.getItem(VU); } catch { return true; } };   // sans stockage : jamais (sinon à chaque visite)
const noter = () => { try { localStorage.setItem(VU, '1'); } catch { /* stockage refusé */ } };
let game = null, cours = null, auto = null, premiere = false, bouton = null, missionEnCours = false, padAvant = true;
const unsubs = [];

function play(idOuScript) {
  const script = typeof idOuScript === 'string' ? SCRIPTS[idOuScript] : idOuScript;
  const p = game.player;
  if (!script || cours || missionEnCours || !p || !p.position || !game.camera) return false;
  cours = { script, t: 0, suivant: 0, origine: { x: p.position.x, y: p.position.y, z: p.position.z }, cap: p.heading || 0, fov: game.camera.fov };
  padAvant = true;
  p.setInputLocked?.(true); p.lockCharacterSwitch?.('cinematique', true);
  game.emit('cutscene:start', { id: script.id, mission: null });
  if (typeof document !== 'undefined') {
    bouton = document.createElement('button'); bouton.textContent = 'Passer (Entrée)'; bouton.onclick = () => fin(true);
    bouton.style.cssText = 'position:fixed;right:24px;top:24px;z-index:50;padding:8px 16px;border:0;border-radius:6px;background:rgba(0,0,0,.6);color:#fff;font:14px system-ui,sans-serif;cursor:pointer';
    document.body.appendChild(bouton);
  }
  cadrer();
  return true;
}

function fin(passee = false) {
  if (!cours) return false;
  const { script, fov } = cours; cours = null;
  bouton?.remove(); bouton = null;
  game.camera.fov = fov; game.camera.updateProjectionMatrix?.();
  game.player?.setInputLocked?.(false); game.player?.lockCharacterSwitch?.('cinematique', false);
  game.emit('dialogue:clear', {}); game.emit('cutscene:end', { id: script.id, mission: null });
  game.emit('cinematique:fin', { id: script.id, passee });
  return true;
}

/** Saute à l'instant t (captures, réglage des plans) ; affiche le sous-titre en cours à cet instant. */
function seek(t) {
  if (!cours) return false;
  const st = cours.script.sousTitres || [];
  cours.t = Math.max(0, Math.min(t, duree(cours.script) - 0.01));
  cours.suivant = st.filter((l) => l.t + l.duree <= cours.t).length;
  game.emit('dialogue:clear', {}); cadrer();
  return true;
}

function cadrer() {
  const c = pose(cours.script, cours.t); const cam = game.camera;
  cam.position.set(...versMonde(c.pos, cours.origine, cours.cap));
  cam.lookAt(...versMonde(c.vise, cours.origine, cours.cap));
  if (cam.fov !== c.fov) { cam.fov = c.fov; cam.updateProjectionMatrix?.(); }
}

const touche = (e) => { if (cours && (e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat && !game.paused) { e.preventDefault(); e.stopPropagation(); fin(true); } };

export function init(g) {
  game = g; cours = null; missionEnCours = false;
  const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  auto = params ? params.get('cine') : null;
  // Première arrivée : partie normale seulement (menu « Jouer »). Pas avec ?nomenu / ?showroom, ni dans un navigateur automatisé (captures et tests des autres).
  premiere = !!params && !auto && !params.has('nomenu') && !params.has('showroom') && !(typeof navigator !== 'undefined' && navigator.webdriver) && !dejaVue();
  unsubs.push(g.on('menu:loaded', () => { premiere = false; }));   // « Continuer » ou chargement : ce n'est pas une arrivée
  unsubs.push(g.on('cutscene:start', (d) => { if (d && d.mission) { fin(true); missionEnCours = true; } }));
  unsubs.push(g.on('cutscene:end', (d) => { if (d && d.mission) missionEnCours = false; }));
  unsubs.push(g.on('player:died', () => fin(true)));
  if (typeof window !== 'undefined') window.addEventListener('keydown', touche, true);
  g.cinematiques = { play, seek, skip: () => fin(true), get active() { return cours ? cours.script.id : null; }, get time() { return cours ? cours.t : 0; } };
  return g.cinematiques;
}

export function update(dt) {
  // Démarrage automatique (?cine=) seulement quand l'écran de chargement a disparu et le menu est fermé : sinon la scène commence derrière eux.
  const chargement = typeof document !== 'undefined' && document.querySelector('.gwm-loading');
  const pret = !(chargement && !chargement.hidden) && !game.menu?.isOpen && game.player?.position;
  if (auto && pret && play(auto)) auto = null;
  if (premiere && pret && play('arrivee')) { premiere = false; noter(); }
  if (!cours) return;
  const a = typeof navigator !== 'undefined' && [...(navigator.getGamepads?.() || [])].some((m) => m?.buttons?.[0]?.pressed);
  if (a && !padAvant) { fin(true); return; }
  padAvant = !!a;
  cours.t += dt;
  const st = cours.script.sousTitres || [];
  while (cours.suivant < st.length && cours.t >= st[cours.suivant].t) {
    const l = st[cours.suivant++];
    game.emit('dialogue:line', { id: `${cours.script.id}-${cours.suivant}`, mission: null, speaker: l.qui, text: l.texte, duration: l.duree });
  }
  if (cours.t >= duree(cours.script)) { fin(false); return; }
  cadrer();
}

export function dispose() {
  fin(true); unsubs.splice(0).forEach((f) => f?.());
  if (typeof window !== 'undefined') window.removeEventListener('keydown', touche, true);
}
