// Détails de façade du Vercors : volets, encadrements de pierre, soubassement, chaînes d'angle, bardage (Yan, #535).
// Contrat de Walter (#535) : fonction PURE, sans Three.js ni world/city ; boîtes { cx, cy, cz, sx, sy, sz, yaw, color }
// (sx le long du mur, sz vers l'extérieur). Alignement : étage = facadeSpec(b).floorH depuis le point bas, colonnes de 4 m
// depuis le premier point du périmètre ; les fenêtres viennent de windowRects (patterns.js).
import { facadeSpec } from "../vercors-facade.js";
import { balconiesFor } from "../vercors-balconies.js";
import { shopfrontFor, inPolygon } from "../vercors-shops.js";
import { windowRects, CELL } from "../patterns.js";
import { mulberry32, hashSeed, pick } from "../rng.js";

export const SHARE = 0.25;          // part des bâtiments éligibles qui reçoivent des détails (réglée pour le budget)
export const MAX_BOXES = 24;        // par bâtiment
export const ROAD_DIST = 20;        // seules les façades proches d'une route sont détaillées (m)
const COL = 4;                      // largeur d'une case de motif (m)
const SHUTTERS = [[0.05, 0.12, 0.3], [0.2, 0.09, 0.04], [0.07, 0.18, 0.11]]; // bleu, brun, vert (RVB linéaire)
const STONE = [0.42, 0.39, 0.33], PLINTH = [0.24, 0.22, 0.19], WOOD = [0.22, 0.11, 0.045];
const USAGES = new Set(["Résidentiel", "Indifférencié", "Commercial et services"]);
const SHUTTERED = new Set(["punched", "narrow", "brick"]);

const segDist = (x, z, p, q) => {
  const dx = q[0] - p[0], dz = q[1] - p[1], l = dx * dx + dz * dz;
  const t = l ? Math.min(1, Math.max(0, ((x - p[0]) * dx + (z - p[1]) * dz) / l)) : 0;
  return Math.hypot(x - p[0] - t * dx, z - p[1] - t * dz);
};
const signedArea = (p) => p.reduce((a, [x, z], i) => a + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * z, 0) / 2;

export function detailsFor(b, { groundAt, segments: all = [], close = [] }) {
  const none = { style: null, boxes: [] };
  const pts = b?.pts, h = Math.min(Number(b?.h) || 0, 40);
  if (!pts || pts.length < 3 || !USAGES.has(b.usage) || h < 3) return none;
  const rng = mulberry32(hashSeed(Math.round(pts[0][0] * 10), Math.round(pts[0][1] * 10), "vercors-details"));
  if (rng() >= SHARE) return none;
  const color = pick(rng, SHUTTERS), cladding = rng() < 0.4;
  // Routes utiles seulement (à moins de 100 m ; les fonctions de Walter plafonnent à 60 et 80 m) : évite de balayer toute la carte.
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  const x0 = Math.min(...xs) - 100, x1 = Math.max(...xs) + 100, z0 = Math.min(...zs) - 100, z1 = Math.max(...zs) + 100;
  const segments = all.filter(([p, q]) => Math.max(p[0], q[0]) >= x0 && Math.min(p[0], q[0]) <= x1 && Math.max(p[1], q[1]) >= z0 && Math.min(p[1], q[1]) <= z1);
  const { id, floorH } = facadeSpec(b);
  const n = pts.length, sgn = signedArea(pts) >= 0 ? 1 : -1;
  const ys = pts.map(([x, z]) => groundAt(x, z)), yMin = Math.min(...ys), top = Math.max(...ys) + h;

  // Une seule façade : l'arête libre (>= 4 m) la plus proche d'une route.
  let best = null, per = 0;
  for (let i = 0; i < n; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % n], len = Math.hypot(x2 - x1, z2 - z1), start = per; per += len;
    if (len < 4) continue;
    const tx = (x2 - x1) / len, tz = (z2 - z1) / len, nx = sgn * tz, nz = -sgn * tx, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    const blocked = [-0.4, 0, 0.4].some((k) => {
      const x = mx + tx * len * k + nx * 0.8, z = mz + tz * len * k + nz * 0.8;
      return inPolygon(x, z, pts) || close.some((o) => o !== b && inPolygon(x, z, o.pts));
    });
    if (blocked) continue;
    let road = Infinity;
    for (const [p, q] of segments) road = Math.min(road, segDist(mx, mz, p, q));
    if (road <= ROAD_DIST && (!best || road < best.road)) best = { x1, z1, len, start, tx, tz, nx, nz, road };
  }
  if (!best) return none;
  const e = best, yaw = Math.atan2(e.nx, e.nz);

  // Emprises déjà prises sur ce mur (balcons et devanture de Walter), en coordonnées (u, y).
  const rect = (o) => ({ u: (o.cx - e.x1) * e.tx + (o.cz - e.z1) * e.tz, d: (o.cx - e.x1) * e.nx + (o.cz - e.z1) * e.nz, y: o.cy, w: o.sx, h: o.sy });
  const shop = shopfrontFor(b, { groundAt, segments, others: close });
  const theirs = [...balconiesFor(b, { groundAt, segments, close }).boxes, ...(shop ? [...shop.solids, ...shop.glass] : [])];
  if (shop?.sign) theirs.push({ cx: shop.sign.x, cy: shop.sign.y, cz: shop.sign.z, sx: shop.sign.w + 0.12, sy: shop.sign.h + 0.12 });
  const taken = theirs.map(rect).filter((r) => r.d > -0.3 && r.d < 1.5);
  const hits = (u, y, w, hh) => taken.some((r) => Math.abs(u - r.u) < (w + r.w) / 2 && Math.abs(y - r.y) < (hh + r.h) / 2);

  const boxes = [];
  const put = (u, y, d, sx, sy, sz, c) => boxes.push({ cx: e.x1 + e.tx * u + e.nx * d, cy: y, cz: e.z1 + e.tz * u + e.nz * d, sx, sy, sz, yaw, color: c });
  // Groupe : tout ou rien (jamais un volet sans son pendant).
  const group = (parts) => {
    if (boxes.length + parts.length > MAX_BOXES || parts.some(([u, y, , w, hh]) => hits(u, y, w, hh))) return;
    for (const p of parts) put(...p);
  };

  // Soubassement en pierre, par tronçons de 4 m (un tronçon devant une devanture est omis).
  const bays = Math.ceil(e.len / COL), bw = e.len / bays;
  for (let k = 0; k < bays; k++) {
    const u = bw * (k + 0.5);
    const g = [-0.5, 0, 0.5].map((s) => groundAt(e.x1 + e.tx * (u + bw * s), e.z1 + e.tz * (u + bw * s)));
    const lo = Math.min(...g) - 0.2, hi = Math.max(...g) + 0.55;
    group([[u, (lo + hi) / 2, 0.04, bw, hi - lo, 0.08, PLINTH]]);
  }
  const plinthTop = boxes.length ? Math.max(...boxes.map((o) => o.cy + o.sy / 2)) : -Infinity;

  // Chaînes d'angle (murs en pierre ou meulière) ; bardage bois sous l'égout.
  if (/^[12]/.test(String(b.murs ?? "").trim())) {
    for (const u of [0.18, e.len - 0.18]) group([[u, (yMin + top) / 2, 0.05, 0.36, top - yMin, 0.1, STONE]]);
  }
  const rowTop = yMin + Math.floor((top - yMin) / floorH) * floorH; // plafond de la dernière rangée entière
  const cladLow = cladding && top - rowTop >= 0.5 ? rowTop + 0.05 : Infinity;
  if (cladLow < top) group([[e.len / 2, (cladLow + top) / 2, 0.07, e.len - 0.8, top - cladLow, 0.04, WOOD]]);

  // Fenêtres : encadrement (linteau + appui) ou volets, sur les motifs à fenêtres séparées.
  if (SHUTTERED.has(id)) {
    const wins = windowRects(id).sort((p, q) => p[0] - q[0]);
    const framed = id === "narrow"; // pierre : encadrements ; sinon volets
    for (let row = 0; yMin + (row + 1) * floorH <= top + 1e-6; row++) {
      for (let c = Math.floor(e.start / COL); c * COL < e.start + e.len; c++) {
        wins.forEach(([px, py, pw, ph]) => {
          const w = (pw / CELL) * COL, hh = (ph / CELL) * floorH;
          const u = c * COL + ((px + pw / 2) / CELL) * COL - e.start;
          const low = yMin + row * floorH + (py / CELL) * floorH, y = low + hh / 2;
          const margin = (Math.min(px, CELL - px - pw) / CELL) * COL;
          const sw = Math.min(w / 2, margin, 0.7);
          const half = framed ? w / 2 + 0.12 : w / 2 + sw;
          if (u - half < 0.4 || u + half > e.len - 0.4) return;
          if (low < Math.max(plinthTop, groundAt(e.x1 + e.tx * u, e.z1 + e.tz * u) + 0.3)) return;
          if (framed) group([
            [u, low + hh + 0.07, 0.05, w + 0.24, 0.14, 0.1, STONE],
            [u, low - 0.05, 0.07, w + 0.2, 0.1, 0.14, STONE],
          ]);
          else group([-1, 1].map((s) => [u + s * (w + sw) / 2, y, 0.04, sw, hh, 0.06, color]));
        });
      }
    }
  }
  return boxes.length ? { style: id, boxes } : none;
}
