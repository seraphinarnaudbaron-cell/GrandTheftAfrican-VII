// Chalets du secteur C5 (Ti). Ne fait rien hors `?carte=vercors`. Charge les 10 GLB de assets/batiments/ti/ seulement quand le joueur est à moins de
// PORTEE m du secteur (« à la demande »), les pose sur le relief d'après objets.json (calculé par placer.py : hors routes, eau et bâtiments). 1 appel de dessin par chalet.
// Limite connue : pas de collision (le joueur traverse les chalets).
import * as THREE from '../../../../render/three.js';
import { GLTFLoader } from '../../../../import/vendor/GLTFLoader.js';
import { boitesEmprise } from './boites.js';
import { panneaux } from './habillage.js';
import { jardin, routeLaPlusProche } from './jardin.js';
import { REPERES, reperesActifs } from '../../../../art/buildings/vercors-reperes-ids.js';

// Un chalet se pose sur son vrai bâtiment (emprises.json) dès que cette emprise est retirée du rendu générique (présente dans REPERES) ; sinon il garde la pose d'objets.json.
export const poseDe = (objet, emprises, reservees) => {
  const e = emprises.find((x) => x.modele === objet.modele);
  return e && reservees[e.emprise] ? e : { ...objet, sx: 1, sz: 1 };
};

export const PORTEE = 350;
const BOITE = { x0: -400, x1: 0, z0: 400, z1: 800 };
export const distanceAuSecteur = (x, z) => Math.hypot(Math.max(BOITE.x0 - x, 0, x - BOITE.x1), Math.max(BOITE.z0 - z, 0, z - BOITE.z1));

let boites = [];
let game = null, groupe = null, demande = false, stats = { demande: false, poses: 0, erreurs: 0, denivele: [] };

export function init(g) {
  game = g; demande = false; boites = []; stats = { demande: false, poses: 0, erreurs: 0, denivele: [] };
  if (!g.terrain?.real) return;
  groupe = new THREE.Group(); groupe.name = 'chalets-c5-ti'; g.render?.addToScene?.(groupe, { castShadow: true, receiveShadow: true });
  g.chaletsTi = { getColliders: () => boites,   // boîtes prêtes pour la physique (pas encore branchées : aucune API d'ajout)
    getStats: () => stats, getGroup: () => groupe };
}

// Maison à bardage bois de la photo 9 : emprise 308 habillée en un seul maillage (1 appel de dessin).
function habiller() {
  const b = game.terrain.real?.batiments?.[308]; if (!b?.pts) return;
  let yMin = Infinity, yMax = -Infinity;
  for (const [x, z] of b.pts) { const y = game.terrain.getHeightAt(x, z); yMin = Math.min(yMin, y); yMax = Math.max(yMax, y); }
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const p of panneaux(b.pts, yMin, yMax, b.h > 0 ? Math.min(b.h, 40) : 7)) {
    c.setHex(p.couleur);
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...p.coins[k]); nor.push(...p.normale); col.push(c.r, c.g, c.b); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
  m.name = 'habillage-308'; m.receiveShadow = true; groupe.add(m); stats.habillage = pos.length / 9;
}

// Jardins (écart 2 de #664) : un seul maillage pour les 10, donc 1 appel de dessin.
function jardins(poses, routes) {
  const bats = game.terrain.real?.batiments || [], h = (x, z) => game.terrain.getHeightAt(x, z);
  const dans = (x, z, pts) => pts.reduce((d, [ax, az], i) => { const [bx, bz] = pts[(i + 1) % pts.length]; return (az > z) !== (bz > z) && x < ax + ((z - az) * (bx - ax)) / (bz - az) ? !d : d; }, false);
  const pos = [], col = [], c = new THREE.Color();
  for (const { o, demiL, demiP } of poses) {
    const voisins = bats.filter((b) => Math.hypot(b.pts[0][0] - o.x, b.pts[0][1] - o.z) < 60);
    const libre = (x, z) => !voisins.some((b) => dans(x, z, b.pts)) && !((routeLaPlusProche(x, z, routes)?.distance ?? 99) < 3);
    const r = routeLaPlusProche(o.x, o.z, routes);
    for (const [couleur, pts] of Object.entries(jardin(o, demiL, demiP, r?.point, h, libre))) { c.setHex(+couleur); for (const p of pts) { pos.push(...p); col.push(c.r, c.g, c.b); } }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
  m.name = 'jardins-c5'; m.receiveShadow = true; groupe.add(m); stats.jardins = pos.length / 9;
}

async function charger() {
  demande = true; stats.demande = true;
  try { habiller(); } catch (e) { stats.erreurs++; console.warn('chalets C5 : habillage non posé', e); }
  const loader = new GLTFLoader(); const cible = groupe;
  let objets = [], emprises = [];
  try { objets = await (await fetch(new URL('./objets.json', import.meta.url))).json(); } catch (e) { stats.erreurs++; console.warn('chalets C5 : objets.json illisible', e); return; }
  try { emprises = await (await fetch(new URL('./emprises.json', import.meta.url))).json(); } catch (e) { console.warn('chalets C5 : emprises.json illisible', e); }
  const reservees = reperesActifs() ? REPERES : {};
  stats.surEmprise = 0;
  const poses = [], cibleJardins = groupe;
  for (const objet of objets) {
    const o = poseDe(objet, emprises, reservees);
    try {
      const gltf = await loader.loadAsync(new URL(`../../../../../assets/batiments/ti/${o.modele}.glb`, import.meta.url).href);
      if (cible !== groupe) return;   // module libéré entre-temps
      const m = gltf.scene; m.name = o.modele; m.rotation.y = o.rot; m.scale.set(o.sx, 1, o.sz); if (o.emprise !== undefined) stats.surEmprise++;
      const boite = new THREE.Box3(); m.traverse((x) => { if (x.isMesh) { x.geometry.computeBoundingBox(); boite.union(x.geometry.boundingBox); } });
      boite.min.x *= o.sx; boite.max.x *= o.sx; boite.min.z *= o.sz; boite.max.z *= o.sz;
      const c = Math.cos(o.rot), s = Math.sin(o.rot), h = [];
      for (const u of [boite.min.x, 0, boite.max.x]) for (const v of [boite.min.z, 0, boite.max.z]) h.push(game.terrain.getHeightAt(o.x + u * c + v * s, o.z - u * s + v * c));
      const bas = Math.min(...h), haut = Math.max(...h);
      m.position.set(o.x, Math.min(bas + 0.55, haut), o.z);   // socle enterré de 0,6 m : aucun vide sous la maison
      // murs seulement (sans débord de toit ni balcon) : emprise du socle, sommets y < 0
      let l = 0, p = 0; m.traverse((x) => { if (x.isMesh) { const a = x.geometry.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) < -0.5) { l = Math.max(l, Math.abs(a.getX(i))); p = Math.max(p, -a.getZ(i));   /* arrière : pas de marche de seuil */ } } });
      boites.push(...boitesEmprise(o.x, o.z, o.rot, l * o.sx, p * o.sz, bas, m.position.y + boite.max.y));
      poses.push({ o, demiL: l * o.sx, demiP: p * o.sz });
      stats.denivele.push({ modele: o.modele, m: +(haut - bas).toFixed(2) });
      m.traverse((x) => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } });
      cible.add(m); stats.poses++;
    } catch (e) { stats.erreurs++; console.warn(`chalets C5 : ${o.modele} non chargé`, e); }
  }
  if (cibleJardins !== groupe) return;
  try {
    const routes = await (await fetch(new URL('../../../terrain/data/villard-5m.routes.json', import.meta.url))).json();
    if (cibleJardins === groupe) jardins(poses, routes);
  } catch (e) { stats.erreurs++; console.warn('chalets C5 : jardins non posés', e); }
}

export function update() {
  if (!groupe || demande) return;
  const p = game.player?.position;
  if (p && distanceAuSecteur(p.x, p.z) < PORTEE) charger();
}

export function dispose() {
  groupe?.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
  groupe?.removeFromParent(); groupe = null; game = null;
}

export default { init, update, dispose };
