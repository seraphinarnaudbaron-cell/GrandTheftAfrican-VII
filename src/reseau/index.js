// Jeu à deux, à pied (décision 0019, Bu). INACTIF sans ?salon=<code> : aucune connexion, aucun chargement de la bibliothèque.
// Non synchronisé : véhicules, trafic, piétons, combats, argent, missions, heure, météo.
import { ENVOIS_PAR_S, lireSalon, encoder, decoder, limiteur, lisser } from './protocole.mjs';
import { transportLocal, transportTrystero } from './transports.js';

let game = null, transport = null, pair = null, avatar = null, cible = null, affiche = null;
let aPied = true, depuisEnvoi = 0, dernierRecu = 0, bandeau = null, desabonner = null;
let accepte = limiteur();

function retirer() {
  if (avatar && game.characters) game.characters.remove(avatar);
  avatar = null; pair = null; cible = null; affiche = null; accepte = limiteur();
}
function annoncer(t) { if (bandeau) bandeau.textContent = t; }

export function init(g) {
  game = g;
  const salon = typeof location !== 'undefined' ? lireSalon(location.search) : null;
  if (!salon) return;
  g.reseau = { actif: true, get pair() { return pair; }, get distant() { return affiche; } };
  desabonner = g.on('player:visible', (d) => { aPied = !!(d && d.visible); });
  bandeau = document.createElement('div');
  bandeau.style.cssText = 'position:fixed;top:4px;left:50%;transform:translateX(-50%);z-index:50;background:#000a;color:#fff;font:12px system-ui;padding:4px 10px;border-radius:6px;pointer-events:none';
  document.body.appendChild(bandeau);
  annoncer('Partie à deux : en attente. L’autre joueur pourra voir ton adresse IP.');
  const local = new URLSearchParams(location.search).get('reseau') === 'local';
  Promise.resolve(local ? transportLocal(salon) : transportTrystero(salon)).then((t) => {
    if (game !== g) { t.fermer(); return; }
    transport = t;
    t.surMessage((m, id) => {
      if (pair && id !== pair) return;                       // un seul invité
      const maintenant = performance.now();
      if (!accepte(maintenant)) return;
      const etat = decoder(m); if (!etat) return;
      if (!pair) { pair = id; annoncer('Partie à deux : connecté.'); }
      cible = etat; dernierRecu = maintenant;
    });
    t.surDepart((id) => { if (id === pair) { retirer(); annoncer('Partie à deux : l’autre joueur est parti.'); } });
  }).catch((e) => { console.warn('[reseau] connexion impossible', e); annoncer('Partie à deux : connexion impossible.'); });
}

export function lateUpdate(dt) {
  if (!transport || !game.player || !game.player.target) return;
  depuisEnvoi += dt;
  if (depuisEnvoi >= 1 / ENVOIS_PAR_S) { depuisEnvoi = 0; transport.envoyer(encoder(game.player.target, aPied)); }
  if (!cible || !game.characters) return;
  if (!avatar) avatar = game.characters.create({ id: 'joueur-distant', colors: { shirt: 0xe6532f }, auto: false });
  affiche = lisser(affiche, cible, dt);
  avatar.place(affiche.x, affiche.y, affiche.z, affiche.h);
  avatar.setSpeed(affiche.s);
  avatar.setVisible(affiche.o === 1 && performance.now() - dernierRecu < 5000);
  avatar.update(dt);
}
