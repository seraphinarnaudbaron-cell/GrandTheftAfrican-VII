// Ponts du Vercors (Soren ; suite des Issues #331 et #334). Module PUR (aucun Three.js, aucun DOM) : testable sous Node.
// Les tronçons routiers BD TOPO marqués `pont` franchissent un cours d'eau ou un vallon. Elsa les écartait du graphe parce que `getHeightAt` ne
// connaissait que le sol (« la voiture tomberait dans la vallée »). Ici chaque pont reçoit un TABLIER : une droite entre le sol des deux berges,
// que `deckAt(x, z)` renvoie dans l'emprise de la chaussée, comme `bridgeDeckAt` de core.js pour Baie-Nova.
// Format de `bridges` = celui de Baie-Nova (voir claude/elsa.md, `terrain.bridges`) + `route` (index dans les données) et `pts`.

const CELL = 20; // hachage spatial (m) : `deckAt` est appelé par tous les modules à chaque image, il doit rester en O(1)
const NEAR_STREAM = 25; // un pont est « sur un cours d'eau » si un tracé passe à moins de 25 m de son milieu

/** Distance d'un point au segment [a, b] et abscisse réduite t de sa projection (bornée à [0, 1]). */
function toSegment(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
  return { t, d: Math.hypot(x - ax - dx * t, z - az - dz * t) };
}

/** Distance (m) du point au tracé d'eau le plus proche et nom de sa classe ; `Infinity` sans tracé. */
export function nearestStream(cours, x, z) {
  let best = { d: Infinity, c: null };
  for (const c of cours ?? []) for (let i = 0; i + 1 < c.pts.length; i++) {
    const s = toSegment(x, z, c.pts[i][0], c.pts[i][1], c.pts[i + 1][0], c.pts[i + 1][1]);
    if (s.d < best.d) best = { d: s.d, c };
  }
  return best;
}

/**
 * @param {Array} routes  `terrain.real.routes` (repère du jeu)
 * @param {Array} cours   cours d'eau (`eau.json`, `cours`) pour l'appariement ; peut être vide
 * @param {(x:number,z:number)=>number} bareHeight  hauteur du SOL NU (sans tablier)
 * @param {{ carrossable?: (nature:string)=>boolean }} [opts]
 */
export function createBridges(routes, cours, bareHeight, opts = {}) {
  const roadNature = opts.carrossable ?? ((n) => /chaussée|Type autoroutier|Rond-point|empierrée/.test(n));
  const bridges = [], bridgeRoutes = new Set();
  routes.forEach((r, ri) => {
    if (!r.pont || r.pts.length < 2) return;
    // longueur cumulée le long du tracé, pour interpoler le tablier à l'abscisse curviligne
    const cum = [0];
    for (let i = 1; i < r.pts.length; i++) cum.push(cum[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
    const length = cum[cum.length - 1];
    if (length < 1) return;
    const a = r.pts[0], b = r.pts[r.pts.length - 1];
    const deckA = bareHeight(a[0], a[1]), deckB = bareHeight(b[0], b[1]);
    // creux sous le pont : le sol le plus bas le long du tracé (échantillon tous les 1-2 m)
    let low = Infinity, high = -Infinity;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const n = Math.max(1, Math.ceil((cum[i + 1] - cum[i]) / 1.5));
      for (let u = 0; u <= n; u++) { const y = bareHeight(r.pts[i][0] + ((r.pts[i + 1][0] - r.pts[i][0]) * u) / n, r.pts[i][1] + ((r.pts[i + 1][1] - r.pts[i][1]) * u) / n); low = Math.min(low, y); high = Math.max(high, y); }
    }
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ns = nearestStream(cours, mid[0], mid[1]);
    const width = r.largeur > 0 ? Math.min(r.largeur, 20) : /Sentier/.test(r.nature) ? 1.2 : /Chemin/.test(r.nature) ? 3 : /empierrée/.test(r.nature) ? 4 : 5;
    bridges.push({
      edgeId: -1, route: ri, nature: r.nature, carrossable: roadNature(r.nature), river: ns.d <= NEAR_STREAM ? "ruisseau" : null, streamDistance: ns.d,
      a: { x: a[0], z: a[1] }, b: { x: b[0], z: b[1] }, pts: r.pts, cum, width, length, deckA, deckB, deckY: (deckA + deckB) / 2,
      waterY: ns.d <= NEAR_STREAM ? low : null, groundLow: low, groundHigh: high, clearance: (deckA + deckB) / 2 - low,
    });
    bridgeRoutes.add(ri);
  });

  // hachage : chaque case de CELL m garde les (pont, segment) dont l'emprise l'atteint
  const cells = new Map(), key = (i, j) => `${i}:${j}`;
  bridges.forEach((br, bi) => {
    const m = br.width / 2 + 3; // marge : `nearBridge` cherche jusqu'à 2 m au-delà du bord
    for (let s = 0; s + 1 < br.pts.length; s++) {
      const [ax, az] = br.pts[s], [bx, bz] = br.pts[s + 1];
      for (let i = Math.floor((Math.min(ax, bx) - m) / CELL); i <= Math.floor((Math.max(ax, bx) + m) / CELL); i++)
        for (let j = Math.floor((Math.min(az, bz) - m) / CELL); j <= Math.floor((Math.max(az, bz) + m) / CELL); j++) { const k = key(i, j); (cells.get(k) ?? cells.set(k, []).get(k)).push([bi, s]); }
    }
  });

  /** Hauteur (m) du tablier au point (x, z) s'il est sur la chaussée d'un pont, sinon `null`. */
  function deckAt(x, z) {
    const list = cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!list) return null;
    let best = null, bd = Infinity;
    for (const [bi, s] of list) {
      const br = bridges[bi], [ax, az] = br.pts[s], [bx, bz] = br.pts[s + 1], q = toSegment(x, z, ax, az, bx, bz);
      if (q.d > br.width / 2 || q.d >= bd) continue;
      const along = (br.cum[s] + (br.cum[s + 1] - br.cum[s]) * q.t) / br.length; // 0 à la berge a, 1 à la berge b
      bd = q.d; best = br.deckA + (br.deckB - br.deckA) * along;
    }
    return best === null ? null : Math.max(best, bareHeight(x, z)); // là où la berge bombe au-dessus de la droite, on roule sur le sol
  }

  /** Vrai si (x, z) est sur la chaussée d'un pont ou à moins de `margin` m (défaut 1,2 m) de son bord : sert à abaisser l'eau sous le tablier. */
  function nearBridge(x, z, margin = 1.2) {
    for (const [bi, s] of cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) { const br = bridges[bi], q = toSegment(x, z, br.pts[s][0], br.pts[s][1], br.pts[s + 1][0], br.pts[s + 1][1]); if (q.d <= br.width / 2 + margin) return true; }
    return false;
  }

  /** Index du pont dont la chaussée contient (x, z), ou -1. */
  function bridgeIndexAt(x, z) {
    const list = cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    for (const [bi, s] of list ?? []) { const br = bridges[bi], q = toSegment(x, z, br.pts[s][0], br.pts[s][1], br.pts[s + 1][0], br.pts[s + 1][1]); if (q.d <= br.width / 2) return bi; }
    return -1;
  }

  /** Complète les arêtes de pont du graphe (`bridge: true`, posées par `vercors-roads.js`) : `river`, `waterY`, et renseigne `edgeId` du pont. */
  function markGraph(graph) {
    for (const e of graph.edges) {
      if (!e.bridge) continue;
      const bi = bridgeIndexAt((e.ax + e.bx) / 2, (e.az + e.bz) / 2);
      if (bi < 0) continue;
      e.river = bridges[bi].river; e.waterY = bridges[bi].waterY;
      if (bridges[bi].edgeId < 0) bridges[bi].edgeId = e.id;
    }
    return graph;
  }

  return { bridges, bridgeRoutes, deckAt, nearBridge, bridgeIndexAt, markGraph };
}
