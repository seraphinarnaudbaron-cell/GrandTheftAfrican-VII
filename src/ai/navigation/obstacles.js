// Grille spatiale d'obstacles circulaires {x, z, r} pour l'évitement local (Issue #420).
// Sans Three.js ni DOM. La géométrie de « obstacle devant » reprend avoid() de src/ai/pedestrians/index.js (Hugo).

const key = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

export function createObstacleGrid({ cell = 4 } = {}) {
  const cells = new Map();
  let rMax = 0, size = 0;

  /** Remplace tout le contenu. Les entrées non finies ou de rayon nul sont ignorées. */
  function rebuild(list) {
    cells.clear(); rMax = 0; size = 0;
    for (const o of list) {
      if (!o || !Number.isFinite(o.x + o.z + o.r) || o.r <= 0) continue;
      const k = key(Math.floor(o.x / cell), Math.floor(o.z / cell)); // une seule case : le centre
      const c = cells.get(k);
      if (c) c.push(o); else cells.set(k, [o]);
      if (o.r > rMax) rMax = o.r;
      size++;
    }
  }

  /**
   * Obstacle le plus proche devant (px, pz) dans la direction unitaire (hx, hz), ou null.
   * out reçoit { obstacle, ahead, lat, need, side } ; lat > 0 : obstacle à droite.
   */
  function findBlocking(px, pz, hx, hz, { lookAhead = 2.2, margin = 0.6, behind = 0.2 } = {}, out = {}) {
    if (!size) return null;
    const reach = rMax + Math.max(lookAhead, behind) + margin; // borne la distance au centre
    const x0 = Math.floor((px - reach) / cell), x1 = Math.floor((px + reach) / cell);
    const z0 = Math.floor((pz - reach) / cell), z1 = Math.floor((pz + reach) / cell);
    let best = null, bestAhead = Infinity, bestLat = 0;
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const c = cells.get(key(cx, cz));
      if (!c) continue;
      for (const o of c) {
        const rx = o.x - px, rz = o.z - pz, ahead = rx * hx + rz * hz;
        if (ahead < -behind || ahead > o.r + lookAhead || ahead >= bestAhead) continue;
        const lat = rx * hz - rz * hx;
        if (Math.abs(lat) > o.r + margin) continue;
        best = o; bestAhead = ahead; bestLat = lat;
      }
    }
    if (!best) return null;
    out.obstacle = best; out.ahead = bestAhead; out.lat = bestLat;
    out.need = best.r + margin - Math.abs(bestLat);
    out.side = bestLat > 0 ? -1 : 1;
    return out;
  }

  return { rebuild, findBlocking, get size() { return size; } };
}
