// Entrer dans un bâtiment (Sam). Une porte sur une façade réelle du Vercors ; touche d'interaction (E / F) pour entrer
// et sortir. La pièce est construite très haut au-dessus de la porte : le joueur y est téléporté, avec son propre sol,
// ses collisions et une caméra gardée entre les murs. Modèle intérieur : Zoé (assets/interieurs/zoe/).
// Ne fait rien hors carte du Vercors (pas de terrain.real).
import * as THREE from '../../render/three.js';
import * as boutique from '../../../assets/interieurs/zoe/boutique.mjs';
import * as appartement from '../../../assets/interieurs/zoe/appartement.mjs';
import * as bureau from '../../../assets/interieurs/zoe/bureau.mjs';
import { construire } from '../../../assets/interieurs/zoe/commun.mjs';
import { facadeRue, collisionsPiece, sondePiece } from './logique.js';

// Bâtiment 1044 : « supérette » proposée par Aristide ; le rattachement à l'emprise réelle est SUPPOSÉ.
// 1004 et 1012 : usage « Résidentiel » (BD TOPO), proches de l'épicerie. Les bâtiments commerciaux ont déjà une vitrine.
const PORTES = [
  { bati: 1044, enseigne: 'ÉPICERIE', fond: '#1f6b3a', modele: boutique },
  { bati: 1004, enseigne: 'RÉSIDENCE', fond: '#2f4a6b', modele: appartement },
  { bati: 1012, enseigne: 'BUREAUX', fond: '#4a4e57', modele: bureau },
];
const ALTITUDE = 600;   // m : bien au-dessus du relief, rien n'y gêne
const PORTEE = 1.8;     // m

let game = null, dehors = null, aide = null, dedans = null, portes = [], abonnements = [];

function enseigne(texte, fond) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = fond; g.fillRect(0, 0, 512, 96);
  g.fillStyle = '#fff'; g.font = 'bold 60px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(texte, 256, 50);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map });
}

function poserPorte(def) {
  const emprise = game.terrain.real.batiments[def.bati];
  const f = emprise && facadeRue(emprise.pts, game.terrain.real.routes);
  if (!f) return null;
  const y = game.terrain.getHeightAt(f.mx + f.nx * 0.6, f.mz + f.nz * 0.6);
  const g = new THREE.Group(); g.name = 'porte-' + def.bati;
  const boite = (l, h, p, x, yy, z, materiau) => { const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), materiau); m.position.set(x, yy, z); g.add(m); };
  boite(1.45, 2.55, 0.1, 0, 1.27, 0.05, new THREE.MeshLambertMaterial({ color: 0x7a3328 }));
  boite(1.15, 2.35, 0.1, 0, 1.18, 0.09, new THREE.MeshLambertMaterial({ color: 0x24333d }));
  boite(0.06, 0.34, 0.06, 0.4, 1.15, 0.17, new THREE.MeshLambertMaterial({ color: 0xc9b458 }));
  boite(2.4, 0.45, 0.08, 0, 2.85, 0.08, enseigne(def.enseigne, def.fond));
  g.position.set(f.mx, y, f.mz); g.rotation.y = Math.atan2(f.nx, f.nz);
  dehors.add(g);
  return { def, x: f.mx + f.nx * 0.7, z: f.mz + f.nz * 0.7, y, cap: Math.atan2(f.nx, f.nz) };
}

const prochePorte = (p) => portes.find((q) => Math.hypot(p.x - q.x, p.z - q.z) < PORTEE && Math.abs(p.y - q.y) < 2);

function entrer(porte) {
  const { modele } = porte.def, { PIECE, PORTE, BOITES, NOM } = modele;
  const ox = porte.x, oz = porte.z;
  // Le modèle de Zoé est ouvert en haut (aperçu) : on ajoute le plafond pour le jeu.
  const plafond = { nom: 'mur-plafond', x: 0, y: PIECE.hauteur, z: 0, l: PIECE.largeur + 0.4, h: 0.2, p: PIECE.profondeur + 0.4, c: 0xd8d0c0 };
  const piece = construire(THREE, [...BOITES, plafond], NOM);
  piece.position.set(ox, ALTITUDE, oz);
  piece.children[0].material.emissive.setHex(0x222222);   // lisible aussi la nuit, sans ajouter de lumière
  piece.children[0].frustumCulled = false;
  game.render.addToScene(piece);
  const sortie = { x: ox + PORTE.x, z: oz + PIECE.profondeur / 2 - 0.5 };
  dedans = { porte, piece, sortie, sonde: game.render.rig.probe };
  game.player.setGroundProvider(() => ALTITUDE);
  game.player.setCollisionResolver(collisionsPiece(BOITES, PIECE, ox, oz));
  game.render.setCameraCollisionProbe(sondePiece(PIECE, ox, ALTITUDE, oz));
  game.player.teleport(sortie.x, sortie.z - 0.6, ALTITUDE, Math.PI);
  game.render.rig.yaw = 0;   // yaw = côté où se tient la caméra : 0 la place côté porte, elle regarde le fond
}

/** Rend au joueur et à la caméra leurs réglages d'extérieur et libère la pièce. */
function restaurer() {
  const { piece, sonde } = dedans;
  dedans = null;
  game.player.setGroundProvider(null);
  const physique = game.physics;
  game.player.setCollisionResolver(physique?.resolveCapsule ? (a, b, c) => physique.resolveCapsule(a, b, c) : null);
  game.render.setCameraCollisionProbe(sonde);
  game.render.removeFromScene(piece);
  piece.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); o.dispose?.(); });
}

function sortir() {
  const { porte } = dedans;
  restaurer();
  game.player.teleport(porte.x, porte.z, porte.y, porte.cap);
  game.render.rig.yaw = porte.cap;   // caméra côté rue : sinon elle part dans le mur du bâtiment
}

// Le joueur envoie « player:interact » puis, dans la même pile, « vehicle:enter-request » : on agit juste après.
const auVolant = () => { const v = game.state.get('inVehicle'); return v != null && v !== false; };   // false au départ, null après une sortie

function interagir(e) {
  if (!e?.position) return;
  const { x, y, z } = e.position;
  queueMicrotask(() => {
    if (!dehors) return;
    if (dedans) {
      // Une voiture garée sous la pièce ne doit pas « aspirer » le joueur à travers le plancher.
      if (auVolant()) { game.emit('vehicle:exit-request', { characterId: 'player' }); game.player.teleport(x, z, ALTITUDE); }
      const { sortie } = dedans;
      if (Math.hypot(x - sortie.x, z - sortie.z) < PORTEE) sortir();
    } else if (!auVolant()) {   // devant une porte, la voiture à portée reste prioritaire
      const porte = prochePorte({ x, y, z });
      if (porte) entrer(porte);
    }
  });
}

/** Sauvegarde chargée ou position imposée par un autre module : remet la pièce et le joueur d'accord. */
function recoller(p) {
  if (dedans) {
    const { PIECE } = dedans.porte.def.modele;
    const dans = Math.abs(p.y - ALTITUDE) < 5 && Math.abs(p.x - dedans.porte.x) <= PIECE.largeur / 2 + 0.5 && Math.abs(p.z - dedans.porte.z) <= PIECE.profondeur / 2 + 0.5;
    if (!dans) restaurer();
  } else if (p.y > ALTITUDE - 100) {   // sauvegarde faite à l'intérieur puis rechargée
    const porte = portes.find((q) => {
      const { PIECE } = q.def.modele;
      return Math.abs(p.x - q.x) <= PIECE.largeur / 2 + 0.5 && Math.abs(p.z - q.z) <= PIECE.profondeur / 2 + 0.5;
    });
    if (porte) entrer(porte);
  }
}

export function init(g) {
  game = g;
  if (!game.terrain?.real?.batiments || !game.render || !game.player) return;
  dehors = new THREE.Group(); dehors.name = 'interieurs-portes';
  portes = PORTES.map(poserPorte).filter(Boolean);
  game.render.addToScene(dehors);
  aide = document.createElement('div');
  aide.style.cssText = 'position:fixed;left:50%;bottom:18%;transform:translateX(-50%);padding:6px 14px;border-radius:6px;background:rgba(0,0,0,.65);color:#fff;font:16px sans-serif;display:none;pointer-events:none;z-index:20';
  document.body.appendChild(aide);
  abonnements = [
    game.on('player:interact', interagir),
    // Mort à l'intérieur : la réapparition a placé le joueur sur notre sol en l'air ; setGroundProvider(null) le repose sur le terrain.
    game.on('player:respawn', () => { if (dedans) restaurer(); }),
  ];
}

export function update() {
  if (!aide) return;
  const p = game.player.getPosition?.() ?? game.player.position;
  let texte = '';
  if (p && !auVolant()) recoller(p);
  if (p) {
    if (dedans) { if (Math.hypot(p.x - dedans.sortie.x, p.z - dedans.sortie.z) < PORTEE) texte = 'E : sortir'; }
    else if (prochePorte(p)) texte = 'E : entrer';
  }
  aide.textContent = texte;
  aide.style.display = texte ? 'block' : 'none';
}

export function dispose() {
  if (dedans) restaurer();
  for (const off of abonnements) if (typeof off === 'function') off();
  abonnements = [];
  if (dehors) { game.render.removeFromScene(dehors); dehors.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }
  aide?.remove();
  dehors = aide = null; portes = [];
}

/** Pour les tests et les captures : portes posées et état courant. */
export const getPortes = () => portes;
export const estDedans = () => !!dedans;
