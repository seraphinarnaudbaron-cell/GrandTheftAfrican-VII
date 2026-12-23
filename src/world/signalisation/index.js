// Module « signalisation » (Ty) : panneaux et passages piétons peints du secteur D2 du Vercors. Lecture seule du graphe routier.
// Les FEUX ne sont pas ici : src/render/world.js les dessine déjà d'après game.traffic.getSignalHeads (nœuds `signal: true`).
// Ne fait rien sans graphe réel (`terrain.real` absent : carte procédurale). API : init, update, dispose, game.signalisation.getStats().
import * as THREE from "../../render/three.js";
import { planSignalisation, bandesPassage, SECTEUR_D2 } from "./plan.js";

const PORTEE = 350; // m au-delà du secteur : tout est masqué
let game = null, group = null, jetables = [], stats = { actif: false, carrefours: 0, panneaux: 0, passages: 0 };

/** Dessin des plaques (formes routières françaises usuelles, tracées ici : aucune image importée). */
function texture(type, valeur) {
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
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Dos d'une plaque : même silhouette, gris uni (le dessin ne doit pas se lire de derrière). */
function dos(tex) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"); g.drawImage(tex.image, 0, 0);
  g.globalCompositeOperation = "source-in"; g.fillStyle = "#777c83"; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; jetables.push(t);
  return t;
}

function instances(geo, mat, liste, placer, nom) {
  const m = new THREE.InstancedMesh(geo, mat, liste.length), o = new THREE.Object3D();
  liste.forEach((p, i) => { placer(o, p); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.name = nom; m.computeBoundingSphere(); group.add(m); jetables.push(geo, mat, m);
}

export function init(g) {
  game = g;
  const t = g.terrain;
  if (!t?.real || !t.getRoadGraph) return;
  const plan = planSignalisation(t.getRoadGraph(), SECTEUR_D2, t.real.batiments || []);
  group = new THREE.Group(); group.name = "signalisation-group";
  const h = (x, z) => t.getHeightAt(x, z);
  const metal = () => new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.6, metalness: 0.4 });
  if (plan.panneaux.length) {
    const mat = plan.panneaux;
    instances(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), metal(), mat, (o, p) => { o.position.set(p.x, h(p.x, p.z) + 1.1, p.z); o.rotation.y = p.angle; }, "signalisation-mats");
    const sortes = [...new Set(plan.panneaux.map((p) => (p.valeur ? `${p.type}:${p.valeur}` : p.type)))];
    for (const sorte of sortes) {
      const [type, valeur] = sorte.split(":");
      const l = plan.panneaux.filter((p) => (p.valeur ? `${p.type}:${p.valeur}` : p.type) === sorte);
      if (!l.length) continue;
      const tex = texture(type, valeur); jetables.push(tex);
      const face = (dz, tourne) => (o, p) => { o.position.set(p.x + Math.sin(p.angle) * dz, h(p.x, p.z) + 2.35, p.z + Math.cos(p.angle) * dz); o.rotation.y = p.angle + tourne; };
      instances(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, roughness: 0.5 }), l, face(0.06, 0), `signalisation-${sorte}`);
      instances(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshStandardMaterial({ map: dos(tex), alphaTest: 0.5, roughness: 0.8 }), l, face(0.05, Math.PI), `signalisation-${sorte}-dos`);
    }
  }
  const pos = [], nor = [];
  for (const q of [...plan.passages.flatMap(bandesPassage), ...plan.lignes]) {
    for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(q[i].x, h(q[i].x, q[i].z) + 0.09, q[i].z); nor.push(0, 1, 0); }
  }
  if (pos.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    const mat = new THREE.MeshStandardMaterial({ color: 0xe8e8e2, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    const m = new THREE.Mesh(geo, mat); m.name = "signalisation-passages"; group.add(m); jetables.push(geo, mat);
  }
  g.render?.addToScene?.(group, { castShadow: false, receiveShadow: true });
  stats = { actif: true, carrefours: plan.carrefours, panneaux: plan.panneaux.length, passages: plan.passages.length, lignes: plan.lignes.length };
  g.signalisation = { getStats: () => stats, getGroup: () => group };
}

export function update() {
  const c = game?.render?.camera?.position;
  if (!group || !c) return;
  const d = Math.hypot(Math.max(SECTEUR_D2.minX - c.x, 0, c.x - SECTEUR_D2.maxX), Math.max(SECTEUR_D2.minZ - c.z, 0, c.z - SECTEUR_D2.maxZ));
  group.visible = d < PORTEE;
}

export function dispose() {
  if (group) { game?.render?.scene?.remove(group); group.parent?.remove(group); }
  for (const o of jetables) o.dispose?.();
  jetables = []; group = null; stats = { actif: false, carrefours: 0, panneaux: 0, passages: 0 };
}
