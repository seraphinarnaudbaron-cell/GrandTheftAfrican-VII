// Stand de tir : liaison avec le jeu (marqueur, cible, pistolet prêté, HUD par les événements `mission:*`).
import * as THREE from '../render/three.js';
import { TIR, creerTir } from './tir.js';

const ID = 'activite:stand-de-tir';
const ARME = 'pistol';
let game = null, tir = null, poste = null, cercle = null, cible = null, prete = false, offs = [];

/** `lieu` = { x, y, z, heading } : un point de route dégagé. */
export function installer(g, lieu) {
  retirer(); game = g; poste = lieu;
  tir = creerTir(poste, (x, z) => game.terrain.getHeightAt(x, z));
  cercle = new THREE.Mesh(new THREE.CylinderGeometry(TIR.rayonDepart, TIR.rayonDepart, 0.6, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xff5a4d, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
  cible = new THREE.Mesh(new THREE.SphereGeometry(TIR.rayonCible, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff2d20 }));
  for (const m of [cercle, cible]) { m.name = 'activite-stand'; game.render.addToScene(m, { castShadow: false, receiveShadow: false }); }
  cercle.position.set(poste.x, poste.y + 0.3, poste.z); cible.visible = false;
  const stop = () => { if (tir.annuler()) fermer(); };
  offs = ['player:death', 'player:busted', 'character:switched'].map((e) => game.on(e, stop));
  offs.push(game.on('mission:started', (d) => { if (d && !String(d.id).startsWith('activite:')) stop(); }));
  offs.push(game.on('weapon:fire', (d) => { if (d && d.direction && d.position) for (const e of tir.tirer(d.position, d.direction)) traiter(e); }));
}
export function retirer() {
  for (const off of offs) off();
  offs = [];
  if (game && cercle) { game.render.removeFromScene(cercle); game.render.removeFromScene(cible); rendreArme(); }
  tir = cercle = cible = null; prete = false;
}
export const actif = () => !!tir && tir.etat !== 'attente';
export const etatStand = () => tir && { etat: tir.etat, score: tir.score, reste: tir.reste, cible: tir.cible, poste };

/** Prête un pistolet seulement si le joueur n'en a pas, et le reprend ensuite. */
function preterArme() {
  const c = game.combat; if (!c) return;
  if (c.list().some((a) => a.weaponId === ARME)) c.addAmmo(ARME, 48); else { c.give(ARME, 60); prete = true; }
  c.setCurrent(ARME);
}
function rendreArme() { if (prete && game.combat) game.combat.remove(ARME); prete = false; }
function fermer() { cible.visible = false; rendreArme(); game.emit('mission:aborted', { id: ID }); }
function objectif(texte, limite) { game.emit('mission:objective', { id: ID, text: texte, target: null, timeLimit: limite }); }
function montrerCible() {
  cible.visible = true; cible.position.set(tir.cible.x, tir.cible.y, tir.cible.z);
  objectif(`Touche la cible rouge — score ${tir.score}`, Math.max(1, tir.reste));
}
function traiter(e) {
  if (e.type === 'decompte') { if (e.n === TIR.decompte) { preterArme(); game.emit('mission:started', { id: ID, title: 'Stand de tir' }); } objectif(`Stand de tir : prêt dans ${e.n}…`); }
  else if (e.type === 'ouvert' || e.type === 'touche') montrerCible();
  else if (e.type === 'annule') fermer();
  else if (e.type === 'fini') {
    cible.visible = false; rendreArme();
    game.emit('mission:passed', { id: ID, title: `Stand de tir : ${e.score} cibles (médaille : ${e.medaille})`, time: TIR.duree, gold: e.medaille === 'or', reward: { money: e.prime }, clearWanted: true,   // les tirs du stand valent des étoiles (police : shot_fired) : la séance finie les efface
       skipped: false });
  }
}
function viserDevant() {
  const cam = game.render.camera; if (!cam || !cam.getWorldDirection) return;
  const d = cam.getWorldDirection(new THREE.Vector3());
  if (Math.hypot(d.x, d.z) > 0.1) poste.heading = Math.atan2(d.x, d.z);
}
export function avancer(dt, libre) {
  if (!tir) return;
  const p = game.player.position; const v = game.vehicles.vehicleOf('player');
  if (tir.etat === 'decompte') viserDevant();   // les cibles sortent là où le joueur regarde à la fin du décompte
  for (const e of tir.avancer(dt, { x: p.x, z: p.z, aPied: v === null || v === undefined, libre })) traiter(e);
}
