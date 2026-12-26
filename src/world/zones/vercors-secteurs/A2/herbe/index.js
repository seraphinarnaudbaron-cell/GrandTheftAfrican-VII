// Nu : touffes d'herbe autour de la caméra dans les prés du secteur A2 (Vercors). Un seul InstancedMesh (un appel de dessin), aucune texture ni asset :
// géométrie calculée, teinte prise sur la couleur du sol (`terrain.groundColorAt`). Tirage déterministe par case : la même touffe reste à la même place.
// Rien sur les routes, bâtiments, eau (`terrain.checkPlacement`), ni en forêt ou sur les pentes raides. `?herbe=0` désactive. Aucun effet sur Baie-Nova.
import * as THREE from '../../../../../render/three.js';

export const ZONE = { x0: -1200, x1: -800, z0: -800, z1: -400 };
export const PAS = 0.8, RAYON = 28, FONDU = 20, MAX = 4000, SEUIL = 3, BUDGET = 600;   // m ; SEUIL : déplacement de la caméra avant de recomposer ; BUDGET : cases neuves calculées par image au plus

const hasard = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Une touffe : 4 brins (un triangle chacun, doublé pour être vu des deux côtés), 8 triangles, hauteur 1 ; normales vers le haut (même éclairage que le sol). */
export function touffe() {
  const pos = [], col = [];
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2 + 0.5, c = Math.cos(a), s = Math.sin(a), h = b % 2 ? 0.75 : 1;
    const g = [c * 0.09 - s * 0.06, 0, s * 0.09 + c * 0.06], d = [c * 0.09 + s * 0.06, 0, s * 0.09 - c * 0.06], p = [c * 0.24, h, s * 0.24];
    for (const [v, k] of [[g, 0.8], [d, 0.8], [p, 1.3], [d, 0.8], [g, 0.8], [p, 1.3]]) { pos.push(...v); col.push(k, k, k); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

/** La touffe de la case (i, j), ou null si le terrain n'en veut pas. */
export function semer(t, i, j) {
  const x = (i + hasard(i, j, 1)) * PAS, z = (j + hasard(i, j, 2)) * PAS;
  if (x < ZONE.x0 || x >= ZONE.x1 || z < ZONE.z0 || z >= ZONE.z1) return null;
  const o = t.real.occupation(x, z); if (o && (o.forest > 0.2 || o.water > 0.05)) return null;
  const sol = t.bare ?? t, n = sol.getNormalAt(x, z); if (1 - n.y > 0.2) return null;
  if (t.checkPlacement?.(x, z, 0.4)) return null;
  const y = sol.getHeightAt(x, z), teinte = new THREE.Color(0x5a7a35);
  t.groundColorAt?.(x, z, y, n, teinte);
  teinte.multiplyScalar(0.9 + 0.3 * hasard(i, j, 3));
  return { x, y, z, rot: hasard(i, j, 4) * Math.PI * 2, h: 0.24 + 0.26 * hasard(i, j, 5), teinte };
}

let game = null, herbe = null, cases = new Map(), dernier = null, incomplet = false;
const temps = { value: 0 };
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), haut = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), e = new THREE.Vector3();

/** Vent : le haut des brins oscille dans une même direction du monde, avec une phase qui court sur le pré (calculé par la carte graphique). */
export function vent(shader) {
  shader.uniforms.uTemps = temps;
  shader.vertexShader = 'uniform float uTemps;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vec3 sensVent = normalize(transpose(mat3(instanceMatrix)) * vec3(0.8, 0.0, 0.6));
  float phase = uTemps * 1.8 + instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.27;
  transformed.xz += sensVent.xz * position.y * position.y * (0.12 * sin(phase) + 0.05 * sin(phase * 2.7));`);
}

/** Recompose les instances autour de `c` (position de la caméra). */
export function composer(c) {
  let n = 0, neuves = 0;
  incomplet = false;
  const i0 = Math.floor((c.x - RAYON) / PAS), i1 = Math.floor((c.x + RAYON) / PAS), j0 = Math.floor((c.z - RAYON) / PAS), j1 = Math.floor((c.z + RAYON) / PAS);
  const loin = c.x + RAYON < ZONE.x0 || c.x - RAYON > ZONE.x1 || c.z + RAYON < ZONE.z0 || c.z - RAYON > ZONE.z1;
  if (!loin) for (let i = i0; i <= i1 && n < MAX; i++) for (let j = j0; j <= j1 && n < MAX; j++) {
    const d = Math.hypot((i + 0.5) * PAS - c.x, (j + 0.5) * PAS - c.z); if (d > RAYON) continue;
    const k = `${i},${j}`; let s = cases.get(k);
    if (s === undefined) { if (neuves >= BUDGET) { incomplet = true; continue; } neuves++; cases.set(k, (s = semer(game.terrain, i, j))); }
    if (!s) continue;
    const taille = s.h * Math.min(1, (RAYON - d) / (RAYON - FONDU)); if (taille < 0.02) continue;   // les touffes du bord rapetissent : pas d'apparition brusque
    herbe.setMatrixAt(n, m4.compose(p.set(s.x, s.y, s.z), q.setFromAxisAngle(haut, s.rot), e.set(taille * 1.4, taille, taille * 1.4)));
    herbe.setColorAt(n, s.teinte); n++;
  }
  if (cases.size > 20000) cases.clear();
  herbe.count = n; herbe.visible = n > 0; herbe.instanceMatrix.needsUpdate = true; if (herbe.instanceColor) herbe.instanceColor.needsUpdate = true;
  return n;
}

export function init(g) {
  game = null; dernier = null; cases = new Map();
  const recherche = typeof location !== 'undefined' ? location.search : '';
  if (!g.terrain?.real || !g.render?.addToScene || new URLSearchParams(recherche).get('herbe') === '0') return;
  game = g;
  const matiere = new THREE.MeshLambertMaterial({ vertexColors: true });
  matiere.onBeforeCompile = vent; matiere.customProgramCacheKey = () => 'herbe-nu-v1';
  herbe = new THREE.InstancedMesh(touffe(), matiere, MAX);
  herbe.name = 'herbe-A2'; herbe.frustumCulled = false; herbe.count = 0; herbe.visible = false;   // les instances suivent la caméra : pas de sphère englobante fixe
  g.render.addToScene(herbe, { castShadow: false, receiveShadow: true });
  g.herbeA2 = { getStats: () => ({ touffes: herbe?.count ?? 0, incomplet }) };
}
export function update(dt = 0) {
  const c = game?.render?.camera?.position; if (!c) return;
  temps.value = (temps.value + dt) % 3600;
  if (!incomplet && dernier && Math.hypot(c.x - dernier.x, c.z - dernier.z) < SEUIL) return;
  dernier = { x: c.x, z: c.z }; composer(c);
}
export function dispose() {
  if (herbe) { herbe.parent?.remove(herbe); herbe.geometry.dispose(); herbe.material.dispose(); herbe.dispose(); }
  if (game?.herbeA2) delete game.herbeA2;
  herbe = game = dernier = null; incomplet = false; cases = new Map();
}
