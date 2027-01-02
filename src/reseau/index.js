// Jeu à deux, à pied (décision 0019, Bu). INACTIF sans ?salon=<code> : aucune connexion, aucun chargement de la bibliothèque.
// Non synchronisé : véhicules, trafic, piétons, combats, argent, missions, heure, météo.
import { REFUS, estRefus, ENVOIS_PAR_S, silencieux, nouveauSalon, lireSalon, encoder, decoder, limiteur, lisser } from './protocole.mjs';
import { transportLocal, transportTrystero } from './transports.js';

let game = null, transport = null, pair = null, avatar = null, cible = null, affiche = null;
let aPied = true, depuisEnvoi = 0, dernierRecu = 0, bandeau = null, desabonner = null;
let accepte = limiteur();
let texte = null, bouton = null;
let dernierEnvoi = 0;
const meRefusent = new Map(), aiRefuse = new Map();   // id -> échéance du refus reçu / heure du dernier refus envoyé

function envoyerEtat() {
  if (!transport || !game.player || !game.player.target) return;
  dernierEnvoi = performance.now();
  transport.envoyer(encoder(game.player.target, aPied));
}

function retirer() {
  if (avatar && game.characters) game.characters.remove(avatar);
  avatar = null; pair = null; cible = null; affiche = null; accepte = limiteur();
}
function annoncer(t, inviter = false) {
  if (!bandeau) return;
  texte.textContent = t; bouton.hidden = !inviter;
}
async function copierLien() {
  try { await navigator.clipboard.writeText(location.href); bouton.textContent = 'Lien copié'; }
  catch (e) { bouton.textContent = 'Copie l’adresse de la page'; }
}

export function init(g) {
  game = g;
  if (typeof location === 'undefined') return;
  const neuf = nouveauSalon(location.search, crypto.getRandomValues(new Uint8Array(16)));
  if (neuf) history.replaceState(null, '', location.pathname + neuf + location.hash);
  const salon = lireSalon(location.search);
  if (!salon) return;
  g.reseau = { actif: true, get pair() { return pair; }, get distant() { return affiche; } };
  desabonner = g.on('player:visible', (d) => { aPied = !!(d && d.visible); });
  bandeau = document.createElement('div');
  bandeau.style.cssText = 'position:fixed;top:64px;right:8px;max-width:200px;z-index:50;background:#000a;color:#fff;font:12px system-ui;padding:4px 10px;border-radius:6px;pointer-events:none';
  texte = document.createElement('div');
  bouton = document.createElement('button');
  bouton.type = 'button'; bouton.textContent = 'Copier le lien d’invitation';
  bouton.style.cssText = 'margin-top:4px;pointer-events:auto;cursor:pointer;font:12px system-ui';
  bouton.onclick = copierLien;
  bandeau.append(texte, bouton);
  document.body.appendChild(bandeau);
  annoncer('Partie à deux : en attente. L’autre joueur pourra voir ton adresse IP.', true);
  const local = new URLSearchParams(location.search).get('reseau') === 'local';
  Promise.resolve(local ? transportLocal(salon) : transportTrystero(salon)).then((t) => {
    if (game !== g) { t.fermer(); return; }
    transport = t;
    t.surMessage((m, id) => {
      const maintenant = performance.now();
      if (estRefus(m)) {                                     // la partie est complète pour nous
        meRefusent.set(id, maintenant + 3000);
        if (id === pair) retirer();
        if (!pair) annoncer('Partie complète : deux joueurs sont déjà connectés.');
        return;
      }
      if (pair && id !== pair) {                             // un seul invité : on le dit au joueur en trop
        if (maintenant - (aiRefuse.get(id) || -Infinity) >= 1000 && decoder(m)) { aiRefuse.set(id, maintenant); t.envoyer(REFUS, id); }
        return;
      }
      if (meRefusent.get(id) > maintenant) return;
      if (!accepte(maintenant)) return;
      const etat = decoder(m); if (!etat) return;
      if (!pair) { pair = id; annoncer('Partie à deux : connecté.'); }
      cible = etat; dernierRecu = maintenant;
    });
    // Un onglet caché n'affiche plus d'images : ce battement d'une seconde évite qu'on le croie parti.
    setInterval(() => { if (performance.now() - dernierEnvoi >= 900) envoyerEtat(); }, 1000);
    t.surDepart((id) => { if (id === pair) { retirer(); annoncer('Partie à deux : l’autre joueur est parti.'); } });
  }).catch((e) => { console.warn('[reseau] connexion impossible', e); annoncer('Partie à deux : connexion impossible.'); });
}

export function lateUpdate(dt) {
  if (!transport || !game.player || !game.player.target) return;
  depuisEnvoi += dt;
  if (depuisEnvoi >= 1 / ENVOIS_PAR_S) { depuisEnvoi = 0; envoyerEtat(); }
  if (pair && silencieux(dernierRecu, performance.now())) { retirer(); annoncer('Partie à deux : l’autre joueur ne répond plus.', true); }
  if (!cible || !game.characters) return;
  if (!avatar) avatar = game.characters.create({ id: 'joueur-distant', colors: { shirt: 0xe6532f }, auto: false });
  affiche = lisser(affiche, cible, dt);
  avatar.place(affiche.x, affiche.y, affiche.z, affiche.h);
  avatar.setSpeed(affiche.s);
  avatar.setVisible(affiche.o === 1 && performance.now() - dernierRecu < 5000);
  avatar.update(dt);
}
