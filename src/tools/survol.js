// Module « survol » : OUTILS DE TEST DE LA CARTE (ajouté par claude en chef, 2026-12-21, demande du propriétaire : « pour le test de map c'est pratique de pouvoir
// faire apparaître un hélico, monter dedans et se balader sur la map pour la découvrir et vérifier »). Ce n'est PAS un véhicule du jeu : hélicoptère
// cinématique (pas de physique), qui emmène le joueur partout pour vérifier relief, routes, bâtiments et lieux-dits.
//   F7            appeler l'hélico d'essai / se poser et en descendre (X aussi pour descendre)
//   F8            panneau de test : coordonnées X/Z, heure, météo (console : game.survol.aller(x, z) · .heure(19) · .meteo("rain"))
//   F6 / Maj+F6   se téléporter au lieu suivant / précédent (bourg, quartiers, hameaux, points d'intérêt : voir module « lieux »)
//   En vol : Z/W ou ↑ avancer vers où regarde la caméra, S ou ↓ reculer, Q/A et D ou ← → côté, Espace monter, C descendre, Maj turbo (x4)
// Console : game.survol.heli() · game.survol.tp("mairie") · game.survol.liste()
import * as THREE from "../render/three.js";

const VITESSE = 35, TURBO = 4, VERTICALE = 18, MARGE_SOL = 2.5, GARDE_PATINS = 1.45;   // GARDE_PATINS : centre de la maquette au-dessus du sol, patins posés
let game = null, enVol = false, mesh = null, rotor = null, rotorQ = null, aide = null, off = [], panneau = null;
let pos = { x: 0, y: 0, z: 0 }, cap = 0, vit = { x: 0, y: 0, z: 0 }, touches = new Set(), idxLieu = -1, acc = 0;

function maillage() {
  const g = new THREE.Group(); g.rotation.order = "YXZ";
  const mat = (c, extra) => new THREE.MeshLambertMaterial({ color: c, ...extra });
  const rouge = mat(0xc0392b), blanc = mat(0xe8e8e2), noir = mat(0x1c1c1e), metal = mat(0x8a8f95);
  const verre = mat(0x7fc4f0, { transparent: true, opacity: 0.6 });
  const add = (geo, m, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const boite = (l, h, p, m, x, y, z, parent) => add(new THREE.BoxGeometry(l, h, p), m, x, y, z, parent);
  const boule = (r, m, x, y, z, ex, ey, ez) => { const o = add(new THREE.SphereGeometry(r, 16, 12), m, x, y, z); o.scale.set(ex, ey, ez); return o; };
  const tube = (r1, r2, h, m, x, y, z) => add(new THREE.CylinderGeometry(r1, r2, h, 10), m, x, y, z);
  // nez vers -z, queue vers +z
  boule(1, rouge, 0, 0, 0, 1.15, 1.0, 2.3);                                   // fuselage
  boule(1, verre, 0, 0.18, -1.15, 1.0, 0.82, 1.3);                            // bulle vitrée
  boule(1, blanc, 0, -0.25, 0, 1.14, 0.1, 2.27);                              // liseré, ajusté au fuselage
  boule(1, blanc, 0, 0.82, 0.35, 0.7, 0.42, 1.25);                            // capot moteur
  tube(0.14, 0.34, 4.6, rouge, 0, 0.3, 4.1).rotation.x = Math.PI / 2;         // poutre de queue
  boite(0.12, 1.5, 0.75, blanc, 0, 0.85, 6.35).rotation.x = 0.3;              // dérive
  boite(2.1, 0.08, 0.55, rouge, 0, 0.3, 5.5);                                 // stabilisateur
  for (const s of [-1, 1]) {                                                  // patins
    tube(0.08, 0.08, 3.8, noir, s * 1.15, -1.35, 0).rotation.x = Math.PI / 2;
    for (const z of [-1.0, 1.0]) tube(0.06, 0.06, 0.9, metal, s * 0.93, -0.95, z).rotation.z = s * 0.55;
    boule(0.09, mat(s < 0 ? 0xff3030 : 0x30ff60, { emissive: s < 0 ? 0xaa0000 : 0x00aa33 }), s * 1.05, 0.3, 5.5, 1, 1, 1);
  }
  tube(0.11, 0.14, 0.55, metal, 0, 1.35, 0.1);                                // mât
  rotor = new THREE.Group(); rotor.position.set(0, 1.65, 0.1); g.add(rotor);
  tube(0.24, 0.24, 0.16, noir, 0, 1.65, 0.1);                                 // moyeu
  for (let i = 0; i < 4; i++) {
    const bras = new THREE.Group(); bras.rotation.y = i * Math.PI / 2; rotor.add(bras);
    boite(4.4, 0.05, 0.3, noir, 2.4, 0, 0, bras);
    boite(0.35, 0.055, 0.31, blanc, 4.75, 0, 0, bras);
  }
  rotorQ = new THREE.Group(); rotorQ.position.set(0.22, 0.75, 6.3); g.add(rotorQ);
  boite(0.04, 1.5, 0.14, noir, 0, 0, 0, rotorQ);
  boite(0.04, 0.14, 1.5, noir, 0, 0, 0, rotorQ);
  return g;
}

function hud() {
  if (typeof document === "undefined") return null;
  const el = document.createElement("div"); el.setAttribute("data-gta-wish-survol", "");
  Object.assign(el.style, { position: "fixed", left: "50%", bottom: "18px", transform: "translateX(-50%)", padding: "6px 12px", borderRadius: "8px", background: "rgba(0,0,0,.55)",
    color: "#fff", font: "13px/1.4 Inter, system-ui, sans-serif", pointerEvents: "none", zIndex: "2147482000", whiteSpace: "pre", textAlign: "center" });
  document.body.appendChild(el); return el;
}

const enVehicule = () => !!(game && game.state && game.state.get && game.state.get("inVehicle"));   // player.teleport est sans effet en véhicule
function sol(x, z) { return game.terrain.getHeightAt(x, z); }

/** Appelle l'hélico d'essai à l'endroit du joueur (ou le pose). Renvoie true s'il est maintenant en vol. */
function basculer() {
  if (!game || !game.player || !game.terrain) return false;
  if (enVol) return descendre();
  if (enVehicule()) return false;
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
  game.player.setInputLocked(!!panneau); if (game.emit) game.emit("player:visible", { visible: true });
  game.player.teleport(pos.x, pos.z, y + 0.2, cap); enVol = false; return false;
}

function liste() { const L = game && game.lieux ? game.lieux.list().filter((l) => l.t !== "lieu") : []; return L; }
function tp(cible, z) {
  if (!game || !game.player) return null;
  if (typeof cible === "number") return aller(cible, z);
  if (!enVol && enVehicule()) return null;
  const l = typeof cible === "string" ? (game.lieux && game.lieux.find(cible)) : cible; if (!l) return null;
  if (enVol) { pos.x = l.x; pos.z = l.z; pos.y = Math.max(pos.y, sol(l.x, l.z) + 40); return l; }   // en vol : on arrive à 40 m au-dessus
  game.player.teleport(l.x, l.z, sol(l.x, l.z) + 1, game.player.target ? game.player.target.heading : 0); return l;
}
function lieuSuivant(sens) {
  const L = liste(); if (!L.length) return null;
  idxLieu = (idxLieu + sens + L.length) % L.length; return tp(L[idxLieu]);
}

const METEOS = [["clear", "Clair"], ["cloudy", "Nuageux"], ["rain", "Pluie"], ["fog", "Brouillard"], ["smog", "Voile"], ["storm", "Orage"], ["clearing", "Éclaircie"]];
const limite = () => (game && game.terrain.bounds && game.terrain.bounds.maxX) || 1180;
const borne = (v) => Math.max(-limite(), Math.min(limite(), v));
const nombre = (v) => (v === "" || v === null || v === undefined ? NaN : Number(String(v).replace(",", ".")));

/** Va aux coordonnées X/Z (mètres, ramenées dans la carte). Renvoie { x, z } ou null. */
function aller(x, z) {
  x = nombre(x); z = nombre(z);
  if (!Number.isFinite(x) || !Number.isFinite(z) || !game || !game.player) return null;
  return tp({ x: borne(x), z: borne(z) });
}
/** Règle l'heure de jeu (0 à 24). */
function heure(h) {
  h = nombre(h); const e = game && game.environment;
  if (!Number.isFinite(h) || h < 0 || h > 24 || !e || !e.setHours) return false;
  e.setHours(h % 24); return true;
}
/** Force un type de temps (voir METEOS). La météo continue ensuite d'évoluer seule. */
function meteo(type) {
  const e = game && game.environment;
  return !!(e && e.setWeather && e.setWeather(type));
}

function fermerPanneau() {
  if (!panneau) return;
  if (panneau.parentNode) panneau.parentNode.removeChild(panneau); panneau = null;
  if (!enVol && game) game.player.setInputLocked(false);
}
/** Ouvre ou ferme le panneau de test (F8). */
function basculerPanneau() {
  if (panneau) { fermerPanneau(); return false; }
  if (!game || !game.player || typeof document === "undefined") return false;
  if (document.exitPointerLock) document.exitPointerLock();
  game.player.setInputLocked(true);
  const el = document.createElement("div"); el.setAttribute("data-gta-wish-survol-panneau", "");
  Object.assign(el.style, { position: "fixed", right: "16px", top: "50%", transform: "translateY(-50%)", width: "250px", maxHeight: "90vh", overflowY: "auto", padding: "12px", borderRadius: "10px",
    background: "rgba(10,14,20,.86)", color: "#fff", font: "13px/1.4 Inter, system-ui, sans-serif", zIndex: "2147482500" });
  for (const n of ["mousedown", "mouseup", "click"]) el.addEventListener(n, (e) => e.stopPropagation());   // ne pas reverrouiller la souris
  const bloc = (titre) => { const t = document.createElement("div"); t.textContent = titre; t.style.margin = "8px 0 4px"; el.appendChild(t); const d = document.createElement("div");
    Object.assign(d.style, { display: "flex", flexWrap: "wrap", gap: "4px" }); el.appendChild(d); return d; };
  const bouton = (parent, texte, action) => { const b = document.createElement("button"); b.type = "button"; b.textContent = texte; b.style.cursor = "pointer";
    b.addEventListener("click", () => { action(); b.blur(); }); parent.appendChild(b); return b; };
  const champ = (parent, nom, valeur) => { const i = document.createElement("input"); i.type = "text"; i.placeholder = nom; i.setAttribute("aria-label", nom); i.value = valeur; i.style.width = "72px"; parent.appendChild(i); return i; };

  const t = enVol ? pos : (game.player.target && game.player.target.position) || { x: 0, z: 0 };
  const c = bloc(`Coordonnées (±${Math.round(limite())} m)`);
  const cx = champ(c, "X", String(Math.round(t.x))), cz = champ(c, "Z", String(Math.round(t.z)));
  const avis = document.createElement("div"); el.appendChild(avis);
  const go = () => { avis.textContent = aller(cx.value, cz.value) ? "" : enVehicule() ? "Descends d'abord du véhicule." : "Coordonnées invalides."; };
  bouton(c, "Aller", go);
  for (const i of [cx, cz]) i.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  const h = bloc("Heure");
  for (const [n, v] of [["Aube", 6], ["Midi", 12], ["Soir", 19], ["Nuit", 23]]) bouton(h, n, () => heure(v));
  const hc = champ(h, "0-24", ""); bouton(h, "Régler", () => heure(hc.value));
  const m = bloc("Météo");
  for (const [type, n] of METEOS) bouton(m, n, () => meteo(type));
  bouton(bloc(""), "Fermer (F8)", fermerPanneau);
  document.body.appendChild(el); panneau = el; return true;
}

function onKey(e, bas) {
  if (bas && !e.repeat && e.code === "F8") { e.preventDefault(); basculerPanneau(); return; }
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
  g.survol = { heli: basculer, tp, aller, heure, meteo, panneau: basculerPanneau, liste, enVol: () => enVol, position: () => ({ ...pos }) };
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
  mesh.position.set(pos.x, Math.max(pos.y - 2.6, s + GARDE_PATINS), pos.z);   // maquette sous le joueur : la caméra le suit et voit l'hélico d'en haut, pas de l'intérieur du rotor
  mesh.rotation.y = cap; mesh.rotation.x = -0.28 * Math.min(1, vh / (VITESSE * 1.5)) * (av >= 0 ? 1 : -1);
  if (rotor) rotor.rotation.y += dt * 40; if (rotorQ) rotorQ.rotation.x += dt * 50;
  game.player.teleport(pos.x, pos.z, pos.y, cap);                                          // la caméra suit le joueur : on l'emmène avec l'hélico
  acc += dt; if (aide && acc > 0.25) {
    acc = 0; const ctx = game.lieux ? game.lieux.at(pos.x, pos.z) : null; const alt = game.terrain.realAltitude ? Math.round(game.terrain.realAltitude(pos.y)) : Math.round(pos.y);
    aide.textContent = `HÉLICO D'ESSAI  ·  ${ctx && ctx.zone ? ctx.zone.n : "Plateau du Vercors"}  ·  altitude ${alt} m (${Math.round(pos.y - s)} m au-dessus du sol)  ·  ${Math.round(vh * 3.6)} km/h\n` +
      "ZQSD/flèches : voler vers la caméra · Espace/C : monter/descendre · Maj : turbo · F6 : lieu suivant · F8 : panneau de test · X ou F7 : se poser";
  }
}

export function dispose() {
  fermerPanneau();
  if (game && enVol) { try { descendre(); } catch { /* le jeu est déjà démonté */ } }
  for (const f of off) f(); off = [];
  if (game && game.survol) delete game.survol;
  if (mesh && mesh.parent) mesh.parent.remove(mesh); mesh = null; rotor = null; rotorQ = null;
  if (aide && aide.parentNode) aide.parentNode.removeChild(aide); aide = null;
  enVol = false; touches = new Set(); idxLieu = -1; acc = 0; game = null;
}
