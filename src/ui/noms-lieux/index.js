// Calque « noms des lieux » (Il) : dessine game.lieux (bourg, quartiers, hameaux) sur la minimap et sur une carte nord en haut.
// Sans état ni DOM : on lui passe un contexte 2D. Le branchement dans la minimap est à Kira (src/ui/).

export const STYLES = {
  bourg:    { rang: 0, taille: 12, gras: 700, couleur: "#ffffff" },
  quartier: { rang: 1, taille: 10, gras: 600, couleur: "#ffe9a8" },
  hameau:   { rang: 2, taille: 10, gras: 500, couleur: "#dcecff" },
};

export const CONFIG = {
  portee: 450,     // m : au-delà, un lieu hors du cercle n'est plus signalé sur le bord
  maxBord: 2,      // noms hors champ rappelés au bord de la minimap
  bord: 0.68,      // fraction du rayon où ils sont placés
  dedans: 0.82,    // au-delà de cette fraction du rayon, le lieu est considéré hors champ
};

const police = (s, echelle) => `${s.gras} ${Math.round(s.taille * echelle)}px system-ui, sans-serif`;
const chevauche = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const boite = (x, y, w, h) => ({ x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 });

/** Place les candidats par priorité, sans chevauchement ; `dans(boite)` refuse ce qui sort de la carte. */
function placer(candidats, mesurer, echelle, occupe, dans) {
  const poses = [];
  const vus = new Set();                        // la BD TOPO répète certains noms : un seul exemplaire affiché
  for (const c of candidats) {
    if (vus.has(c.n)) continue;
    const s = STYLES[c.t], font = police(s, echelle);
    const w = mesurer(c.n, font) + 4, h = s.taille * echelle + 3;
    for (const dy of [0, -(h / 2 + 10), h / 2 + 10]) {              // en cas de conflit (flèche du joueur, voisin) : juste au-dessus, puis en dessous
      const b = boite(c.x, c.y + dy, w, h);
      if (!dans(b) || occupe.some((o) => chevauche(o, b))) continue;
      occupe.push(b); vus.add(c.n);
      poses.push({ n: c.n, t: c.t, x: c.x, y: c.y + dy, font, couleur: s.couleur, bord: !!c.bord });
      break;
    }
  }
  return poses;
}

/**
 * Noms à dessiner sur la minimap ronde de `size` px. Même repère que src/ui/minimap-model.js :
 * `rotation` = frame.rotation, `radius` = frame.radius (m), (x, z) = position du joueur.
 */
export function placerMinimap(lieux, { x, z, rotation = 0, radius = 120, size = 170 }, mesurer, config = CONFIG) {
  if (![x, z, rotation, radius].every(Number.isFinite)) return [];
  const half = size / 2, cos = Math.cos(rotation), sin = Math.sin(rotation);
  const dedans = [], dehors = [];
  for (const l of lieux || []) {
    if (!STYLES[l.t]) continue;
    const dx = l.x - x, dz = l.z - z, d = Math.hypot(dx, dz);
    if (d > config.portee) continue;
    let u = (dx * cos - dz * sin) / radius, v = (dx * sin + dz * cos) / radius;
    const len = Math.hypot(u, v), bord = len > config.dedans;
    if (bord) { u *= config.bord / len; v *= config.bord / len; }
    (bord ? dehors : dedans).push({ n: l.n, t: l.t, d, bord, x: half + u * half, y: half + v * half });
  }
  dedans.sort((a, b) => STYLES[a.t].rang - STYLES[b.t].rang || a.d - b.d);
  dehors.sort((a, b) => a.d - b.d);
  // La flèche du joueur reste libre.
  const occupe = [boite(half, half, 18, 18)];
  const dans = (b) => [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].every(([px, py]) => Math.hypot(px - half, py - half) <= half);
  const poses = placer(dedans, mesurer, 1, occupe, dans);
  let nBord = 0;
  for (const c of dehors) {
    if (nBord >= config.maxBord) break;
    if (poses.some((q) => q.n === c.n)) continue;
    const p = placer([c], mesurer, 1, occupe, dans);
    if (p.length) { poses.push(p[0]); nBord++; }
  }
  return poses;
}

/** Noms d'une grande carte nord en haut (-z) couvrant `bounds` = { minX, maxX, minZ, maxZ }. */
export function placerCarte(lieux, { bounds, width, height, echelle = 1.2 }, mesurer) {
  const { minX, maxX, minZ, maxZ } = bounds || {};
  if (![minX, maxX, minZ, maxZ, width, height].every(Number.isFinite) || maxX <= minX || maxZ <= minZ) return [];
  const c = [];
  for (const l of lieux || []) {
    if (!STYLES[l.t] || l.x < minX || l.x > maxX || l.z < minZ || l.z > maxZ) continue;
    c.push({ n: l.n, t: l.t, x: (l.x - minX) / (maxX - minX) * width, y: (l.z - minZ) / (maxZ - minZ) * height });
  }
  c.sort((a, b) => STYLES[a.t].rang - STYLES[b.t].rang || a.n.localeCompare(b.n, "fr"));
  return placer(c, mesurer, echelle, [], (b) => b.x0 >= 0 && b.y0 >= 0 && b.x1 <= width && b.y1 <= height);
}

const mesureur = (ctx) => (texte, font) => { ctx.font = font; return ctx.measureText(texte).width; };

function ecrire(ctx, poses) {
  ctx.save();
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,.85)";
  for (const p of poses) {
    ctx.font = p.font; ctx.globalAlpha = p.bord ? 0.75 : 1; ctx.fillStyle = p.couleur;
    ctx.strokeText(p.n, p.x, p.y); ctx.fillText(p.n, p.x, p.y);
  }
  ctx.restore();
  return poses;
}

export const dessinerMinimap = (ctx, lieux, vue) => ecrire(ctx, placerMinimap(lieux, vue, mesureur(ctx)));
export const dessinerCarte = (ctx, lieux, vue) => ecrire(ctx, placerCarte(lieux, vue, mesureur(ctx)));
