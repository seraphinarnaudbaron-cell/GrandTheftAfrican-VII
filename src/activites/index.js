// Activités annexes (Jade, département d3, Issue #425). Première activité : une course de rue contre la montre.
// Départ : s'arrêter au volant dans le cercle vert. Le module ne parle au reste du jeu que par les API publiques et le bus ;
// l'affichage, la prime et la sauvegarde automatique passent par les événements `mission:*` (contrat de claude/mona.md).
import * as THREE from '../render/three.js';
import { CONFIG, construireParcours, creerCourse } from './course.js';

const ID = 'activite:course-de-rue';
const TITRE = 'Course de rue';
let game = null, parcours = null, course = null, voiture = null, anneaux = null, meilleur = null, echec = false, indice = false, offs = [];

export function init(g) {
  dispose(); game = g;
  game.activites = { etat };
  const abandon = () => { if (course && (course.etat === 'course' || course.etat === 'decompte')) { course.remettre(); course.arme = false; game.emit('mission:aborted', { id: ID }); } };
  offs = ['player:death', 'player:busted', 'character:switched'].map((e) => game.on(e, abandon));
  offs.push(game.on('mission:started', (d) => { if (d && d.id !== ID) abandon(); }));
  offs.push(game.on('mission:retry-request', recommencer));
}
export function dispose() {
  for (const off of offs) off();
  offs = []; if (anneaux && game) for (const a of Object.values(anneaux)) game.render.removeFromScene(a);
  anneaux = parcours = course = voiture = null; echec = indice = false;
}

function anneau(couleur, rayon) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rayon, rayon, 1, 32, 1, true), new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  m.name = 'activite-marqueur';
  game.render.addToScene(m, { castShadow: false, receiveShadow: false });
  return m;
}

function preparer() {
  const t = game.terrain, p = game.player, v = game.vehicles;
  if (!t || t.ready === false || !t.getRoadGraph || !p || !p.position || !v || !game.render || !game.render.addToScene) return;
  const trace = construireParcours(t.getRoadGraph(), p.position);
  if (!trace) return;
  parcours = trace; course = creerCourse(parcours);
  const d = parcours.depart;
  voiture = v.spawn('sport_coupe', { x: d.x, z: d.z, y: d.y, heading: d.heading });
  anneaux = { depart: anneau(0x39d98a, CONFIG.rayonDepart), point: anneau(0xffc53d, CONFIG.rayonPoint) };
  anneaux.depart.position.set(d.x, d.y + 0.5, d.z); anneaux.point.visible = false;
}

const bloque = () => !!((game.police && game.police.blocksActivities) || (game.missions && game.missions.current && game.missions.current()));

function objectif(texte, etape, cible) {
  const reste = course.etat === 'course' ? Math.max(1, course.limite - course.temps) : undefined;
  game.emit('mission:objective', { id: ID, step: etape, total: parcours.points.length, text: texte, target: cible ? { x: cible.x, z: cible.z, radius: CONFIG.rayonPoint } : null, timeLimit: reste });
}
function viser() {
  const c = parcours.points[course.point];
  anneaux.point.visible = true; anneaux.point.position.set(c.x, c.y + 0.5, c.z);
  objectif(`Point de passage ${course.point + 1} / ${parcours.points.length}`, course.point, c);   // le HUD affiche step + 1
}

function traiter(e) {
  if (e.type === 'decompte') { if (e.n === CONFIG.decompte) game.emit('mission:started', { id: ID, title: TITRE }); objectif(`Départ dans ${e.n}…`, 0, null); }
  else if (e.type === 'annulee') game.emit('mission:aborted', { id: ID });
  else if (e.type === 'depart') viser();
  else if (e.type === 'point') { game.emit('mission:checkpoint', { id: ID, step: e.n }); viser(); }
  else if (e.type === 'ratee') { echec = true; anneaux.point.visible = false; game.emit('mission:failed', { id: ID, title: TITRE, reason: e.raison === 'timeout' ? 'timeout' : 'Tu as abandonné la voiture', failures: 1, canSkip: false }); }
  else if (e.type === 'finie') {
    anneaux.point.visible = false; if (meilleur === null || e.temps < meilleur) meilleur = e.temps;
    game.emit('mission:passed', { id: ID, title: `${TITRE} : ${e.temps.toFixed(1)} s (médaille : ${e.medaille})`, time: e.temps, gold: e.medaille === 'or', reward: { money: e.prime }, clearWanted: false, skipped: false });
  }
}

/** Bouton « Retry » de l'écran d'échec : la voiture revient au départ. */
function recommencer() {
  if (!echec || !course) return;
  echec = false; course.remettre();
  const d = parcours.depart; const id = game.vehicles.vehicleOf('player') ?? (voiture && voiture.id);
  if (id !== null && id !== undefined) game.vehicles.setState(id, { x: d.x, y: d.y, z: d.z, heading: d.heading, vx: 0, vz: 0, yawRate: 0 });
  game.emit('mission:retry', { id: ID, step: 0 });
}

/** Indication près du départ. Jamais quand la course n'est pas réarmée : un objectif effacerait l'écran d'arrivée ou d'échec. */
function indiquer(voulu) {
  if (voulu === indice) return;
  indice = voulu;
  const d = parcours.depart;
  if (voulu) game.emit('mission:objective', { id: ID, text: 'Course de rue : au volant, arrête-toi dans le cercle vert', target: { x: d.x, z: d.z, radius: CONFIG.rayonDepart } });
  else if (course.etat === 'attente') game.emit('mission:aborted', { id: ID });
}

export function update(dt) {
  if (!game || !(dt > 0)) return;
  if (!course) { preparer(); return; }
  if (course.etat === 'attente' && bloque()) { course.arret = 0; indiquer(false); return; }
  const id = game.vehicles.vehicleOf('player'); const v = id === null || id === undefined ? null : game.vehicles.get(id);
  const s = v ? { x: v.state.x, z: v.state.z, vitesse: Math.hypot(v.state.vx, v.state.vz), auVolant: true } : { x: game.player.position.x, z: game.player.position.z, vitesse: 0, auVolant: false };
  for (const e of course.avancer(dt, s)) traiter(e);
  indiquer(course.etat === 'attente' && course.arme && Math.hypot(s.x - parcours.depart.x, s.z - parcours.depart.z) < CONFIG.rayonIndice);
}

export function etat() { return course ? { etat: course.etat, point: course.point, temps: course.temps, meilleur, parcours, voitureId: voiture && voiture.id } : null; }
export function serialize() { return { version: 1, meilleur }; }
export function deserialize(d) { meilleur = d && d.version === 1 && Number.isFinite(d.meilleur) && d.meilleur > 0 ? d.meilleur : null; }
