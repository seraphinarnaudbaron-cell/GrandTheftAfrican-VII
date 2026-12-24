// Module « vercors-public » (Ma, #442) : enseignes des bâtiments publics du Vercors, posées contre les volumes de `vercors-batiments` (Gaspard),
// sans modifier son code. Ne fait rien hors `?carte=vercors`. 1 appel de dessin et 2 triangles par enseigne.
// « sur: true » : l’emprise est confirmée par la toponymie IGN (voir batiments.json).
import * as THREE from "../../../render/three.js";
import { placerEnseigne } from "./geometrie.js";

let game = null, groupe = null, stats = { poses: 0, erreurs: 0, lieux: [] };

function texture(nom) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 96;
  const g = c.getContext("2d");
  g.fillStyle = "#1c2f5c"; g.fillRect(0, 0, 512, 96);
  g.fillStyle = "#ffffff"; g.font = "bold 58px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(nom, 256, 50, 490);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function init(g) {
  game = g; stats = { poses: 0, erreurs: 0, lieux: [] };
  const t = g.terrain;
  if (!t?.real?.batiments?.length) return;
  const cible = new THREE.Group(); cible.name = "vercors-public"; groupe = cible;
  g.render?.addToScene?.(cible, { castShadow: false, receiveShadow: false });
  g.vercorsPublic = { getStats: () => stats, getGroup: () => cible };
  let lieux = [];
  try { lieux = await (await fetch(new URL("./batiments.json", import.meta.url))).json(); }
  catch (e) { stats.erreurs++; console.warn("vercors-public : batiments.json illisible", e); return; }
  if (cible !== groupe) return;
  for (const l of lieux) {
    const b = t.real.batiments[l.emprise];
    const p = b && placerEnseigne(b.pts, t.real.routes);
    if (!p) { stats.erreurs++; console.warn(`vercors-public : emprise ${l.emprise} inutilisable`); continue; }
    const sols = b.pts.map(([x, z]) => t.getHeightAt(x, z));
    const y = Math.min(Math.max(...sols) + 2.8, Math.min(...sols) + b.h - 0.6);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.largeur, p.largeur * 96 / 512), new THREE.MeshStandardMaterial({ map: texture(l.nom), roughness: 0.8 }));
    m.position.set(p.x, y, p.z); m.rotation.y = p.rot; m.name = `enseigne-${l.nom}`;
    cible.add(m); stats.poses++;
    stats.lieux.push({ nom: l.nom, x: +p.x.toFixed(1), y: +y.toFixed(1), z: +p.z.toFixed(1), nx: p.nx, nz: p.nz });
  }
}

/** #348 (proposition de Boris) : détail coupé au-delà de 400 m du joueur. */
export const PORTEE = 400;
export function update() {
  const j = game?.player?.position;
  if (!groupe || !j) return;
  for (const m of groupe.children) m.visible = Math.hypot(m.position.x - j.x, m.position.z - j.z) < PORTEE;
}

export function dispose() {
  if (groupe) game?.render?.removeFromScene?.(groupe);
  groupe?.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); });
  if (game?.vercorsPublic) delete game.vercorsPublic;
  groupe = null; game = null;
}

export const getStats = () => stats;
export default { init, update, dispose, getStats };
