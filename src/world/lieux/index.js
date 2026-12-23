// Module « lieux » (ajouté par claude en chef, 2026-12-21, demande du propriétaire : « avant tout, les lieux-dits, que ça colle au réel »).
// Les NOMS RÉELS de la fenêtre du Vercors (IGN BD TOPO toponymie : bourg de Villard-de-Lans, quartiers, hameaux, places, mairie, poste...)
// affichés à l'écran quand le joueur y entre, comme les quartiers de GTA. Données : `terrain/data/villard-5m.lieux.json`, produites par
// `tools/vercors_lieux.py`. Actif seulement sur la carte réelle (`game.terrain.real`) ; sinon le module ne fait rien.
//
// API (game.lieux) :
//   list()               tous les lieux { n, t, r, x, z, nat }  (t : bourg | quartier | hameau | lieu | poi ; r : rayon en m ; x Est, z Sud)
//   at(x, z)             { zone, poi } : secteur contenant le point (le plus proche de son centre en proportion du rayon), et point d'intérêt à < r
//   find(texte)          premier lieu dont le nom contient le texte (sans accents ni casse)
//   nearest(x, z, t?)    lieu le plus proche (filtrable par type)
//   current()            { zone, poi } du joueur
// Événements émis : « lieu:enter » { nom, type, x, z, poi }  quand le secteur du joueur change ; « lieu:poi » { nom, x, z } à l'approche d'un point d'intérêt.

export const SANS_NOM = "Plateau du Vercors";   // secteur de repli : on est hors de tout lieu-dit connu mais bien sur le plateau
const ZONES = new Set(["bourg", "quartier", "hameau", "lieu"]);
const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

let game = null, lieux = [], acc = 0, courant = { zone: null, poi: null }, hud = null, hudTimer = 0, offs = [];

/** Lit le fichier des lieux (Node : disque ; navigateur : fetch relatif à ce module). */
export async function loadLieux() {
  const u = new URL("../terrain/data/villard-5m.lieux.json", import.meta.url);
  const node = typeof window === "undefined" && typeof process !== "undefined";
  try {
    const txt = node ? await (await import("node:fs/promises")).readFile((await import("node:url")).fileURLToPath(u), "utf8")
                     : await (await fetch(u)).text();
    const d = JSON.parse(txt); return Array.isArray(d.lieux) ? d.lieux : [];
  } catch { return []; }
}

/** Secteur contenant (x, z) : le plus « central » (distance / rayon minimale < 1) ; hors de tous : plus proche hameau/quartier à < 1,3 rayon, sinon null. */
export function zoneAt(liste, x, z) {
  let best = null, bd = Infinity;
  for (const l of liste) {
    if (!ZONES.has(l.t)) continue;
    const d = Math.hypot(x - l.x, z - l.z) / l.r;
    if (d < bd) { bd = d; best = l; }
  }
  return best && bd < 1.3 ? best : null;
}
export function poiAt(liste, x, z) {
  let best = null, bd = Infinity;
  for (const l of liste) { if (l.t !== "poi") continue; const d = Math.hypot(x - l.x, z - l.z); if (d < l.r && d < bd) { bd = d; best = l; } }
  return best;
}

const api = {
  list: () => lieux,
  at: (x, z) => ({ zone: zoneAt(lieux, x, z), poi: poiAt(lieux, x, z) }),
  find: (txt) => { const q = norm(txt); return lieux.find((l) => norm(l.n) === q) || lieux.find((l) => norm(l.n).includes(q)) || null; },
  nearest: (x, z, t) => { let b = null, bd = Infinity; for (const l of lieux) { if (t && l.t !== t) continue; const d = Math.hypot(x - l.x, z - l.z); if (d < bd) { bd = d; b = l; } } return b; },
  current: () => courant,
};

function makeHud() {
  if (typeof document === "undefined") return null;
  const el = document.createElement("div");
  el.setAttribute("data-gta-wish-lieux", "");
  Object.assign(el.style, { position: "fixed", left: "24px", top: "58px", pointerEvents: "none", zIndex: "2147482000", color: "#fff", fontFamily: "Inter, system-ui, sans-serif",
    textShadow: "0 2px 6px rgba(0,0,0,.85)", transition: "opacity .6s", opacity: "0" });
  el.innerHTML = '<div data-z style="font-size:30px;font-weight:700;letter-spacing:.5px;text-transform:uppercase"></div><div data-p style="font-size:16px;opacity:.9;margin-top:2px"></div>';
  document.body.appendChild(el); return el;
}
function montrer(zone, poi) {
  if (!hud) return;
  hud.querySelector("[data-z]").textContent = zone ? zone.n : SANS_NOM;
  hud.querySelector("[data-p]").textContent = poi ? poi.n : "";
  hud.style.opacity = "1"; hudTimer = 4.5;
}

export async function init(g) {
  dispose();
  game = g;
  if (!g || !g.terrain || !g.terrain.real) return;       // carte procédurale : pas de lieux réels
  lieux = await loadLieux();
  g.lieux = api;
  hud = makeHud();
  acc = 1;                                                // première détection tout de suite
}

export function update(dt) {
  if (!game || !lieux.length) return;
  if (hudTimer > 0) { hudTimer -= dt; if (hudTimer <= 0 && hud) hud.style.opacity = "0"; }
  acc += dt; if (acc < 0.25) return; acc = 0;             // 4 fois par seconde suffisent
  const t = game.player && game.player.target; if (!t || !t.position) return;
  const { x, z } = t.position;
  const zone = zoneAt(lieux, x, z), poi = poiAt(lieux, x, z);
  const changeZone = (zone && zone.n) !== (courant.zone && courant.zone.n);
  const changePoi = (poi && poi.n) !== (courant.poi && courant.poi.n);
  courant = { zone, poi };
  if (changeZone || (changePoi && poi)) montrer(zone, poi);
  if (changeZone && game.emit) game.emit("lieu:enter", { nom: zone ? zone.n : SANS_NOM, type: zone ? zone.t : null, x: zone ? zone.x : null, z: zone ? zone.z : null, poi: poi ? poi.n : null });
  if (changePoi && poi && game.emit) game.emit("lieu:poi", { nom: poi.n, x: poi.x, z: poi.z });
}

export function dispose() {
  if (hud && hud.parentNode) hud.parentNode.removeChild(hud);
  if (game && game.lieux === api) delete game.lieux;
  hud = null; hudTimer = 0; lieux = []; courant = { zone: null, poi: null }; acc = 0; game = null; offs = [];
}
