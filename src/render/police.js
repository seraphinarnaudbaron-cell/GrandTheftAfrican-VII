// Dessin des entités de la police qui n'ont pas de maillage propre (Issue #191, Jules) :
//  - hélicoptères : game.police.fleet.helicopters.list() -> [{ id, x, y, z, heading, mode, sees, spot }]
//  - herses       : événements police:spikes { blockId, a, b } / police:spikes-remove, ou game.police.fleet.strips
//  - agents       : game.police.fleet.officers.list() -> [{ id, x, y, z, heading, state, hp }] (personnages de Paco)
// Tout est lu chaque image et résolu paresseusement : sans police, ce module ne fait rien.
import * as THREE from './three.js';

const PED = { x: 0, y: 0, z: 0, heading: 0, speed: 0, state: 'idle' };   // enregistrement réutilisé pour syncPed
const UNIFORM = { shirt: 0x1d2f6b, pants: 0x121c3a, shoes: 0x0b0b0b, hair: 0x2a1c12 };

function heliMesh() {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.5, metalness: 0.3 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x4a6078, roughness: 0.2, metalness: 0.05 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new THREE.BoxGeometry(2.0, 1.8, 4.6), paint, 0, 0, 0.2);
  add(new THREE.BoxGeometry(1.7, 1.0, 1.6), glass, 0, 0.25, 1.9);
  add(new THREE.BoxGeometry(0.5, 0.55, 5.2), paint, 0, 0.35, -4.2);          // poutre de queue
  add(new THREE.BoxGeometry(0.1, 1.5, 0.9), paint, 0, 0.9, -6.5);              // dérive
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.12, 0.12, 4.2), paint, sx * 1.0, -1.15, 0.3);   // patins
  const rotor = new THREE.Group(); rotor.position.set(0, 1.25, 0.3); g.add(rotor);
  const blade = new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  rotor.add(new THREE.Mesh(new THREE.BoxGeometry(11, 0.04, 0.35), blade), new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.04, 11), blade));
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.6, 0.25), blade); tail.position.set(0.3, 0.4, -6.5); g.add(tail);
  // Projecteur : cône additif (pas de vraie lumière : aucun coût d'éclairage) + disque au sol.
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff4d0, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 18, 1, true).translate(0, -0.5, 0), beamMat); beam.name = 'police-heli-beam'; beam.frustumCulled = false; g.add(beam);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff4d0, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })); pool.name = 'police-heli-spot'; pool.frustumCulled = false;
  g.userData = { rotor, tail, beam, pool };
  g.traverse((o) => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; } });
  return g;
}

// Hauteur de pose au-dessus du terrain : les routes du Vercors sont dessinées à +0,05 m (sentiers +0,07 m, world/terrain/vercors-mesh.js) ;
// à +0,02 m la base de la herse était confondue avec la chaussée (#492).
export const STRIP_LIFT = 0.07;
// `yAt(z)` = relief sous la herse au point local z, relatif au milieu : la herse épouse la pente au lieu de s'enfoncer d'un côté et flotter de l'autre.
function stripMesh(len = 9, yAt = () => 0) {
  const g = new THREE.Group();
  const baseGeo = new THREE.BoxGeometry(0.5, 0.04, len, 1, 1, Math.max(1, Math.ceil(len)));   // un tronçon par mètre
  const bp = baseGeo.attributes.position; for (let i = 0; i < bp.count; i++) bp.setY(i, bp.getY(i) + yAt(bp.getZ(i)));
  const base = new THREE.Mesh(baseGeo, new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.8 }));
  base.position.y = 0.03; g.add(base);
  const spikes = []; const n = Math.round(len / 0.45);
  const pos = [], idx = []; let b = 0;
  for (let i = 0; i < n; i++) {                                              // pointes : petites pyramides fusionnées en un seul maillage
    const z = -len / 2 + 0.3 + i * ((len - 0.6) / (n - 1));
    const y = yAt(z); pos.push(-0.06, y + 0.05, z - 0.06, 0.06, y + 0.05, z - 0.06, 0.06, y + 0.05, z + 0.06, -0.06, y + 0.05, z + 0.06, 0, y + 0.2, z);
    idx.push(b, b + 1, b + 4, b + 1, b + 2, b + 4, b + 2, b + 3, b + 4, b + 3, b, b + 4); b += 5;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const sp = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 0.7, roughness: 0.3 })); g.add(sp);
  g.userData.spikes = sp;
  return g;
}

/** Barre lumineuse pour un SUV de police lourde (le modèle civil n'en a pas). Même contrat que `userData.siren`. */
export function addSirenBar(mesh, size) {
  if (mesh.userData.siren && mesh.userData.siren.length) return mesh.userData.siren;
  const { w, h } = size; const top = h * 0.98 + 0.05;
  mesh.userData.siren = [];
  for (const [sx, c] of [[-1, 0xff2020], [1, 0x2050ff]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w * 0.22, 0.1, 0.24), new THREE.MeshBasicMaterial({ color: 0x222222 }));
    m.position.set(sx * w * 0.15, top, 0); m.userData.on = c; mesh.add(m); mesh.userData.siren.push(m);
  }
  return mesh.userData.siren;
}

/** Livrée de police lourde : carrosserie sombre + barre lumineuse. Idempotent. */
export function applyPoliceLivery(mesh, size) {
  if (mesh.userData.livery) return false;
  mesh.userData.livery = true;
  if (mesh.userData.paint && !mesh.userData.burnt) mesh.userData.paint.color.setHex(0x15181c);
  addSirenBar(mesh, size);
  return true;
}

export function isPoliceDriver(v) { return !!(v && typeof v.driver === 'string' && v.driver.startsWith('police-')) || !!(v && v.type === 'police_cruiser'); }

const ptTmp = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), qInv = new THREE.Quaternion();   // préalloués : rien n'est alloué dans la boucle d'image
export function createPoliceView(game, render) {
  const scene = render.scene;
  const helis = new Map(), strips = new Map(), officers = new Map();
  const seenH = new Set(), seenO = new Set();   // réutilisés à chaque image
  const unsub = [];
  let clock = 0;
  const groundY = (x, z, fallback = 0) => (game.terrain && game.terrain.getHeightAt ? game.terrain.getHeightAt(x, z) : fallback);

  const addStrip = (id, a, b) => {
    if (strips.has(id) || !a || !b) return;
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 9;
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, rot = Math.atan2(b.x - a.x, b.z - a.z), midY = groundY(mx, mz, 0);
    const m = stripMesh(len, (z) => groundY(mx + Math.sin(rot) * z, mz + Math.cos(rot) * z, midY) - midY); m.name = 'police-strip-' + id;
    m.position.set(mx, midY + STRIP_LIFT, mz); m.rotation.y = rot;
    scene.add(m); strips.set(id, m);
  };
  const removeStrip = (id) => { const m = strips.get(id); if (!m) return; scene.remove(m); m.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); strips.delete(id); };
  const on = (n, f) => { if (typeof game.on === 'function') { const off = game.on(n, f); if (typeof off === 'function') unsub.push(off); } };
  on('police:spikes', (d) => d && addStrip(d.blockId, d.a, d.b));
  on('police:spikes-remove', (d) => d && removeStrip(d.blockId));

  const fleet = () => (game.police && game.police.fleet) || null;

  function updateHelis(dt) {
    const f = fleet(), list = f && f.helicopters && typeof f.helicopters.list === 'function' ? f.helicopters.list() : [];
    const seen = seenH; seen.clear();
    for (const h of list) {
      seen.add(h.id);
      let m = helis.get(h.id);
      if (!m) { m = heliMesh(); m.name = 'police-heli-' + h.id; scene.add(m, m.userData.pool); helis.set(h.id, m); }
      m.position.set(h.x, h.y, h.z); m.rotation.y = h.heading || 0;
      m.userData.rotor.rotation.y += dt * 38; m.userData.tail.rotation.x += dt * 45;
      const { beam, pool } = m.userData;
      if (h.spot) {
        const dx = h.spot.x - h.x, dy = (h.spot.y ?? groundY(h.spot.x, h.spot.z)) - h.y, dz = h.spot.z - h.z, len = Math.hypot(dx, dy, dz) || 1;
        // Le cône (axe -Y, pointe en haut) est dans le repère de l'hélicoptère : on l'oriente vers le point éclairé.
        ptTmp.set(dx, dy, dz).normalize();
        beam.quaternion.setFromUnitVectors(DOWN, ptTmp).premultiply(qInv.copy(m.quaternion).invert());
        beam.position.set(0, -0.9, 1.6); beam.scale.set(len * 0.12 + 1.5, len, len * 0.12 + 1.5); beam.visible = true;
        pool.position.set(h.spot.x, (h.spot.y ?? groundY(h.spot.x, h.spot.z)) + 0.06, h.spot.z); pool.scale.setScalar(6 + len * 0.05); pool.visible = true;
      } else { beam.visible = false; pool.visible = false; }
    }
    for (const [id, m] of helis) if (!seen.has(id)) { scene.remove(m, m.userData.pool); m.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); m.userData.pool.geometry.dispose(); m.userData.pool.material.dispose(); helis.delete(id); }
  }

  function updateStrips() {
    const f = fleet(); const list = f && Array.isArray(f.strips) ? f.strips : null;
    // Pas d'allocation tant que rien ne change : on ne rapproche les ensembles que si le nombre de herses diffère.
    if (list) { for (const s of list) addStrip(s.blockId, s.a, s.b); if (strips.size !== list.length) { const ids = new Set(list.map((s) => s.blockId)); for (const id of [...strips.keys()]) if (!ids.has(id)) removeStrip(id); } }
  }

  function updateOfficers() {
    const f = fleet(), chars = game.characters;
    const list = f && f.officers && typeof f.officers.list === 'function' && chars && typeof chars.createPed === 'function' ? f.officers.list() : [];
    const seen = seenO; seen.clear();
    for (const o of list) {
      seen.add(o.id);
      let h = officers.get(o.id);
      if (!h) { h = chars.createPed({ colors: { ...UNIFORM }, castShadow: false }); officers.set(o.id, h); }
      const running = o.state === 'run';
      PED.x = o.x; PED.y = o.y ?? 0; PED.z = o.z; PED.heading = o.heading || 0; PED.speed = running ? 5 : 0; PED.state = o.state === 'dead' ? 'dead' : running ? 'flee' : 'idle';
      h.syncPed(PED);
      if (typeof h.setAim === 'function') h.setAim(o.state === 'aim');
      if (h.root) h.root.name = 'police-officer-' + o.id;
    }
    for (const [id, h] of officers) if (!seen.has(id)) { chars.remove(h); officers.delete(id); }
  }

  return {
    update(dt) { clock += dt; updateHelis(dt); updateStrips(); updateOfficers(); },
    helis, strips, officers,
    dispose() { unsub.splice(0).forEach((f) => f()); for (const id of [...strips.keys()]) removeStrip(id); for (const m of helis.values()) scene.remove(m, m.userData.pool); helis.clear(); if (game.characters) for (const h of officers.values()) game.characters.remove(h); officers.clear(); },
  };
}
