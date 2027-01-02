// Module « garage » (Du) : à l'atelier de modification, au volant, la touche G ouvre un panneau (couleur au choix, 4 améliorations).
import * as THREE from '../../render/three.js';
import { ateliersVercors } from './atelier.js';
import { acheter, NOMS, MODS, MAX_LEVEL, PAINT_COLORS, PRIX_PEINTURE, prixNiveau } from './catalogue.js';
const RAYON = 8;                       // même rayon que l'atelier côté économie (proximity.js, vehicleRadius)
let game = null, aide = null, panneau = null, ouvert = false, message = '';
let vercors = null, desabonner = null, enseignes = [];

const perso = () => game.state.get('activeCharacter') || 'michael';
function vehiculeAuGarage() {
  const id = game.vehicles?.vehicleOf?.(perso()); if (id === undefined) return undefined;
  const p = game.player.position;
  return lieux().some((g) => (g.x - p.x) ** 2 + (g.z - p.z) ** 2 <= RAYON * RAYON) ? id : undefined;
}
function lieux() {
  if (game.city) return game.city.getPOIs?.('garage-mods') || [];
  if (!vercors && game.terrain?.real?.routes) { vercors = ateliersVercors(game.terrain.real.routes); vercors.forEach(planter); }
  return vercors || [];
}
// Enseigne au bord de la route : poteau et panneau, sans collision.
function planter(a) {
  const x = a.x + a.nx * (a.largeur / 2 + 1.5), z = a.z + a.nz * (a.largeur / 2 + 1.5);
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const k = c.getContext('2d');
  k.fillStyle = '#ffcc1a'; k.fillRect(0, 0, 512, 128); k.fillStyle = '#111'; k.font = 'bold 56px system-ui, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(a.nom, 256, 64, 490);
  const enseigne = new THREE.Group();
  const poteau = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4, 8), new THREE.MeshBasicMaterial({ color: 0x333333 })); poteau.position.y = 2;
  const panneauSol = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) })); panneauSol.scale.set(4, 1, 1); panneauSol.position.y = 4.5;
  enseigne.add(poteau, panneauSol); enseigne.position.set(x, game.terrain.getHeightAt(x, z), z); game.render.addToScene(enseigne); enseignes.push(enseigne);
}
const donnees = (id) => game.vehicles.get(id);   // lecture seule (serialize() ne donne pas les identifiants)
// Un modèle importé sans matériau de peinture (userData.paint) ne change pas de couleur : on ne la fait pas payer.
function sansPeinture(id) { const m = game.render.scene?.getObjectByName('vehicle-' + id); return !!(m && (m.userData.paintable === false || (m.userData.external && !m.userData.paint))); }
// #633 : la boutique « respray » débite avant que la voiture soit repeinte. Sur un modèle non peignable, on signale l'échec : l'économie rembourse.
function surAchat(d = {}) {
  if (d.kind !== 'vehicle-mod' || d.data?.mod !== 'paint') return;
  const id = d.data.vehicleId ?? game.vehicles?.vehicleOf?.(d.characterId);
  if (id !== undefined && sansPeinture(id)) game.emit('vehicle:mod-failed', { characterId: d.characterId, itemId: d.itemId, mod: 'paint', reason: 'unpaintable', price: d.price });
}
function bouton(texte, style, action, inactif) {
  const b = document.createElement('button'); b.textContent = texte; b.disabled = !!inactif;
  b.style.cssText = `margin:3px;padding:7px 10px;border:1px solid #889;border-radius:5px;background:#2b3240;color:#fff;cursor:pointer;${style || ''}`;
  b.onclick = action; return b;
}
function dessiner() {
  const id = vehiculeAuGarage(); if (id === undefined) return fermer();
  const eco = game.get('economy'); const v = donnees(id); const mods = v?.mods || {};
  const payer = (args) => { const r = acheter({ eco, vehicles: game.vehicles, id, ...args }); message = r.ok ? `Payé ${r.prix} $` : (r.reason === 'insufficient-funds' ? `Pas assez d'argent (${r.prix} $)` : `Refusé : ${r.reason}`); dessiner(); };
  const titre = document.createElement('div'); titre.textContent = `Atelier — ${eco.getMoney()} $   (G pour fermer)`; titre.style.cssText = 'font-weight:700;margin-bottom:6px';
  const bloquee = sansPeinture(id);
  const peinture = document.createElement('div'); peinture.append(bloquee ? 'Peinture indisponible sur ce modèle ' : `Peinture (${PRIX_PEINTURE} $) `);
  for (const c of bloquee ? [] : PAINT_COLORS) { const b = bouton(v?.color === c ? '✓' : ' ', `background:#${c.toString(16).padStart(6, '0')};width:34px;height:30px`, () => payer({ mod: 'paint', couleur: c }), v?.color === c); b.dataset.couleur = c; peinture.append(b); }
  const lignes = MODS.map((mod) => {
    const n = mods[mod] || 0; const d = document.createElement('div'); d.append(`${NOMS[mod]} : niveau ${n} / ${MAX_LEVEL} `);
    const b = bouton(n >= MAX_LEVEL ? 'Au maximum' : `Niveau ${n + 1} — ${prixNiveau(n + 1)} $`, '', () => payer({ mod, niveau: n + 1 }), n >= MAX_LEVEL); b.dataset.mod = mod; d.append(b); return d;
  });
  const info = document.createElement('div'); info.textContent = message;
  panneau.replaceChildren(titre, peinture, ...lignes, info);
}
function fermer() {
  if (!ouvert) return; ouvert = false; panneau.style.display = 'none'; game.player?.setInputLocked?.(false);
}
function ouvrir() {
  ouvert = true; message = ''; panneau.style.display = 'block'; game.player?.setInputLocked?.(true); document.exitPointerLock?.(); dessiner();
}
function touche(e) {
  if (e.code !== 'KeyG' || e.repeat || game.paused) return;
  if (ouvert) fermer(); else if (vehiculeAuGarage() !== undefined && game.get('economy')) ouvrir();
}
export function init(g) {
  game = g;
  desabonner = g.on?.('economy:purchase', surAchat);
  if (typeof document === 'undefined') return;
  aide = document.createElement('div'); aide.textContent = 'G : atelier de modification';
  aide.style.cssText = 'position:fixed;left:50%;bottom:18%;transform:translateX(-50%);z-index:40;background:#000b;color:#fff;padding:8px 14px;border-radius:6px;font:15px system-ui;display:none';
  panneau = document.createElement('div'); panneau.id = 'du-garage';
  panneau.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:41;background:#141821ee;color:#fff;padding:16px;border-radius:8px;font:15px system-ui;display:none;max-width:92vw';
  document.body.append(aide, panneau); document.addEventListener('keydown', touche);
}
export function update() {
  if (!aide) return;
  const la = vehiculeAuGarage() !== undefined;
  aide.style.display = la && !ouvert ? 'block' : 'none';
  if (ouvert && !la) fermer();
}
export function dispose() { desabonner?.(); desabonner = null; if (!aide) return; fermer(); enseignes.forEach((o) => o.removeFromParent()); enseignes = []; vercors = null; document.removeEventListener('keydown', touche); aide.remove(); panneau.remove(); aide = panneau = null; }
