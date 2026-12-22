// Habillage des tours (#338 point 2, part de Walter) : ailerons verticaux, ceintures horizontales, piliers d'angle, corniche de retrait et couronnement.
// Constat de départ (Fidel, #338 ; mesuré ici sur `city.getBuildings()`) : les tours du centre-ville sont des boîtes de 50 à 140 m dont le seul détail est le rez-de-chaussée ;
// le motif de façade (mur-rideau, bandeaux) ne change ni leur silhouette ni leur relief. Cette brique ajoute du RELIEF et de la SILHOUETTE, sans toucher aux `tiers`.
//
// Fonctions pures (`dressTower`, `dressTowers`, aucune dépendance à Three.js) + une fabrique (`createTowerDetails`) : UN `InstancedMesh` statique pour toutes les tours
// (une seule construction, un seul appel de rendu). Aucune dépendance à `src/world/city/` : l'entrée est le format de Fidel (`cx cz y tiers[{w,d,y0,y1}] color seed id rooftop details`),
// dont les emprises rectangulaires viennent aussi de `footprint.js` (le Vercors réel remplacera la ville : voir « Non fait » dans la fiche pour les emprises non rectangulaires).
//
// Alignement : les ailerons tombent sur les limites de colonnes de 4 m des textures de façade (U = monde / 32 + décalage entier de cases, voir near.js), les ceintures sur les limites
// de rangées de 3,5 m au-dessus du sol du bâtiment : ils ne coupent donc pas une fenêtre isolée et prolongent les meneaux des motifs continus.
import * as THREE from "../../render/three.js";
import { mulberry32, hashSeed, pick, range, chance } from "./rng.js";
import { FLOOR_HEIGHT } from "./styles.js";

export const MIN_FLOORS = 8;                 // en dessous (28 m) : pas une tour
export const BASE_FLOORS = 2;                // rien sous 7 m : le rez-de-chaussée est à Fidel (porte, auvents, vitrines, enseignes)
export const TOWER_STYLES = ["fins", "belts", "piers", "grid"];
export const CROWNS = ["cap", "stepped", "cage"];
const CELL = 4;                              // m par colonne de texture
const mix = (c, k) => c.map((v) => v * (1 - k) + k);   // vers le blanc
const shade = (c, k) => c.map((v) => v * k);          // vers le noir
const overlaps = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY && a.minZ < b.maxZ && a.maxZ > b.minZ;
const aabb = (e) => ({ minX: e.cx - e.sx / 2, maxX: e.cx + e.sx / 2, minY: e.cy - e.sy / 2, maxY: e.cy + e.sy / 2, minZ: e.cz - e.sz / 2, maxZ: e.cz + e.sz / 2 });
const box = (cx, cy, cz, sx, sy, sz, color) => ({ cx, cy, cz, sx, sy, sz, color });

/** Hauteur au-dessus du sol du bâtiment (m) et nombre d'étages entiers. */
export function towerHeight(b) {
  if (!b?.tiers?.length) return { height: 0, floors: 0 };
  const ground = b.y ?? b.tiers[0].y0, top = Math.max(...b.tiers.map((t) => t.y1));
  return { height: top - ground, floors: Math.floor((top - ground) / FLOOR_HEIGHT + 1e-6) };
}
export const isTower = (b) => !b?.poi && !b?.plain && towerHeight(b).floors >= MIN_FLOORS && b.tiers.every((t) => t.w >= 8 && t.d >= 8);

/**
 * Boîtes d'une tour. `style` ∈ TOWER_STYLES, `crown` ∈ CROWNS (défauts : tirés de la graine du bâtiment, déterministes).
 * Renvoie { style, crown, fin, belt, pier, ledge, crownBoxes, skipped } ; chaque boîte { cx, cy, cz, sx, sy, sz, color } en coordonnées monde, alignée sur les axes.
 * `skipped` : boîtes de couronnement retirées parce qu'elles touchaient un équipement de toit de Fidel (`rooftop`).
 */
export function dressTower(b, { style, crown } = {}) {
  const out = { style: null, crown: null, fin: [], belt: [], pier: [], ledge: [], crownBoxes: [], skipped: 0 };
  if (!isTower(b)) return out;
  const rng = mulberry32(hashSeed(b.seed ?? b.id ?? 0, "tower"));
  out.style = style ?? pick(rng, TOWER_STYLES); out.crown = crown ?? pick(rng, CROWNS);
  const base = b.color ?? [0.5, 0.5, 0.5];
  const light = mix(base, 0.4), dark = shade(base, 0.62), mid = shade(base, 0.85);
  const ground = b.y ?? b.tiers[0].y0;
  const finStep = pick(rng, [1, 2]) * CELL;                       // un meneau sur 1 ou 2 colonnes
  const finDepth = range(rng, 0.55, 0.95), finWidth = range(rng, 0.45, 0.8);
  const beltEvery = pick(rng, [3, 4, 5, 6]), beltDepth = range(rng, 0.4, 0.7), beltH = range(rng, 0.5, 0.9);
  const withFins = out.style === "fins" || out.style === "grid" && chance(rng, 0.5), withBelts = out.style === "belts" || out.style === "grid", withPiers = out.style === "piers" || out.style === "grid";
  const finColor = chance(rng, 0.5) ? light : mid, beltColor = chance(rng, 0.5) ? light : dark, pierColor = dark;
  const tiers = [...b.tiers].sort((p, q) => p.y0 - q.y0);
  const lowest = tiers[0];
  tiers.forEach((t, ti) => {
    const hx = t.w / 2, hz = t.d / 2, y0 = Math.max(t.y0, ground + BASE_FLOORS * FLOOR_HEIGHT), y1 = t.y1 - 0.3;
    if (y1 - y0 < 2 * FLOOR_HEIGHT) return;
    const hgt = y1 - y0, cy = (y0 + y1) / 2;
    // Piliers d'angle : pleine hauteur, dépassent de 0,25 m sur les deux faces.
    if (withPiers) for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.pier.push(box(b.cx + sx * hx, cy, b.cz + sz * hz, 1.8, hgt, 1.8, pierColor));
    // Ailerons : sur les limites de colonnes de 4 m, hors des 2,2 m d'un angle (les piliers ou l'angle s'en chargent).
    if (withFins) {
      for (let k = Math.ceil((b.cx - hx + 2.2) / finStep); k * finStep <= b.cx + hx - 2.2; k++) for (const s of [-1, 1]) out.fin.push(box(k * finStep, cy, b.cz + s * (hz + finDepth / 2 - 0.05), finWidth, hgt, finDepth, finColor));
      for (let k = Math.ceil((b.cz - hz + 2.2) / finStep); k * finStep <= b.cz + hz - 2.2; k++) for (const s of [-1, 1]) out.fin.push(box(b.cx + s * (hx + finDepth / 2 - 0.05), cy, k * finStep, finDepth, hgt, finWidth, finColor));
    }
    // Ceintures : au niveau d'un plancher (multiples de 3,5 m au-dessus du sol), sur toute la face, en débordant de la profondeur pour fermer les angles.
    if (withBelts) {
      const f0 = Math.ceil((y0 - ground) / FLOOR_HEIGHT - 1e-6) + beltEvery, f1 = Math.floor((y1 - ground) / FLOOR_HEIGHT + 1e-6);
      for (let f = f0; f < f1; f += beltEvery) {
        const y = ground + f * FLOOR_HEIGHT;
        for (const s of [-1, 1]) {
          out.belt.push(box(b.cx, y, b.cz + s * (hz + beltDepth / 2 - 0.05), t.w + 2 * beltDepth - 0.1, beltH, beltDepth, beltColor));
          out.belt.push(box(b.cx + s * (hx + beltDepth / 2 - 0.05), y, b.cz, beltDepth, beltH, t.d - 0.1, beltColor));
        }
      }
    }
    // Retrait : corniche posée sur le toit de ce tier, sous le tier suivant (silhouette lisible de loin).
    if (ti < tiers.length - 1) out.ledge.push(box(b.cx, t.y1 + 0.35, b.cz, t.w + 1.2, 0.7, t.d + 1.2, light));
  });
  // Couronnement du tier le plus haut.
  const top = tiers[tiers.length - 1], ty = top.y1;
  const roofEq = (b.rooftop ?? []).map((r) => ({ minX: r.x - r.w / 2 - 0.3, maxX: r.x + r.w / 2 + 0.3, minY: ty - 0.1, maxY: ty + (r.h ?? 3) + 0.3, minZ: r.z - r.d / 2 - 0.3, maxZ: r.z + r.d / 2 + 0.3 }));
  // Un groupe de boîtes de couronnement est posé au premier décalage où AUCUNE de ses boîtes ne touche un équipement de toit de Fidel ; sinon il est sauté et compté.
  const free = (list) => !list.some((e) => roofEq.some((r) => overlaps(aabb(e), r)));
  const place = (mk, offsets = [[0, 0]]) => {
    for (const [ox, oz] of offsets) { const list = mk(ox * top.w, oz * top.d); if (free(list)) { out.crownBoxes.push(...list); return true; } }
    out.skipped++; return false;
  };
  const SHIFTS = [[0, 0], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2], [0.2, 0.2], [-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2]];
  const capDark = shade(base, 0.7), edge = mix(base, 0.25), hx = top.w / 2, hz = top.d / 2;
  // Corniche : anneau de quatre bords (1 m d'épaisseur, 0,3 m vers l'intérieur, 0,7 m de débord), pas une dalle : le milieu du toit reste libre pour les équipements de Fidel.
  place(() => [
    box(b.cx, ty + 0.45, b.cz + hz + 0.2, top.w + 1.4, 0.9, 1.0, edge), box(b.cx, ty + 0.45, b.cz - hz - 0.2, top.w + 1.4, 0.9, 1.0, edge),
    box(b.cx + hx + 0.2, ty + 0.45, b.cz, 1.0, 0.9, top.d - 0.6, edge), box(b.cx - hx - 0.2, ty + 0.45, b.cz, 1.0, 0.9, top.d - 0.6, edge),
  ]);
  if (out.crown === "cap") place((dx, dz) => [box(b.cx + dx, ty + FLOOR_HEIGHT * 0.75, b.cz + dz, top.w * 0.4, FLOOR_HEIGHT * 1.5, top.d * 0.4, capDark)], SHIFTS);
  if (out.crown === "stepped") place((dx, dz) => [
    box(b.cx + dx, ty + FLOOR_HEIGHT, b.cz + dz, top.w * 0.6, FLOOR_HEIGHT * 2, top.d * 0.6, mid),
    box(b.cx + dx, ty + FLOOR_HEIGHT * 3, b.cz + dz, top.w * 0.34, FLOOR_HEIGHT * 2, top.d * 0.34, capDark),
  ], SHIFTS);
  if (out.crown === "cage") place((dx, dz) => {
    const cw = top.w * 0.55, cd = top.d * 0.55, ch = FLOOR_HEIGHT * 2.2, l = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) l.push(box(b.cx + dx + sx * cw / 2, ty + ch / 2, b.cz + dz + sz * cd / 2, 0.7, ch, 0.7, capDark));
    l.push(box(b.cx + dx, ty + ch + 0.25, b.cz + dz, cw + 0.7, 0.5, cd + 0.7, capDark));
    l.push(box(b.cx + dx, ty + ch + 0.5 + 5, b.cz + dz, 0.45, 10, 0.45, shade(base, 0.45)));    // mât
    return l;
  }, SHIFTS);
  return out;
}
export const towerBoxes = (d) => [...d.fin, ...d.belt, ...d.pier, ...d.ledge, ...d.crownBoxes];

/**
 * Habille toutes les tours d'une liste : même résultat que `dressTower` mais le style est choisi pour DIFFÉRER de celui des tours voisines (rayon `gap` m, 120 par défaut),
 * glouton dans l'ordre des `id` (déterministe). Renvoie Map(id → résultat de dressTower).
 */
export function dressTowers(buildings, { gap = 120 } = {}) {
  const towers = buildings.filter(isTower).sort((p, q) => (p.id ?? 0) - (q.id ?? 0));
  const res = new Map(), chosen = [];
  for (const b of towers) {
    const rng = mulberry32(hashSeed(b.seed ?? b.id ?? 0, "tower-style"));
    const near = chosen.filter((c) => Math.hypot(c.b.cx - b.cx, c.b.cz - b.cz) < gap);
    const usedS = new Set(near.map((c) => c.style)), usedC = new Set(near.map((c) => c.crown));
    const styles = TOWER_STYLES.filter((s) => !usedS.has(s)), crowns = CROWNS.filter((s) => !usedC.has(s));
    const style = pick(rng, styles.length ? styles : TOWER_STYLES), crown = pick(rng, crowns.length ? crowns : CROWNS);
    res.set(b.id, dressTower(b, { style, crown })); chosen.push({ b, style, crown });
  }
  return res;
}

/**
 * Couche Three.js : un `InstancedMesh` statique (toutes les boîtes de toutes les tours, une couleur par instance), sans ombre portée.
 * Renvoie { group, stats(), dispose() }. À ajouter à la scène par le propriétaire de la ville ; rien à appeler à chaque image.
 */
export function createTowerDetails({ buildings, gap = 120 } = {}) {
  const dressed = dressTowers(buildings, { gap });
  const boxes = []; for (const d of dressed.values()) boxes.push(...towerBoxes(d));
  const group = new THREE.Group(); group.name = "tower-details";
  const geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.05 });
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, boxes.length)); mesh.name = "tower-details-boxes"; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true;
  const tmp = new THREE.Object3D(), col = new THREE.Color();
  boxes.forEach((e, i) => { tmp.position.set(e.cx, e.cy, e.cz); tmp.scale.set(e.sx, e.sy, e.sz); tmp.updateMatrix(); mesh.setMatrixAt(i, tmp.matrix); col.setRGB(e.color[0], e.color[1], e.color[2]); mesh.setColorAt(i, col); });
  mesh.count = boxes.length; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; group.add(mesh);
  const styleCount = {}; for (const d of dressed.values()) styleCount[d.style] = (styleCount[d.style] ?? 0) + 1;
  return {
    group, dressed,
    stats: () => ({ towers: dressed.size, boxes: boxes.length, drawCalls: 1, trianglesPerPass: boxes.length * 12, styles: styleCount }),
    dispose() { geo.dispose(); mat.dispose(); mesh.dispose?.(); },
  };
}
