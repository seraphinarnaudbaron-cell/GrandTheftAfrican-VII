// Grande carte (Il) : touche M pour ouvrir et fermer. Carte nord en haut, noms des lieux, position du joueur.
// Ne met pas le jeu en pause. Module facultatif : sans terrain, la touche ne fait rien.
import { renderMapImage } from "../../world/terrain/minimap.js";
import { dessinerCarte } from "./index.js";

const TAILLE = 900;   // px de l'image (mise à l'échelle de l'écran en CSS)

/** Angle d'une flèche dessinée vers le haut, pour un cap dont l'avant est (sin h, cos h) en (x, z). */
export const angleFleche = (heading) => Math.PI - (heading || 0);

/** Position en pixels du point (x, z) sur la carte. */
export const enPixels = (x, z, b, taille = TAILLE) => ({
  x: (x - b.minX) / (b.maxX - b.minX) * taille,
  y: (z - b.minZ) / (b.maxZ - b.minZ) * taille,
});

let game, doc, racine, canvas, fond, onKey, ouverte = false;

export function init(g, opts = {}) {
  game = g; doc = opts.doc || globalThis.document; ouverte = false; fond = null;
  if (!doc) return api;
  racine = doc.createElement("div");
  racine.style.cssText = "position:fixed;inset:0;z-index:1000;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.7)";
  canvas = doc.createElement("canvas");
  canvas.width = canvas.height = TAILLE;
  canvas.style.cssText = "width:92vmin;height:92vmin;border:2px solid #ccc;border-radius:8px";
  racine.appendChild(canvas); doc.body.appendChild(racine);
  onKey = (e) => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    // e.key : la touche marquée M, en AZERTY comme en QWERTY.
    if (String(e.key).toLowerCase() === "m") basculer(); else if (ouverte && e.key === "Escape") fermer();
  };
  doc.addEventListener("keydown", onKey);
  return api;
}

const enPause = () => !!(game && game.state && game.state.get && game.state.get("paused"));

export function ouvrir() {
  const t = game && game.terrain;
  if (!racine || !t || !t.bounds || enPause()) return false;
  if (!fond) {                                  // le fond est calculé une seule fois, à la première ouverture
    const img = renderMapImage(t, { size: TAILLE, region: t.bounds });
    fond = canvas.getContext("2d").createImageData(TAILLE, TAILLE);
    fond.data.set(img.data);
  }
  ouverte = true; racine.style.display = "flex"; dessiner();
  return true;
}
export function fermer() { ouverte = false; if (racine) racine.style.display = "none"; }
export function basculer() { if (ouverte) fermer(); else ouvrir(); }

function dessiner() {
  const ctx = canvas.getContext("2d"), b = game.terrain.bounds, p = game.player;
  ctx.putImageData(fond, 0, 0);
  dessinerCarte(ctx, game.lieux ? game.lieux.list() : [], { bounds: b, width: TAILLE, height: TAILLE });
  if (!p || !p.position) return;
  const q = enPixels(p.position.x, p.position.z, b);
  ctx.save();
  ctx.translate(q.x, q.y); ctx.rotate(angleFleche(p.heading));
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9); ctx.closePath();
  ctx.fillStyle = "#ffd23f"; ctx.strokeStyle = "#000"; ctx.lineWidth = 2.5; ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function update() {
  if (!ouverte) return;
  if (enPause()) fermer(); else dessiner();
}

export function dispose() {
  fermer();
  if (doc && onKey) doc.removeEventListener("keydown", onKey);
  if (racine) racine.remove();
  racine = canvas = fond = onKey = null;
}

export const api = { ouvrir, fermer, basculer, get ouverte() { return ouverte; } };
