// Teintes et saleté des véhicules civils (Te, #514 : les photos montrent surtout des voitures blanches et grises).
// Lecture seule sur `game.vehicles.list()` ; agit sur les maillages `vehicle-<id>` de la scène. Une fois par maillage.
import { appliquerSalete } from './salete.js';

const PARC = [0xe9e9e6, 0xe9e9e6, 0xe9e9e6, 0xd9dadb, 0x9a9da0, 0x9a9da0, 0x55585c, 0x17181a, 0x1f3a66, 0x8c1c17];
const SERVICE = /police|ambul|pompier|taxi|armored/i;
let jeu = null, attente = 0;
const faits = new Map();   // id -> { mesh, v }

export const hasard = (id) => Math.imul((id | 0) + 17, 40503) >>> 8;

function traiter(v, mesh) {
  faits.set(v.id, { mesh, v });
  if (SERVICE.test(v.type) || !mesh.userData.paint) return;
  const h = hasard(v.id);
  const ambiant = !v.persistent && !v.driver && !(v.mods && v.mods.paint);
  if (h % 10 < 4) appliquerSalete(mesh, { niveau: 0.45 + (h % 4) * 0.1, graine: h });
  else if (ambiant) {                      // matériau propre avant de repeindre (il peut être partagé)
    const source = mesh.userData.paint, copie = source.clone();
    mesh.traverse((o) => { if (o.isMesh && o.material === source) o.material = copie; });
    mesh.userData.paint = copie;
  }
  if (ambiant) mesh.userData.paint.color.setHex(PARC[(h >>> 4) % PARC.length]);
}

export function init(game) { jeu = game; }

export function update(dt) {
  if (!jeu || !jeu.vehicles || !jeu.render || (attente -= dt) > 0) return;
  attente = 0.5;
  const scene = jeu.render.scene, vus = new Set();
  const maillages = new Map(scene.children.filter((o) => o.name.startsWith('vehicle-')).map((o) => [o.name, o]));
  for (const v of jeu.vehicles.list()) {
    const mesh = maillages.get('vehicle-' + v.id);
    if (!mesh) continue;
    vus.add(v.id);
    const e = faits.get(v.id);
    if (!e || e.mesh !== mesh) traiter(v, mesh);
    else if (mesh.userData.burnt && mesh.userData.paint?.userData.salete) mesh.userData.paint.userData.salete.value = 0;
  }
  for (const id of faits.keys()) if (!vus.has(id)) faits.delete(id);
}

export function dispose() { faits.clear(); jeu = null; }
