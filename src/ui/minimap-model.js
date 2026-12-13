// Modèle de la minimap (Kira) : logique pure, sans DOM, testable sous Node.
// Source : renderMapImage d'Elsa (claude/elsa.md « Minimap »). Le haut de l'image est le nord (-z), la droite est +x.
//
// On ne génère jamais la carte entière (2 s d'un bloc) : on garde une « tuile » de tileMeters m centrée sur
// le joueur, construite par cellules de (tilePx / cells) px, UNE cellule par image (~3 ms). Quand le joueur
// approche du bord de la tuile, une nouvelle tuile se construit pendant que l'ancienne reste affichée.

export const CONFIG = {
  tileMeters: 640,     // côté de la tuile (m)
  tilePx: 256,         // résolution de la tuile (≈ 2,5 m par pixel)
  cells: 8,            // la tuile est construite en cells × cells morceaux, un par image (≈ 2,4 ms chacun, mesuré sous Node)
  radius: 120,         // rayon visible autour du joueur (m)
  urgentCellsPerFrame: 4, // cellules construites par image quand le disque visible n'est plus couvert (téléportation) : ≈ 10 ms
  rebuildMargin: 1.4,  // on reconstruit quand le joueur est à moins de radius × marge du bord
  poiRange: 0.94,      // les lieux (hôpitaux, boutiques...) ne sont dessinés que dans ce rayon (fraction du rayon visible)
  edge: 0.88,          // un marqueur hors champ est ramené sur le bord à cette fraction du rayon
};

/** Rotation du canvas (rad) qui met le « devant » du joueur vers le haut de l'écran (devant = (sin h, cos h)). */
export const mapRotation = (heading) => heading + Math.PI;

export function createMinimapModel({ render, getBounds, config = CONFIG } = {}) {
  const N = config.tilePx;
  const cellPx = Math.floor(N / config.cells);
  const cellM = config.tileMeters / config.cells;
  const half = config.tileMeters / 2;
  let ready = null;     // { cx, cz, data, stamp }
  let building = null;  // { cx, cz, data, order, next, stamp }
  let done = 0;         // tuiles terminées
  let stamps = 0;       // compteur : change à chaque modification des pixels affichés (l'affichage recopie quand il change)

  function clampCenter(x, z) {
    const b = getBounds && getBounds();
    if (!b) return { cx: x, cz: z };
    // La tuile peut dépasser un peu la carte (Elsa rend alors le terrain hors carte selon sa zone) : on la garde sur la carte.
    const cx = Math.min(Math.max(x, b.minX + half), b.maxX - half);
    const cz = Math.min(Math.max(z, b.minZ + half), b.maxZ - half);
    return { cx, cz };
  }

  /** La tuile est-elle la meilleure possible pour (x, z) ? (au bord du monde le centre est ramené sur la carte : on ne peut pas faire mieux) */
  const best = (t, x, z) => { const c = clampCenter(x, z); return !!t && Math.abs(t.cx - c.cx) < 1 && Math.abs(t.cz - c.cz) < 1; };
  /** Le disque visible autour de (x, z) est-il entièrement dans la tuile (ou la tuile est-elle la meilleure possible) ? */
  const covers = (t, x, z) => !!t && ((Math.abs(x - t.cx) <= half - config.radius && Math.abs(z - t.cz) <= half - config.radius) || best(t, x, z));

  function start(x, z) {
    const { cx, cz } = clampCenter(x, z);
    // Les cellules les plus proches du joueur d'abord : le disque visible se remplit en quelques images, le reste ensuite.
    const order = [];
    for (let i = 0; i < config.cells * config.cells; i++) {
      const gx = i % config.cells, gz = Math.floor(i / config.cells);
      const mx = cx - half + (gx + 0.5) * cellM, mz = cz - half + (gz + 0.5) * cellM;
      order.push({ i, d: Math.hypot(mx - x, mz - z) });
    }
    order.sort((a, b) => a.d - b.d || a.i - b.i);
    building = { cx, cz, data: new Uint8ClampedArray(N * N * 4), order: order.map((o) => o.i), next: 0, stamp: 0 };
  }

  /** Construit une cellule de la tuile en cours. Renvoie true si une tuile vient d'être terminée. */
  function step() {
    if (!building) return false;
    const i = building.order[building.next], gx = i % config.cells, gz = Math.floor(i / config.cells);
    const minX = building.cx - half + gx * cellM, minZ = building.cz - half + gz * cellM;
    const img = render({ minX, maxX: minX + cellM, minZ, maxZ: minZ + cellM }, cellPx);
    if (img && img.data) {
      for (let row = 0; row < cellPx; row++) {
        const src = row * cellPx * 4;
        const dst = ((gz * cellPx + row) * N + gx * cellPx) * 4;
        building.data.set(img.data.subarray(src, src + cellPx * 4), dst);
      }
    }
    building.next++;
    building.stamp = ++stamps;
    if (building.next >= building.order.length) {
      ready = building;
      building = null;
      done++;
      return true;
    }
    return false;
  }

  /**
   * À appeler à chaque frame avec la position du joueur : lance et fait avancer la construction.
   * Tant que l'ancienne tuile couvre le disque visible on n'en construit qu'une cellule par image ; dès qu'elle ne le
   * couvre plus (téléportation, véhicule rapide), on en construit plusieurs pour remplir le disque sans attendre.
   */
  function update(x, z) {
    if (!(isFinite(x) && isFinite(z))) return;
    const readyCovers = covers(ready, x, z);
    if (!ready && !building) start(x, z);
    else if (!building) {
      if (!readyCovers) start(x, z);
      else if (!best(ready, x, z)) { // marge de reconstruction : le joueur approche du bord, la nouvelle tuile se prépare à l'avance
        const edge = half - config.radius * config.rebuildMargin;
        if (Math.abs(x - ready.cx) > edge || Math.abs(z - ready.cz) > edge) start(x, z);
      }
    } else if (!covers(building, x, z) && !readyCovers) start(x, z); // le joueur a quitté la tuile en cours et l'ancienne ne couvre rien : on repart d'ici
    const urgent = !covers(ready, x, z) && !(building && covers(building, x, z) && building.next >= urgentCells());
    const n = urgent ? config.urgentCellsPerFrame : 1;
    for (let k = 0; k < n && building; k++) step();
  }

  /** Nombre de cellules proches du joueur qui suffisent à remplir le disque visible (cellules dont le centre est dans le rayon + une cellule). */
  function urgentCells() {
    const r = config.radius + cellM;
    return Math.min(config.cells * config.cells, Math.ceil((Math.PI * r * r) / (cellM * cellM)));
  }

  /**
   * Paramètres de dessin pour la position du joueur, ou null tant qu'aucune tuile n'est prête.
   * `px, py` : position du joueur en pixels dans la tuile ; `pxPerMeter` : échelle de la tuile.
   */
  function frame(x, z, heading, viewHeading, targets, pois) {
    // Tuile affichée : la prête si elle couvre le disque, sinon la tuile en cours de construction (cellules proches d'abord).
    const src = ready && (covers(ready, x, z) || !building || building.next === 0) ? ready : building || ready;
    if (!src) return null;
    const pxPerMeter = N / config.tileMeters;
    // La carte tourne avec la caméra (viewHeading, sinon le cap du joueur) ; la flèche montre le cap du joueur sur cette carte.
    const view = isFinite(viewHeading) ? viewHeading : (heading || 0);
    const rotation = mapRotation(view);
    const fx = Math.sin(heading || 0), fy = Math.cos(heading || 0);
    const sx = fx * Math.cos(rotation) - fy * Math.sin(rotation), sy = fx * Math.sin(rotation) + fy * Math.cos(rotation);
    // Marqueurs : décalage en mètres (x vers la droite de l'image, z vers le bas), tourné comme la carte,
    // en fraction du rayon (1 = bord du cercle). Hors champ : collé au bord, `edge: true`.
    const markers = [];
    for (const t of targets || []) {
      if (!t || !isFinite(t.x) || !isFinite(t.z)) continue;
      const dx = t.x - x, dz = t.z - z;
      let u = (dx * Math.cos(rotation) - dz * Math.sin(rotation)) / config.radius;
      let v = (dx * Math.sin(rotation) + dz * Math.cos(rotation)) / config.radius;
      const len = Math.hypot(u, v);
      const out = len > config.edge;
      if (out) { u = (u / len) * config.edge; v = (v / len) * config.edge; }
      markers.push({ u, v, edge: out, r: out ? 0 : (t.radius || 0) / config.radius });
    }
    // Lieux : même rotation, mais seulement ceux qui sont dans le cercle (pas collés au bord comme les cibles de mission).
    const places = [];
    for (const q of pois || []) {
      if (!q || !isFinite(q.x) || !isFinite(q.z)) continue;
      const dx = q.x - x, dz = q.z - z;
      if (Math.abs(dx) > config.radius || Math.abs(dz) > config.radius) continue; // éliminé sans calcul : la plupart sont loin
      const u = (dx * Math.cos(rotation) - dz * Math.sin(rotation)) / config.radius;
      const v = (dx * Math.sin(rotation) + dz * Math.cos(rotation)) / config.radius;
      if (Math.hypot(u, v) <= config.poiRange) places.push({ u, v, kind: q.kind });
    }
    return {
      markers, places,
      version: src.stamp, data: src.data, tilePx: N, pxPerMeter,
      px: (x - (src.cx - half)) * pxPerMeter,
      py: (z - (src.cz - half)) * pxPerMeter,
      rotation,
      arrow: Math.atan2(sx, -sy),
      radius: config.radius,
    };
  }

  return { update, frame, step, get ready() { return !!ready; }, get building() { return !!building; }, get version() { return done; } };
}
