// Module « signalisation » (Ty) : panneaux et passages piétons peints sur tout le Vercors. Lecture seule du graphe routier.
// Les FEUX ne sont pas ici : src/render/world.js les dessine déjà d'après game.traffic.getSignalHeads (nœuds `signal: true`).
// Ne fait rien sans graphe réel (`terrain.real` absent : carte procédurale). API : init, update, dispose, game.signalisation.getStats().
import * as THREE from "../../render/three.js";
import { planSignalisation, bandesPassage, CARTE } from "./plan.js";

const PORTEE = 350; // m : au-delà, la case est masquée
const CASE = 400; // m
let game = null, group = null, jetables = [], stats = { actif: false, carrefours: 0, panneaux: 0, passages: 0 };

/** Dessin des plaques (formes routières françaises usuelles, tracées ici : aucune image importée). */
function dessin(type, valeur) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d");
  const poly = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); };
  const octo = (r) => Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + (i * Math.PI) / 4; return [64 + r * Math.cos(a), 64 + r * Math.sin(a)]; });
  if (type === "stop") {
    poly(octo(64), "#fff"); poly(octo(58), "#c1121f");
    g.fillStyle = "#fff"; g.font = "bold 36px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("STOP", 64, 66);
  } else if (type === "cedez") {
    poly([[2, 10], [126, 10], [64, 120]], "#c1121f"); poly([[24, 23], [104, 23], [64, 94]], "#fff");
  } else if (type === "interdit") {
    g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fillStyle = "#c1121f"; g.fill(); g.fillStyle = "#fff"; g.fillRect(24, 52, 80, 24);
  } else if (type === "vitesse") {
    g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fillStyle = "#c1121f"; g.fill(); g.beginPath(); g.arc(64, 64, 48, 0, 7); g.fillStyle = "#fff"; g.fill();
    g.fillStyle = "#111"; g.font = "bold 52px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(valeur), 64, 67);
  } else {
    g.fillStyle = "#1d4ed8"; g.fillRect(2, 2, 124, 124); poly([[64, 14], [96, 56], [76, 56], [76, 114], [52, 114], [52, 56], [32, 56]], "#fff");
  }
  return c;
}

/** Toutes les plaques dans une seule texture : face puis dos (même silhouette, gris uni) ; dernière tuile grise pour les mâts. */
function atlas(sortes) {
  const n = sortes.length * 2 + 1, c = document.createElement("canvas"); c.width = 128 * n; c.height = 128;
  const g = c.getContext("2d");
  sortes.forEach((s, i) => {
    const face = dessin(...s.split(":")), d = document.createElement("canvas"); d.width = d.height = 128;
    const gd = d.getContext("2d"); gd.drawImage(face, 0, 0);
    gd.globalCompositeOperation = "source-in"; gd.fillStyle = "#777c83"; gd.fillRect(0, 0, 128, 128);
    g.drawImage(face, 256 * i, 0); g.drawImage(d, 256 * i + 128, 0);
  });
  g.fillStyle = "#8a8f96"; g.fillRect(128 * (n - 1), 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { texture: t, tuiles: n };
}

/** Recopie une géométrie, placée par `matrice`, avec ses UV ramenés dans la tuile `tuile` de l'atlas. */
function ajouter(tampon, geo, matrice, tuile, tuiles) {
  const g = geo.clone().applyMatrix4(matrice);
  const { position, normal, uv } = g.attributes;
  for (let k = 0; k < position.count; k++) {
    tampon.pos.push(position.getX(k), position.getY(k), position.getZ(k));
    tampon.nor.push(normal.getX(k), normal.getY(k), normal.getZ(k));
    tampon.uv.push((tuile + 0.01 + uv.getX(k) * 0.98) / tuiles, uv.getY(k));
  }
  g.dispose();
}

function maillage(tampon, materiau, nom) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(tampon.pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(tampon.nor, 3));
  if (tampon.uv.length) geo.setAttribute("uv", new THREE.Float32BufferAttribute(tampon.uv, 2));
  jetables.push(geo);
  const m = new THREE.Mesh(geo, materiau); m.name = nom;
  return m;
}

/** Range des éléments dans les cases de 400 m (celles des secteurs du Vercors). */
function parCase(liste, point) {
  const r = new Map();
  for (const e of liste) {
    const p = point(e), cle = `${Math.floor(p.x / CASE)},${Math.floor(p.z / CASE)}`;
    if (!r.has(cle)) r.set(cle, []);
    r.get(cle).push(e);
  }
  return r;
}

export function init(g) {
  game = g;
  const t = g.terrain;
  if (!t?.real || !t.getRoadGraph) return;
  const plan = planSignalisation(t.getRoadGraph(), CARTE, t.real.batiments || []);
  group = new THREE.Group(); group.name = "signalisation-group";
  const h = (x, z) => t.getHeightAt(x, z);
  const garder = (o) => { jetables.push(o); return o; };
  // Deux maillages par case au plus (panneaux, marquages), deux matériaux pour toute la carte.
  const sorte = (p) => (p.valeur ? `${p.type}:${p.valeur}` : p.type);
  const sortes = [...new Set(plan.panneaux.map(sorte))];
  const { texture, tuiles } = atlas(sortes); garder(texture);
  const metal = garder(new THREE.MeshStandardMaterial({ map: texture, alphaTest: 0.5, roughness: 0.6 }));
  const peinture = garder(new THREE.MeshStandardMaterial({ color: 0xe8e8e2, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  const indexee = [new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), new THREE.PlaneGeometry(0.75, 0.75)];
  const [mat, plaque] = indexee.map((x) => x.toNonIndexed());
  const quads = [...plan.passages.flatMap(bandesPassage), ...plan.lignes];
  const panneauxPar = parCase(plan.panneaux, (p) => p), quadsPar = parCase(quads, (q) => q[0]);
  const o = new THREE.Object3D();
  for (const cle of new Set([...panneauxPar.keys(), ...quadsPar.keys()])) {
    const [i, j] = cle.split(",").map(Number);
    const c = new THREE.Group(); c.name = `signalisation-case-${cle}`;
    c.userData.zone = { minX: i * CASE, maxX: (i + 1) * CASE, minZ: j * CASE, maxZ: (j + 1) * CASE };
    const tampon = { pos: [], nor: [], uv: [] };
    for (const p of panneauxPar.get(cle) || []) {
      const y = h(p.x, p.z), k = sortes.indexOf(sorte(p));
      const poser = (geo, dz, hauteur, tourne, tuile) => {
        o.position.set(p.x + Math.sin(p.angle) * dz, y + hauteur, p.z + Math.cos(p.angle) * dz); o.rotation.y = p.angle + tourne; o.updateMatrix();
        ajouter(tampon, geo, o.matrix, tuile, tuiles);
      };
      poser(mat, 0, 1.1, 0, tuiles - 1);
      poser(plaque, 0.06, 2.35, 0, 2 * k);
      poser(plaque, 0.05, 2.35, Math.PI, 2 * k + 1);
    }
    if (tampon.pos.length) c.add(maillage(tampon, metal, "signalisation-panneaux"));
    const sol = { pos: [], nor: [], uv: [] };
    for (const q of quadsPar.get(cle) || []) for (const k of [0, 1, 2, 0, 2, 3]) { sol.pos.push(q[k].x, h(q[k].x, q[k].z) + 0.09, q[k].z); sol.nor.push(0, 1, 0); }
    if (sol.pos.length) c.add(maillage(sol, peinture, "signalisation-marquages"));
    group.add(c);
  }
  for (const x of [...indexee, mat, plaque]) x.dispose();
  g.render?.addToScene?.(group, { castShadow: false, receiveShadow: true });
  stats = { actif: true, carrefours: plan.carrefours, panneaux: plan.panneaux.length, passages: plan.passages.length, lignes: plan.lignes.length, cases: group.children.length };
  g.signalisation = { getStats: () => stats, getGroup: () => group };
}

export function update() {
  const c = game?.render?.camera?.position;
  if (!group || !c) return;
  for (const caseSig of group.children) {
    const z = caseSig.userData.zone;
    caseSig.visible = Math.hypot(Math.max(z.minX - c.x, 0, c.x - z.maxX), Math.max(z.minZ - c.z, 0, c.z - z.maxZ)) < PORTEE;
  }
}

export function dispose() {
  if (group) { game?.render?.scene?.remove(group); group.parent?.remove(group); }
  for (const o of jetables) o.dispose?.();
  jetables = []; group = null; stats = { actif: false, carrefours: 0, panneaux: 0, passages: 0 };
}
