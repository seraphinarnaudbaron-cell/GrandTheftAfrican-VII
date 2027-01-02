// Si : pose la végétation et les rochers du secteur D4d (objets.json) sur ?carte=vercors seulement, avec le chargeur de Derrick (#347).
// Budget rural (budget-secteurs.md) : 1 variante par modèle, cellules de 500 m. Aucun effet sur Baie-Nova.
import * as THREE from '../../../../render/three.js';
import { loadSecteurs, buildSecteurs } from '../loader/secteurs.js';

let groupe = null, maj = null, game = null, acc = 0;
// Panneaux et voiture garée vus sur les photos 151536 et 151547 (textes simples, aucun logo)
let extra = null;
function decor(g) {
  extra = new THREE.Group(); extra.name = 'decor-D4d';
  const mats = new Map(), mat = (c) => mats.get(c) ?? mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 })).get(c);
  const poser = (x, z, cap) => { const o = new THREE.Group(); o.position.set(x, g.terrain.getHeightAt(x, z), z); o.rotation.y = cap; extra.add(o); return o; };
  const boite = (o, w, h, d, x, y, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); o.add(m); };
  const prive = poser(389, 282, Math.atan2(397.1 - 389, 275.9 - 282));
  boite(prive, 0.07, 2.0, 0.07, 0, 1.0, 0, 0x777b80); boite(prive, 0.9, 0.55, 0.04, 0, 2.0, 0.05, 0xf2f0ea);
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 156; const k = c.getContext('2d');
    k.fillStyle = '#f2f0ea'; k.fillRect(0, 0, 256, 156); k.fillStyle = '#b3261e'; k.font = 'bold 38px sans-serif'; k.textAlign = 'center';
    k.fillText('PROPRIÉTÉ', 128, 68); k.fillText('PRIVÉE', 128, 118);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.52), new THREE.MeshBasicMaterial({ map: t })); face.position.set(0, 2.0, 0.075); prive.add(face);
  }
  const bleu = poser(386.6, 261, -0.75);
  boite(bleu, 0.07, 2.2, 0.07, 0, 1.1, 0, 0x777b80); boite(bleu, 0.6, 0.6, 0.05, 0, 2.3, 0, 0x1f4fa3);
  const v = poser(384.6, 258.6, Math.atan2(17.9, 16.8));
  boite(v, 1.8, 0.65, 4.2, 0, 0.7, 0, 0x14161a); boite(v, 1.7, 0.65, 2.2, 0, 1.33, -0.3, 0x14161a); boite(v, 1.72, 0.42, 1.9, 0, 1.38, -0.3, 0x35485a);
  for (const x of [-0.85, 0.85]) for (const z of [-1.35, 1.35]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12), mat(0x0b0b0c)); r.rotation.z = Math.PI / 2; r.position.set(x, 0.34, z); v.add(r); }
  g.render.addToScene(extra, { castShadow: false, receiveShadow: true });
}
export function init(g) {
  game = g; if (!g.terrain?.real || !g.render?.addToScene) return;
  (async () => {
    decor(g);
    const secteurs = await loadSecteurs({ base: new URL('../', import.meta.url).href, ids: ['D4d'] });
    const variantes = Object.fromEntries(['tree_broadleaf', 'tree_conifer', 'bush_green', 'bush_olive', 'rock_granite', 'wall_stone', 'fence_wood'].map((k) => [k, 1]));
    const z = buildSecteurs({ secteurs, terrain: g.terrain, rendu: { cellule_m: 500, variantes } });
    if (game !== g || !z.stats.instances) return;
    z.group.name = 'sector-D4d'; g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; g.secteurD4d = { stats: z.stats };
  })().catch((e) => console.warn('[secteur D4d] aucun objet posé :', e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}
export function dispose() { extra?.parent?.remove(extra); extra = null; groupe?.parent?.remove(groupe); groupe?.traverse((o) => o.geometry?.dispose?.()); groupe = maj = game = null; }
