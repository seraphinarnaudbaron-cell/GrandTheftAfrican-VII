// Détail rapproché des véhicules lisses de D5 (Nino, mission « Véhicules : détail et intérieurs », complète Xavier V1).
// Fonction pure sur un Group déjà construit par `buildVehicle` (../index.js) : ne touche à aucun fichier de Xavier, et tout est réversible.
// Ajoute : jantes détaillées (remplacent la géométrie des roues : 0 maillage de plus), rétroviseurs (pied + miroir), plaques fictives,
// cockpit visible à travers un vitrage rendu translucide, et boue / poussière selon `userData.art.wear`.
// Coût (choix de Nino, vérifié par test) : au plus MAX_EXTRA_TRIS triangles et 2 maillages de plus par véhicule détaillé.
import * as THREE from '../../../render/three.js';
import { colored, mergeGeometries, countTriangles } from '../geom.js';
import { SHAPES } from '../index.js';
import { RIMS, TIRE, DIRT } from '../palette.js';
import { mulberry32, hashSeed, hashString } from '../rng.js';

export const MAX_EXTRA_TRIS = 2500;
export const GLASS_OPACITY = 0.62;
/** Modèles importés qui ont déjà leur plaque sans pièce nommée (vu en capture) : on n'en ajoute pas une deuxième. */
export const DEJA_PLAQUE = new Set(['policesedan']);
const NOM_PLAQUE = /plate|plaque|licen[cs]e|immat/i;
export function aDejaUnePlaque(group) {
  if (DEJA_PLAQUE.has(group.userData.modelId)) return true;
  let oui = false;
  group.traverse((o) => { if (!/nino/.test(o.name) && (NOM_PLAQUE.test(o.name) || [].concat(o.material || []).some((m) => NOM_PLAQUE.test(m.name)))) oui = true; });
  return oui;
}
export const DETAIL_TYPES = ['city_hatch', 'sport_coupe', 'suv', 'taxi', 'police_cruiser', 'van'];

/** Immatriculation FICTIVE (deux lettres, quatre chiffres : ce n'est pas le format d'un pays réel), déterministe par graine. */
export function plateText(seed) {
  const r = mulberry32(hashSeed(seed, hashString('plaque'))), A = 'ABCDEFGHJKLMNPRSTVWXZ';
  return `${A[Math.floor(r() * A.length)]}${A[Math.floor(r() * A.length)]} ${String(Math.floor(r() * 10000)).padStart(4, '0')}`;
}

/** Roue détaillée (axe X) ; `side` = signe de x de la roue : le détail n'est posé que sur la face extérieure. */
export function wheelGeometry({ r, ww, side, rim, spokes, phase, dust }) {
  const tire = new THREE.Color(TIRE.color).lerp(new THREE.Color(DIRT[0], DIRT[1], DIRT[2]), 0.35 * dust).getHex();
  const prof = [[0.64, -0.5], [0.88, -0.5], [0.97, -0.4], [1, -0.22], [0.975, -0.12], [1, -0.03], [1, 0.03], [0.975, 0.12], [1, 0.22], [0.97, 0.4], [0.88, 0.5], [0.64, 0.5]].map(([k, q]) => new THREE.Vector2(k * r, q * ww));
  const face = side * ww * 0.5, parts = [colored(new THREE.LatheGeometry(prof, 14).rotateZ(Math.PI / 2), tire)];
  const disc = (radius, x, hex, dir = side, seg = 14) => parts.push(colored(new THREE.CircleGeometry(radius, seg).rotateY(dir * Math.PI / 2).translate(x, 0, 0), hex));
  disc(r * 0.66, -face * 0.9, 0x141518, -side, 10);                       // face intérieure : disque sombre simple
  disc(r * 0.64, side * ww * 0.3, 0x141518);                             // fond de jante
  disc(r * 0.45, side * ww * 0.33, 0x6b6e73);                             // disque de frein
  parts.push(colored(new THREE.BoxGeometry(ww * 0.12, r * 0.2, r * 0.3).translate(side * ww * 0.36, r * 0.1, -r * 0.36), 0x9a2a22));   // étrier
  parts.push(colored(new THREE.RingGeometry(r * 0.56, r * 0.67, 18).rotateY(side * Math.PI / 2).translate(face * 1.02, 0, 0), rim.color));   // lèvre de jante
  for (let i = 0; i < spokes; i++) {
    const a = phase + (i * 2 * Math.PI) / spokes;
    parts.push(colored(new THREE.BoxGeometry(ww * 0.09, r * 0.46, r * 0.11).translate(face * 0.92, r * 0.36, 0).rotateX(a), rim.color));
    parts.push(colored(new THREE.CircleGeometry(r * 0.025, 5).rotateY(side * Math.PI / 2).translate(face * 1.13, r * 0.19, 0).rotateX(a + Math.PI / spokes), 0x2a2c30));   // écrous
  }
  parts.push(colored(new THREE.CylinderGeometry(r * 0.13, r * 0.15, ww * 0.16, 10).rotateZ(-side * Math.PI / 2).translate(face * 0.98, 0, 0), rim.color));   // moyeu
  return mergeGeometries(parts);
}

const box = (w, h, d, x, y, z, hex, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); return colored(g.translate(x, y, z), hex); };

/** Tableau de bord, volant (à gauche : +X quand l'avant est +Z), sièges, appuie-tête, banquette, rétroviseur intérieur. */
function cockpit(C, w, H, l) {
  const z0 = (C.t0 - 0.5) * l, z1 = (C.t1 - 0.5) * l, len = z1 - z0, hw = C.hwTop * w, parts = [];
  const floor = 0.6 * H, seatX = hw * 0.48, frontZ = z0 + len * 0.55, seat = 0x8a6647, dark = 0x1d1f23;
  parts.push(box(hw * 1.7, 0.06 * H, len * 0.11, 0, floor + 0.03 * H, z1 - len * 0.3, dark));
  parts.push(box(hw * 0.5, 0.05 * H, len * 0.02, hw * 0.45, floor + 0.085 * H, z1 - len * 0.31, 0x3d6f8f));   // écran du combiné
  const sw = Math.min(0.19, hw * 0.34);
  parts.push(colored(new THREE.TorusGeometry(sw, sw * 0.14, 4, 14).rotateX(-0.45).translate(seatX, floor + 0.09 * H, z1 - len * 0.37), 0x101114));
  parts.push(box(sw * 1.7, sw * 0.2, sw * 0.2, seatX, floor + 0.09 * H, z1 - len * 0.37, 0x101114, -0.45));
  for (const x of [-seatX, seatX]) {
    parts.push(box(hw * 0.6, 0.19 * H, 0.11, x, floor + 0.07 * H, frontZ - len * 0.08, seat, -0.14));
    parts.push(box(hw * 0.3, 0.065 * H, 0.09, x, floor + 0.215 * H, frontZ - len * 0.1, seat));
  }
  if (len > 0.3 * l) parts.push(box(hw * 1.7, 0.14 * H, 0.12, 0, floor + 0.05 * H, z0 + len * 0.17, seat, -0.1));
  parts.push(box(0.2, 0.05, 0.03, 0, floor + 0.25 * H, z1 - len * 0.34, dark));
  return parts;
}

/** Rétroviseurs : pied qui relie la coque (posée par Xavier) à la caisse, miroir clair sur la face arrière, et clignotant de répétition. */
function mirrors(M, C, w, H, l) {
  const z = (C.t0 + 0.9 * (C.t1 - C.t0) - 0.5) * l, parts = [];
  for (const sx of [-1, 1]) {
    const x = sx * M.x * w, y = M.y * H;
    parts.push(box(M.rx * w * 1.4, 0.018, 0.035, x - sx * M.rx * w * 1.1, y - M.ry * H * 0.7, z, 0x17181b));
    parts.push(colored(new THREE.CircleGeometry(1, 8).rotateY(Math.PI).scale(M.rx * w * 0.82, M.ry * H * 0.82, 1).translate(x, y, z - M.rz * l * 1.02), 0xb8c6d4));
    parts.push(box(M.rx * w * 0.9, 0.014, 0.012, x, y, z + M.rz * l * 0.98, 0xe8a23a));
  }
  return parts;
}

/** Éclaboussures de boue posées sur les flancs bas (rayon sur la caisse) ; leur nombre suit l'usure. */
function mud(body, wear, seed, H, l) {
  const rng = mulberry32(hashSeed(seed, hashString('boue'))), ray = new THREE.Raycaster(), parts = [];
  const probe = new THREE.Mesh(body.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const n = Math.round(36 * Math.max(0, wear - 0.1));
  const tone = new THREE.Color(DIRT[0], DIRT[1], DIRT[2]).multiplyScalar(0.55);
  for (let i = 0; i < n; i++) {
    const sx = i % 2 ? 1 : -1, y = H * (0.2 + 0.2 * rng() * rng()), z = (rng() - 0.5) * l * 0.82, s = 0.025 + 0.06 * rng() * wear;
    ray.set(new THREE.Vector3(sx * 5, y, z), new THREE.Vector3(-sx, 0, 0));
    const hit = ray.intersectObject(probe, false)[0];
    if (hit) parts.push(colored(new THREE.CircleGeometry(s, 5).scale(1.5, 0.8, 1).rotateY(sx * Math.PI / 2).translate(hit.point.x + sx * 0.006, y, z), tone.getHex()));
  }
  probe.material.dispose();
  return parts;
}

function plateTexture(text, doc) {
  if (!doc) return null;   // sous Node : plaque blanche sans texte
  const c = doc.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#1a1a1a'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 58);
  g.fillStyle = '#17181c'; g.font = 'bold 42px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 35);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Les deux plaques en un seul maillage ; `front` / `rear` = centres [x, y, z] dans le repère du véhicule. */
function plateMesh(doc, seed, w, front, rear) {
  const pw = Math.min(0.52, w * 0.3), ph = pw / 4, tex = plateTexture(plateText(seed), doc);
  const faces = [new THREE.PlaneGeometry(pw, ph).translate(...front), new THREE.PlaneGeometry(pw, ph).rotateY(Math.PI).translate(...rear)];
  const pos = [], uv = [], nor = [], idx = [];
  for (const g of faces) {
    const base = pos.length / 3; pos.push(...g.attributes.position.array); uv.push(...g.attributes.uv.array); nor.push(...g.attributes.normal.array);
    idx.push(...[...g.index.array].map((i) => i + base)); g.dispose();
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); pg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); pg.setIndex(idx);
  const plates = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.5, metalness: 0 }));
  plates.name = 'plaques-nino';
  return { plates, tex };
}

/**
 * Modèles IMPORTÉS (ceux que le joueur voit de près) : ils ont déjà leurs roues et leur habitacle, on n'ajoute que les plaques et la boue,
 * posées par lancer de rayon sur leur carrosserie (roues et feux exclus). `wear` de 0 à 1. 2 maillages de plus au maximum.
 */
export function detailImported(group, size, { seed = 0, wear = 0.5, doc = typeof document !== 'undefined' ? document : null } = {}) {
  if (!group || !group.userData || !group.userData.external || !size) return null;
  const { w, h, l } = size, wheels = new Set((group.userData.wheels || []).filter((o) => o && o.isObject3D));
  const targets = [];
  const walk = (o) => {
    if (wheels.has(o) || /wheel|lamp|siren|nino/i.test(o.name)) return;
    if (o.isMesh && o.visible && !o.isSkinnedMesh) targets.push(o);
    for (const c of o.children) walk(c);
  };
  for (const c of group.children) walk(c);
  if (!targets.length) return null;
  // Rayons lancés dans le repère du véhicule : on met le groupe à l'origine le temps des mesures.
  const p = group.position.clone(), q = group.quaternion.clone();
  group.position.set(0, 0, 0); group.quaternion.identity(); group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), hitAt = (from, dir) => { ray.set(from, dir); return ray.intersectObjects(targets, false)[0] || null; };
  const plateAt = (sign) => {
    for (const k of [0.34, 0.42, 0.28, 0.5]) {
      const hit = hitAt(new THREE.Vector3(0, h * k, sign * (l + 3)), new THREE.Vector3(0, 0, -sign));
      if (hit && Math.abs(hit.point.z) > l * 0.38) return [0, h * k, hit.point.z + sign * 0.015];
    }
    return [0, h * 0.36, sign * (l / 2 + 0.015)];
  };
  const front = plateAt(1), rear = plateAt(-1);
  const rng = mulberry32(hashSeed(seed, hashString('boue'))), tone = new THREE.Color(DIRT[0], DIRT[1], DIRT[2]).multiplyScalar(0.55).getHex(), parts = [];
  for (let i = 0, n = Math.round(60 * Math.max(0, wear - 0.1)); i < n; i++) {
    const sx = i % 2 ? 1 : -1, y = h * (0.18 + 0.18 * rng() * rng()), z = (rng() - 0.5) * l * 0.82, s = 0.03 + 0.065 * rng() * wear;
    const hit = hitAt(new THREE.Vector3(sx * (w + 3), y, z), new THREE.Vector3(-sx, 0, 0));
    if (hit && Math.abs(hit.point.x) > w * 0.3) parts.push(colored(new THREE.CircleGeometry(s, 5).scale(1.5, 0.8, 1).rotateY(sx * Math.PI / 2).translate(hit.point.x + sx * 0.008, y, z), tone));
  }
  group.position.copy(p); group.quaternion.copy(q); group.updateMatrixWorld(true);

  const plaque = aDejaUnePlaque(group) ? null : plateMesh(doc, seed, w, front, rear), tex = plaque && plaque.tex;
  const added = plaque ? [plaque.plates] : [];
  if (parts.length) {
    const boue = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
    boue.name = 'boue-nino'; added.push(boue);
  }
  for (const m of added) { m.castShadow = false; m.receiveShadow = true; group.add(m); }
  let done = false;
  return {
    extraTris: added.reduce((a, m) => a + countTriangles(m), 0), plate: plaque ? plateText(seed) : null,
    dispose() { if (done) return; done = true; if (tex) tex.dispose(); for (const m of added) { group.remove(m); m.geometry.dispose(); m.material.dispose(); } },
  };
}

/**
 * Applique le détail. @returns { extraTris, plate, dispose(removed) } ou null si le modèle n'est pas un véhicule lisse de D5 pris en charge.
 * `dispose(false)` rétablit l'aspect d'origine ; `dispose(true)` : le véhicule a été détruit par le rendu (on libère seulement ce qui est à nous).
 */
export function detailVehicle(group, size, { doc = typeof document !== 'undefined' ? document : null } = {}) {
  const art = group && group.userData && group.userData.art, type = art && art.type, shape = type && SHAPES[type];
  if (!shape || !DETAIL_TYPES.includes(type) || group.userData.external || !size) return null;
  const { w, h, l } = size, H = art.roofH, body = group.children[0];
  if (!body || !body.isMesh || !body.geometry.attributes.color) return null;
  const wear = Math.min(1, Math.max(0, art.wear || 0));

  const rim = RIMS.find((x) => x.name === art.rim) || RIMS[0];
  const wheels = [];
  for (const g of group.children) {
    if (!g.name || !g.name.startsWith('wheel-')) continue;
    const mesh = g.children[0], side = Math.sign(g.position.x) || 1, before = countTriangles(mesh);
    const original = mesh.geometry;
    mesh.geometry = wheelGeometry({ r: g.userData.radius, ww: shape.wheelW * w, side, rim, spokes: art.spokes, phase: 0.4, dust: wear });
    wheels.push({ mesh, original, delta: countTriangles(mesh) - before });
  }

  const parts = [...cockpit(shape.cabin, w, H, l), ...mirrors(shape.mirrors, shape.cabin, w, H, l), ...mud(body, wear, art.seed, H, l)];
  const extra = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }));
  extra.name = 'detail-nino';

  body.geometry.computeBoundingBox();
  const bb = body.geometry.boundingBox;
  const { plates, tex } = plateMesh(doc, art.seed, w, [0, art.bumperY.front, bb.max.z + 0.006], [0, art.bumperY.rear, bb.min.z - 0.006]);

  for (const m of [extra, plates]) { m.castShadow = false; m.receiveShadow = true; group.add(m); }

  const glass = group.userData.glass, was = glass && { transparent: glass.transparent, opacity: glass.opacity, depthWrite: glass.depthWrite };
  if (glass) { glass.transparent = true; glass.opacity = GLASS_OPACITY; glass.depthWrite = false; glass.needsUpdate = true; }

  const extraTris = countTriangles(extra) + countTriangles(plates) + wheels.reduce((a, x) => a + x.delta, 0);
  let done = false;
  return {
    extraTris, plate: plateText(art.seed),
    dispose(removed = false) {
      if (done) return; done = true;
      if (tex) tex.dispose();
      for (const m of [extra, plates]) { group.remove(m); m.geometry.dispose(); m.material.dispose(); }
      for (const x of wheels) {
        if (removed) x.original.dispose();   // le rendu a libéré la géométrie affichée (la nôtre) : il reste l'originale
        else { x.mesh.geometry.dispose(); x.mesh.geometry = x.original; }
      }
      if (glass && !removed) { Object.assign(glass, was); glass.needsUpdate = true; }
    },
  };
}
