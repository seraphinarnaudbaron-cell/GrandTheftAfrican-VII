// Deux-roues lisses de D5 : `street_bike` et `bicycle`. Même contrat que les voitures (`claude/boris.md`) avec des roues
// `wheel-f` / `wheel-r` (axe local X, `rotation.order = 'YXZ'`, `userData.radius`), `userData.lamps = {head, tail, rev: []}` et
// `userData.paint`. Deux matériaux de carrosserie : la peinture (réservoir, coque, cadre) et les pièces neutres (fourche, moteur,
// échappement, selle, guidon). Fonctions pures, déterministes par graine.
import * as THREE from '../../render/three.js';
import { loft, colored, mergeGeometries, countTriangles } from './geom.js';
import { mulberry32, hashSeed, hashString } from './rng.js';
import { pickPaint, RIMS, TIRE, DIRT, LAMP_OFF } from './palette.js';
import { makeWheel } from './car.js';

const WHITE = 0xffffff;   // « blanc » par sommet = la couleur de peinture inchangée

/** Tube entre deux points [x, y, z] (cylindre à 5 pans, bouts fermés), couleur par sommet. */
function tube(a, b, rad, hex, seg = 5) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  const geo = new THREE.CylinderGeometry(rad, rad, len, seg, 1, false);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  geo.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return colored(geo, hex);
}

/** Pièce en ellipsoïde : centre, demi-axes. */
function blob(cx, cy, cz, rx, ry, rz, hex, wseg = 6, hseg = 4) {
  return colored(new THREE.SphereGeometry(1, wseg, hseg).scale(rx, ry, rz).translate(cx, cy, cz), hex);
}

/** Section de loft symétrique : bas, haut, demi-largeur constante. */
const sect = (yb, yt, hw) => () => ({ yb, yt, hwb: hw, hwt: hw * 0.9 });
const darkTint = () => [0.04, 0.04, 0.045];

function common(shape, { type, size, color, seed, wear, wheelbase }) {
  const { w, h, l } = size;
  const rng = mulberry32(hashSeed(seed, hashString(type)));
  const rPaint = rng(), rWear = rng(), rRim = rng(), rSpokes = rng(), rPhase = rng();
  const wearV = wear ?? rWear * 0.8;
  const paintHex = color ?? pickPaint(rPaint);
  const rim = RIMS[Math.min(RIMS.length - 1, Math.floor(rRim * RIMS.length))];
  const wb = wheelbase ?? shape.wheelbase * l;
  const r = Math.min(shape.wheelR * h, l / 2 - wb / 2 - 0.005);   // la roue ne dépasse jamais la boîte de Dante
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';
  const paint = new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.38 + 0.3 * wearV, metalness: 0.08 - 0.05 * wearV, vertexColors: true });
  const parts = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.55 });
  const dirt = (y01) => { const f = wearV * (1 - y01) * (1 - y01), k = 1 - 0.25 * f; return [k * (1 + (DIRT[0] - 1) * 0.6 * f), k * (1 + (DIRT[1] - 1) * 0.6 * f), k * (1 + (DIRT[2] - 1) * 0.6 * f)]; };
  return { w, h, l, rng, rPhase, rSpokes, wearV, paintHex, rim, wb, r, g, paint, parts, dirt };
}

function finish(c, { type, seed, paintParts, otherParts, lampHead, lampTail, lampSpec }) {
  const { g, paint, parts } = c;
  g.add(new THREE.Mesh(mergeGeometries(paintParts), paint));
  g.add(new THREE.Mesh(mergeGeometries(otherParts), parts));
  const mk = (geo, key) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: LAMP_OFF[key] }));
  const head = mk(lampHead, 'head'), tail = mk(lampTail, 'tail');
  g.add(head, tail);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  for (const m of [head, tail]) { m.castShadow = false; m.receiveShadow = false; }   // lampes : pas d'ombre (voir car.js)
  g.userData.lamps = { head: [head], tail: [tail], rev: [] };   // pas de feu de recul
  g.userData.paint = paint;
  g.userData.art = { type, seed, wear: c.wearV, paint: c.paintHex, accent: null, brand: null, rim: c.rim.name, spokes: c.spokes, roofDark: false };
  return g;
}

/** Moto routière : réservoir, coque, nez et phare peints ; moteur, selle, fourche, guidon, échappement neutres. */
export function buildMoto(shape, spec) {
  const c = common(shape, spec), { w, h, l, g, r, wb } = c;
  c.spokes = 5 + Math.floor(c.rSpokes * 3);
  const ww = shape.wheelW * w, zf = wb / 2, zr = -wb / 2, zh = zf - 0.09 * l;    // zh : tête de fourche
  const paintParts = [
    loft({ z0: -0.21 * l, z1: 0.14 * l, steps: 8, ring: 10, taper: 0.3, tint: (y) => c.dirt(y), section: sect(0.52 * h, 0.74 * h, 0.2 * w) }),   // réservoir
    loft({ z0: -0.46 * l, z1: -0.22 * l, steps: 6, ring: 10, taper: 0.4, tint: (y) => c.dirt(y), section: sect(0.55 * h, 0.72 * h, 0.15 * w) }),  // coque arrière
    loft({ z0: 0.2 * l, z1: 0.35 * l, steps: 6, ring: 10, taper: 0.4, tint: (y) => c.dirt(y), section: sect(0.66 * h, 0.84 * h, 0.13 * w) }),     // nez
  ];
  const side = [-1, 1], metal = 0x8a8f96, dark = 0x2b2e33;
  const other = [
    colored(new THREE.BoxGeometry(0.3 * w, 0.26 * h, 0.24 * l).translate(0, 0.38 * h, -0.02 * l), dark),                                          // moteur (touche le réservoir)
    loft({ z0: zf - 0.1 * l, z1: zf + 0.1 * l, steps: 6, ring: 8, taper: 0.3, tint: darkTint, section: sect(2 * r + 0.01, 2 * r + 0.05, 0.085 * w) }),   // garde-boue avant
    tube([0, 0.8 * h, zh], [0, 0.86 * h, zh], 0.02 * h, dark),                                                                                    // potence
    tube([0, 0.78 * h, zh], [0, 0.56 * h, 0.08 * l], 0.022 * h, dark),                                                                           // cadre : tête de fourche vers réservoir
    loft({ z0: -0.36 * l, z1: -0.1 * l, steps: 6, ring: 10, taper: 0.3, tint: darkTint, section: sect(0.55 * h, 0.65 * h, 0.16 * w) }),          // selle
    tube([-0.45 * w, 0.86 * h, zh], [0.45 * w, 0.86 * h, zh], 0.014 * h, dark),                                                                    // guidon
    tube([0.15 * w, 0.28 * h, 0.05 * l], [0.15 * w, 0.33 * h, -0.46 * l], 0.03 * h, metal, 6),                                                     // échappement
    ...side.flatMap((sx) => [
      tube([sx * 0.07 * w, r, zf], [sx * 0.07 * w, 0.8 * h, zh], 0.022 * h, metal),                                                               // fourche
      tube([sx * 0.07 * w, 0.48 * h, -0.12 * l], [sx * 0.07 * w, 0.58 * h, -0.34 * l], 0.018 * h, dark),                                        // sous-châssis vers la selle
      tube([sx * 0.09 * w, 0.3 * h, -0.12 * l], [sx * 0.09 * w, r, zr], 0.016 * h, dark),                                                         // bras oscillant
      blob(sx * 0.44 * w, 0.93 * h, zh + 0.02 * l, 0.03 * w, 0.03 * h, 0.025 * l, dark),                                                          // rétroviseur
    ]),
  ];
  const lampHead = blob(0, 0.75 * h, Math.min(0.385 * l, l / 2 - 0.03 * l), 0.09 * w, 0.05 * h, 0.03 * l, WHITE, 8, 6);
  const lampTail = blob(0, 0.63 * h, -Math.min(0.47 * l, l / 2 - 0.02 * l), 0.07 * w, 0.03 * h, 0.02 * l, WHITE, 6, 4);
  const wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 });
  g.add(makeWheel('wheel-f', 0, r, zf, r, ww, c.rim, c.spokes, c.rPhase * Math.PI, wheelMat), makeWheel('wheel-r', 0, r, zr, r, ww, c.rim, c.spokes, c.rPhase * Math.PI, wheelMat));
  return finish(c, { type: spec.type, seed: spec.seed, paintParts, otherParts: other, lampHead, lampTail });
}

/** Roue de vélo : pneu fin et rayons plats des deux côtés (pas de disque plein). Axe local X. */
function bikeWheel(name, z, r, ww, rim, n, phase) {
  const g = new THREE.Group();
  g.name = name; g.position.set(0, r, z); g.rotation.order = 'YXZ'; g.userData.radius = r;
  const prof = [[0.9, -0.5], [0.97, -0.5], [1, -0.2], [1, 0.2], [0.97, 0.5], [0.9, 0.5]].map(([k, q]) => new THREE.Vector2(k * r, q * ww));
  const parts = [colored(new THREE.LatheGeometry(prof, 14).rotateZ(Math.PI / 2), TIRE.color)];
  for (const sx of [-1, 1]) for (let i = 0; i < n; i++) {
    const a = phase + (i * 2 * Math.PI) / n;
    parts.push(colored(new THREE.PlaneGeometry(r * 0.04, r * 0.84).rotateY(sx * Math.PI / 2).translate(sx * ww * 0.02, r * 0.47, 0).rotateX(a), rim.color));
  }
  g.add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 })));
  return g;
}

/** Vélo : cadre peint en tubes, selle, guidon, pédalier, fourche en pièces neutres. */
export function buildBicycle(shape, spec) {
  const c = common(shape, spec), { w, h, l, g, r, wb } = c;
  c.spokes = 12 + Math.floor(c.rSpokes * 5) * 2;   // 12, 14, 16, 18 ou 20 rayons par côté
  const ww = shape.wheelW * w, zf = wb / 2, zr = -wb / 2;
  const bb = [0, 0.28 * h, -0.1 * wb], seat = [0, 0.88 * h, -0.27 * wb], seatTop = [0, 0.84 * h, -0.25 * wb];
  const headTop = [0, 0.86 * h, zf - 0.08 * wb], headBot = [0, 0.62 * h, zf - 0.03 * wb];
  const tr = 0.014 * h * 1.6, metal = 0x8a8f96, dark = 0x2b2e33;
  const paintParts = [
    tube(bb, seatTop, tr, WHITE), tube(bb, headBot, tr * 1.2, WHITE),            // tube de selle, tube diagonal
    tube(seatTop, [0, 0.76 * h, headBot[2]], tr, WHITE),                          // tube horizontal
    tube(seatTop, [0, r, zr], tr * 0.7, WHITE), tube(bb, [0, r, zr], tr * 0.7, WHITE),   // haubans et bases arrière
  ];
  const other = [
    tube(headBot, [0, r, zf], tr * 0.7, metal),                                   // fourche
    tube(headBot, headTop, tr * 0.9, dark),                                       // potence
    tube([-0.46 * w, 0.92 * h, headTop[2]], [0.46 * w, 0.92 * h, headTop[2]], tr * 0.6, dark),   // guidon
    tube(headTop, [0, 0.92 * h, headTop[2]], tr * 0.6, dark),
    colored(new THREE.BoxGeometry(0.1 * w, 0.03 * h, 0.2 * wb).translate(0, 0.9 * h, seat[2] - 0.02 * wb), dark),   // selle
    tube(seatTop, [0, 0.9 * h, seat[2]], tr * 0.7, dark),
    tube([-0.12 * w, bb[1] - 0.03 * h, bb[2] + 0.03], [0.12 * w, bb[1] + 0.03 * h, bb[2] - 0.03], tr * 0.6, metal),   // manivelles
    ...[-1, 1].map((sx) => colored(new THREE.BoxGeometry(0.1 * w, 0.015 * h, 0.07 * wb).translate(sx * 0.16 * w, bb[1] - 0.03 * h * sx, bb[2] + 0.03 * sx), dark)),   // pédales
  ];
  const lampHead = blob(0, 0.86 * h, Math.min(headTop[2] + 0.06 * wb, l / 2 - 0.02 * l), 0.04 * w, 0.03 * h, 0.02 * l, WHITE, 6, 4);
  const lampTail = blob(0, 0.6 * h, -Math.min(0.5 * wb + 0.02, l / 2 - 0.015 * l), 0.03 * w, 0.025 * h, 0.012 * l, WHITE, 6, 4);
  // pattes de fixation des deux lampes : sans elles, le feu arrière flottait au-dessus de la roue (vu en jeu le 2026-12-21)
  other.push(tube(seatTop, [0, 0.6 * h, -Math.min(0.5 * wb + 0.02, l / 2 - 0.015 * l)], tr * 0.4, dark),
    tube(headTop, [0, 0.86 * h, Math.min(headTop[2] + 0.06 * wb, l / 2 - 0.02 * l)], tr * 0.4, dark));
  // transmission (côté +x) : plateau au pédalier, pignon à l'axe arrière, deux brins de chaîne tangents aux deux disques
  const cx = 0.07 * w, R1 = 0.085 * h, R2 = 0.035 * h;
  const disc = (rad, y, z, seg) => colored(new THREE.CylinderGeometry(rad, rad, 0.008, seg).rotateZ(Math.PI / 2).translate(cx, y, z), metal);
  other.push(disc(R1, bb[1], bb[2], 14), disc(R2, r, zr, 8),
    tube([cx, bb[1] + R1, bb[2]], [cx, r + R2, zr], 0.006, dark, 3), tube([cx, bb[1] - R1, bb[2]], [cx, r - R2, zr], 0.006, dark, 3));
  g.add(bikeWheel('wheel-f', zf, r, ww, c.rim, c.spokes, c.rPhase * Math.PI), bikeWheel('wheel-r', zr, r, ww, c.rim, c.spokes, c.rPhase * Math.PI));
  return finish(c, { type: spec.type, seed: spec.seed, paintParts, otherParts: other, lampHead, lampTail });
}
