// Module « eclairage » (Loïc, d5) : la nuit sur le Vercors (lampadaires, halos au sol, fenêtres allumées).
// Ne fait rien sans `terrain.real` (Baie-Nova a déjà son éclairage, module city). Aucune vraie lumière ajoutée : 4 InstancedMesh
// (mâts, têtes, halos additifs, fenêtres), pilotés par `render.sky.state.night`. Les mâts n'ont pas de collider.
import * as THREE from "../../render/three.js";
import { placerLampadaires, placerFenetres, partAllumee } from "./placement.js";

const HAUTEUR = 5;
let game = null, group = null, tetes = null, halos = null, fenetres = null, nuit = -1, stats = { lampadaires: 0, fenetres: 0 };

function textureHalo() {
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const d = Math.min(1, Math.hypot(i - 31.5, j - 31.5) / 31.5), a = Math.round(255 * (1 - d) * (1 - d));
    data.set([a, a, a, 255], (j * n + i) * 4);
  }
  const t = new THREE.DataTexture(data, n, n); t.needsUpdate = true; return t;
}

function instances(geometry, material, liste, poser, nom) {
  const mesh = new THREE.InstancedMesh(geometry, material, liste.length), o = new THREE.Object3D();
  liste.forEach((p, i) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); poser(o, p); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
  mesh.name = nom; mesh.computeBoundingSphere(); group.add(mesh); return mesh;
}

export function init(g) {
  game = g;
  const t = g.terrain, reel = t?.real;
  if (!reel?.batiments?.length || !g.render?.addToScene) return;
  group = new THREE.Group(); group.name = "eclairage-nuit";
  const lamps = placerLampadaires(reel.routes, reel.batiments), vitres = placerFenetres(reel.batiments, t.getHeightAt);
  const y = (p) => t.getHeightAt(p.x, p.z);
  instances(new THREE.CylinderGeometry(0.07, 0.1, HAUTEUR, 5), new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.8 }),
    lamps, (o, p) => o.position.set(p.x, y(p) + HAUTEUR / 2, p.z), "eclairage-mats");
  tetes = instances(new THREE.BoxGeometry(0.45, 0.18, 0.45), new THREE.MeshBasicMaterial({ color: 0x777b80 }),
    lamps, (o, p) => o.position.set(p.x + p.vx * 0.15, y(p) + HAUTEUR, p.z + p.vz * 0.15), "eclairage-tetes");
  const haut = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
  halos = instances(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: textureHalo(), color: 0xffb35c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 }),
    lamps, (o, p) => {
      const x = p.x + p.vx * 2, z = p.z + p.vz * 2, v = t.getNormalAt(x, z);
      o.position.set(x, t.getHeightAt(x, z) + 0.25, z); o.quaternion.setFromUnitVectors(haut, n.set(v.x, v.y, v.z).normalize());
    }, "eclairage-halos");
  fenetres = instances(new THREE.PlaneGeometry(1, 1.2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    vitres, (o, p) => { o.position.set(p.x, p.y, p.z); o.rotation.y = p.ry; }, "eclairage-fenetres");
  const c = new THREE.Color();
  vitres.forEach((p, i) => fenetres.setColorAt(i, c.setHex(p.teinte < 0.7 ? 0xffc46b : p.teinte < 0.9 ? 0xffe2a8 : 0xbcd3ff)));
  stats = { lampadaires: lamps.length, fenetres: vitres.length };
  g.render.addToScene(group, { castShadow: false, receiveShadow: false });
  g.eclairage = { getStats: () => stats, getGroup: () => group };
  nuit = -1; update();
}

export function update() {
  if (!group) return;
  const v = game.render.sky?.state.night ?? 0;
  fenetres.count = Math.round(stats.fenetres * partAllumee(game.render.sky?.state.hour ?? 23));
  if (Math.abs(v - nuit) < 0.02 && nuit >= 0) return;
  nuit = v;
  const allume = v > 0.05;
  halos.visible = fenetres.visible = allume;
  halos.material.opacity = 0.55 * v; fenetres.material.opacity = v;
  tetes.material.color.setHex(0x777b80).lerp(new THREE.Color(0xfff0c8), allume ? v : 0);
}

export function dispose() {
  if (!group) return;
  game.render.removeFromScene?.(group);
  group.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); o.dispose?.(); });
  delete game.eclairage;
  group = tetes = halos = fenetres = game = null; nuit = -1; stats = { lampadaires: 0, fenetres: 0 };
}

export default { init, update, dispose };
