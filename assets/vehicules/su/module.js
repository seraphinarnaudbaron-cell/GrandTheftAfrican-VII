// Module « accessoires » (Su) : game.accessoires.attacher(vehicleId, type) / detacher(vehicleId).
// Équipe d'office une partie des voitures (voir trafic.js) ; ?accessoires=non pour couper.
// Démonstration : ajouter ?accessoires=demo à l'adresse (cinq voitures près du joueur, un accessoire chacune).
// Suit le maillage « vehicle-<id> » créé par src/render/world.js. Collision des remorques : visuelle seulement (elles pivotent hors des murs, sans freiner la voiture).
import * as THREE from '../../../src/render/three.js';
import { creer, liberer, TRACTES, TYPES } from './accessoires.js';
import { pointAttelage, suivre } from './attelage.js';
import { choisir, MAX_EQUIPES } from './trafic.js';

const RAYON = { remorque: 0.75, caravane: 1.05 };   // demi-largeur, pour la collision des tractés
const equipes = new Map();   // vehicleId -> { type, objet, essieu }
let jeu = null, demo = false, auto = true, compteur = 0;
const vus = new Set();   // véhicules déjà examinés : un accessoire retiré n'est pas remis

export function detacher(id) { const e = equipes.get(id); if (!e) return false; if (e.objet) liberer(e.objet); equipes.delete(id); return true; }
export function attacher(id, type) {
  const v = jeu && jeu.vehicles && jeu.vehicles.list().find((x) => x.id === id);
  if (!v || !TYPES.includes(type) || v.params.size.w < 1.4) return false;   // pas sur les deux-roues
  detacher(id); equipes.set(id, { type, objet: null, essieu: null, size: v.params.size }); return true;
}

export function init(game) {
  jeu = game; equipes.clear(); vus.clear(); compteur = 0;
  const option = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('accessoires') : null;
  demo = option === 'demo'; auto = option !== 'non' && option !== 'demo';
  game.accessoires = { attacher, detacher, types: TYPES, liste: () => [...equipes].map(([vehicleId, e]) => ({ vehicleId, type: e.type })) };
  if (game.on) game.on('vehicle:remove', (d) => d && detacher(d.vehicleId));
}

// Les modèles importés n'ont pas la hauteur théorique du type : on mesure le maillage affiché (sans jamais dépasser la valeur du type)
function hauteurReelle(mesh, defaut) {
  mesh.updateWorldMatrix(true, true);
  const haut = new THREE.Box3().setFromObject(mesh).max.y - mesh.position.y;
  return Number.isFinite(haut) && haut > 0.5 ? Math.min(haut, defaut) : defaut;
}

function equiperCirculation() {
  for (const v of jeu.vehicles.list()) {
    if (equipes.size >= MAX_EQUIPES) return;
    if (vus.has(v.id)) continue;
    vus.add(v.id);
    const type = choisir(v.type, v.id);
    if (type) attacher(v.id, type);
  }
}

function poserDemo() {
  const p = jeu.player && jeu.player.position; if (!p || !jeu.terrain || !jeu.terrain.ready) return;
  demo = false;
  TYPES.forEach((type, i) => { const v = jeu.vehicles.spawn('city_hatch', { x: p.x + (i - 2) * 3.5, z: p.z + 9, y: p.y, persistent: true }); if (v) attacher(v.id, type); });
}

export function lateUpdate() {
  if (!jeu || !jeu.render || !jeu.render.scene) return;
  if (demo) poserDemo();
  if (auto && compteur++ % 60 === 0) equiperCirculation();
  for (const [id, e] of equipes) {
    const m = jeu.render.scene.getObjectByName('vehicle-' + id); if (!m) continue;
    const tracte = TRACTES[e.type];
    const parent = tracte ? jeu.render.scene : m;
    // le rendu peut remplacer le maillage (modèle importé) et libérer ses enfants : on reconstruit alors l'accessoire
    if (!e.objet || e.objet.parent !== parent) { if (e.objet) liberer(e.objet); e.objet = creer(e.type, THREE, e.type === 'galerie' ? { ...e.size, h: hauteurReelle(m, e.size.h) } : e.size); parent.add(e.objet); }
    e.objet.visible = m.visible;
    if (!tracte) continue;
    const v = { x: m.position.x, z: m.position.z, heading: m.rotation.y };
    const h = pointAttelage(v, e.size.l);
    const phys = jeu.physics && jeu.physics.resolveCapsule;
    const corriger = phys ? (a, b) => jeu.physics.resolveCapsule({ x: a.x, y: m.position.y, z: a.z }, { x: b.x, y: m.position.y, z: b.z }, { radius: RAYON[e.type], height: 1.5 }) : null;
    e.essieu = suivre(e.essieu, h, v.heading, tracte, corriger);
    const sol = jeu.terrain && jeu.terrain.getHeightAt ? jeu.terrain.getHeightAt(e.essieu.x, e.essieu.z) : m.position.y;
    e.objet.rotation.order = 'YXZ';
    e.objet.position.set(h.x, m.position.y, h.z);
    e.objet.rotation.set(Math.atan2(sol - m.position.y, tracte), e.essieu.heading, 0);
  }
}
