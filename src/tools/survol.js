// Module « survol » : OUTILS DE TEST DE LA CARTE (ajouté par claude en chef, 2026-12-21, demande du propriétaire : « pour le test de map c'est pratique de pouvoir
// faire apparaître un hélico, monter dedans et se balader sur la map pour la découvrir et vérifier »). Ce n'est PAS un véhicule du jeu : hélicoptère
// cinématique (pas de physique), qui emmène le joueur partout pour vérifier relief, routes, bâtiments et lieux-dits.
//   F7            appeler l'hélico d'essai / se poser et en descendre (X aussi pour descendre)
//   F6 / Maj+F6   se téléporter au lieu suivant / précédent (bourg, quartiers, hameaux, points d'intérêt : voir module « lieux »)
//   En vol : Z/W ou ↑ avancer vers où regarde la caméra, S ou ↓ reculer, Q/A et D ou ← → côté, Espace monter, C descendre, Maj turbo (x4)
// Console : game.survol.heli() · game.survol.tp("mairie") · game.survol.liste()
import * as THREE from "../render/three.js";

const VITESSE = 35, TURBO = 4, VERTICALE = 18, MARGE_SOL = 2.5;
let game = null, enVol = false, mesh = null, rotor = null, rotorQ = null, aide = null, off = [];
let pos = { x: 0, y: 0, z: 0 }, cap = 0, vit = { x: 0, y: 0, z: 0 }, touches = new Set(), idxLieu = -1, acc = 0;

function maillage() {
  const g = new THREE.Group(); g.rotation.order = "YXZ";
  const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  add(new THREE.BoxGeometry(2.2, 1.7, 4.4), mat(0x2f5d3a), 0, 0, 0);                    // cabine
  add(new THREE.BoxGeometry(1.9, 1.0, 1.4), new THREE.MeshLambertMaterial({ color: 0x9fd3ff, transparent: true, opacity: 0.55 }), 0, 0.25, -2.2);   // verrière (nez vers -z)
  add(new THREE.BoxGeometry(0.5, 0.5, 4.6), mat(0x2f5d3a), 0, 0.3, 4.4);                // poutre de queue
  add(new THREE.BoxGeometry(0.15, 1.4, 0.8), mat(0x234a2e), 0, 0.9, 6.5);               // dérive
  add(new THREE.BoxGeometry(0.1, 0.1, 0.1), mat(0x222222), 0, 1.0, 0).visible = false;
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.12, 0.12, 3.6), mat(0x222222), s * 1.1, -1.3, 0); add(new THREE.BoxGeometry(0.12, 0.5, 0.12), mat(0x222222), s * 1.1, -1.05, -1.1); add(new THREE.BoxGeometry(0.12, 0.5, 0.12), mat(0x222222), s * 1.1, -1.05, 1.1); }
  rotor = new THREE.Group(); rotor.position.y = 1.25; g.add(rotor);
  for (const r of [0, Math.PI / 2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.06, 0.28), mat(0x181818)); p.rotation.y = r; rotor.add(p); }
  rotorQ = add(new THREE.BoxGeometry(0.06, 1.6, 0.2), mat(0x181818), 0.2, 0.9, 6.6);
  return g;
}

function hud() {
  if (typeof document === "undefined") return null;
  const el = document.createElement("div"); el.setAttribute("data-gta-wish-survol", "");
  Object.assign(el.style, { position: "fixed", left: "50%", bottom: "18px", transform: "translateX(-50%)", padding: "6px 12px", borderRadius: "8px", background: "rgba(0,0,0,.55)",
    color: "#fff", font: "13px/1.4 Inter, system-ui, sans-serif", pointerEvents: "none", zIndex: "2147482000", whiteSpace: "pre", textAlign: "center" });
  document.body.appendChild(el); return el;
}

function sol(x, z) { return game.terrain.getHeightAt(x, z); }

/** Appelle l'hélico d'essai à l'endroit du joueur (ou le pose). Renvoie true s'il est maintenant en vol. */
function basculer() {
  if (!game || !game.player || !game.terrain) return false;
  if (enVol) return descendre();
  const t = game.player.target; if (!t || !t.position) return false;
  pos = { x: t.position.x, z: t.position.z, y: Math.max(t.position.y, sol(t.position.x, t.position.z)) + MARGE_SOL + 1 };
  cap = t.heading || 0; vit = { x: 0, y: 0, z: 0 };
  mesh = maillage(); game.render.addToScene(mesh, { castShadow: false, receiveShadow: false });
  game.player.setInputLocked(true); if (game.emit) game.emit("player:visible", { visible: false });
  aide = hud(); enVol = true; return true;
}
function descendre() {
  if (!enVol) return false;
  const y = sol(pos.x, pos.z);
  if (mesh) { mesh.parent && mesh.parent.remove(mesh); mesh = null; }
  if (aide && aide.parentNode) aide.parentNode.removeChild(aide); aide = null;
  game.player.setInputLocked(false); if (game.emit) game.emit("player:visible", { visible: true });
  game.player.teleport(pos.x, pos.z, y + 0.2, cap); enVol = false; return false;
}

function liste() { const L = game && game.lieux ? game.lieux.list().filter((l) => l.t !== "lieu") : []; return L; }
function tp(cible) {
  if (!game || !game.player) return null;
  const l = typeof cible === "string" ? (game.lieux && game.lieux.find(cible)) : cible; if (!l) return null;
  if (enVol) { pos.x = l.x; pos.z = l.z; pos.y = Math.max(pos.y, sol(l.x, l.z) + 40); return l; }   // en vol : on arrive à 40 m au-dessus
  game.player.teleport(l.x, l.z, sol(l.x, l.z) + 1, game.player.target ? game.player.target.heading : 0); return l;
}
function lieuSuivant(sens) {
  const L = liste(); if (!L.length) return null;
  idxLieu = (idxLieu + sens + L.length) % L.length; return tp(L[idxLieu]);
}

function onKey(e, bas) {
  const tag = e.target && e.target.tagName; if (tag === "INPUT" || tag === "TEXTAREA") return;
  if (bas && !e.repeat) {
    if (e.code === "F7") { e.preventDefault(); basculer(); return; }
    if (e.code === "F6") { e.preventDefault(); lieuSuivant(e.shiftKey ? -1 : 1); return; }
    if (e.code === "KeyX" && enVol) { descendre(); return; }
  }
  if (enVol) { if (bas) touches.add(e.code); else touches.delete(e.code); if (bas && (e.code === "Space" || e.code.startsWith("Arrow"))) e.preventDefault(); }
}

export function init(g) {
  dispose(); game = g;
  g.survol = { heli: basculer, tp, liste, enVol: () => enVol, position: () => ({ ...pos }) };
  if (typeof window !== "undefined") {
    const d = (e) => onKey(e, true), u = (e) => onKey(e, false);
    window.addEventListener("keydown", d); window.addEventListener("keyup", u); off.push(() => window.removeEventListener("keydown", d), () => window.removeEventListener("keyup", u));
  }
}

const _dir = typeof THREE.Vector3 === "function" ? new THREE.Vector3() : null;
export function update(dt) {
  if (!game || !enVol || !mesh) return;
  dt = Math.min(dt, 0.1);
  const cam = game.render && game.render.camera; let fx = 0, fz = -1;
  if (cam && _dir) { cam.getWorldDirection(_dir); const h = Math.hypot(_dir.x, _dir.z); if (h > 1e-3) { fx = _dir.x / h; fz = _dir.z / h; } }
  const rx = -fz, rz = fx;                                                                  // droite de la caméra (horizontale)
  const k = (...c) => c.some((x) => touches.has(x));
  const av = (k("KeyW", "KeyZ", "ArrowUp") ? 1 : 0) - (k("KeyS", "ArrowDown") ? 1 : 0);
  const la = (k("KeyD", "ArrowRight") ? 1 : 0) - (k("KeyQ", "KeyA", "ArrowLeft") ? 1 : 0);
  const ve = (k("Space") ? 1 : 0) - (k("KeyC") ? 1 : 0);
  const v = VITESSE * (k("ShiftLeft", "ShiftRight") ? TURBO : 1);
  const cx = (fx * av + rx * la) * v, cz = (fz * av + rz * la) * v, cy = ve * VERTICALE * (k("ShiftLeft", "ShiftRight") ? 2 : 1);
  const a = 1 - Math.exp(-3 * dt);                                                          // inertie douce
  vit.x += (cx - vit.x) * a; vit.z += (cz - vit.z) * a; vit.y += (cy - vit.y) * a;
  pos.x += vit.x * dt; pos.z += vit.z * dt; pos.y += vit.y * dt;
  const lim = (game.terrain.bounds && game.terrain.bounds.maxX) || 1180;
  pos.x = Math.max(-lim, Math.min(lim, pos.x)); pos.z = Math.max(-lim, Math.min(lim, pos.z));
  const s = sol(pos.x, pos.z); if (pos.y < s + MARGE_SOL) { pos.y = s + MARGE_SOL; if (vit.y < 0) vit.y = 0; }
  const vh = Math.hypot(vit.x, vit.z);
  if (vh > 2) cap = Math.atan2(-vit.x, -vit.z);                                             // le nez suit la direction de vol
  mesh.position.set(pos.x, pos.y - 2.6, pos.z);   // maquette sous le joueur : la caméra le suit et voit l'hélico d'en haut, pas de l'intérieur du rotor
  mesh.rotation.y = cap; mesh.rotation.x = -0.28 * Math.min(1, vh / (VITESSE * 1.5)) * (av >= 0 ? 1 : -1);
  if (rotor) rotor.rotation.y += dt * 40; if (rotorQ) rotorQ.rotation.x += dt * 50;
  game.player.teleport(pos.x, pos.z, pos.y, cap);                                          // la caméra suit le joueur : on l'emmène avec l'hélico
  acc += dt; if (aide && acc > 0.25) {
    acc = 0; const ctx = game.lieux ? game.lieux.at(pos.x, pos.z) : null; const alt = game.terrain.realAltitude ? Math.round(game.terrain.realAltitude(pos.y)) : Math.round(pos.y);
    aide.textContent = `HÉLICO D'ESSAI  ·  ${ctx && ctx.zone ? ctx.zone.n : "Plateau du Vercors"}  ·  altitude ${alt} m (${Math.round(pos.y - s)} m au-dessus du sol)  ·  ${Math.round(vh * 3.6)} km/h\n` +
      "ZQSD/flèches : voler vers la caméra · Espace/C : monter/descendre · Maj : turbo · F6 : lieu suivant · X ou F7 : se poser";
  }
}

export function dispose() {
  if (game && enVol) { try { descendre(); } catch { /* le jeu est déjà démonté */ } }
  for (const f of off) f(); off = [];
  if (game && game.survol) delete game.survol;
  if (mesh && mesh.parent) mesh.parent.remove(mesh); mesh = null; rotor = null; rotorQ = null;
  if (aide && aide.parentNode) aide.parentNode.removeChild(aide); aide = null;
  enVol = false; touches = new Set(); idxLieu = -1; acc = 0; game = null;
}
