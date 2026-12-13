// Profileur léger : temps passé par module et par phase (fixedUpdate / update / lateUpdate).
// Sert à repérer qui ralentit le jeu quand 20 modules tournent ensemble.
//   game.perf.report()  -> tableau trié par coût décroissant [{ key, avgMs, maxMs, lastMs }]
//   game.perf.print()   -> console.table du rapport (ou window.__game.perf.print() en console)

export class Profiler {
  constructor({ smoothing = 0.1, maxDecay = 0.995 } = {}) {
    this.enabled = true;
    this.smoothing = smoothing;
    this.maxDecay = maxDecay;
    this._stats = new Map(); // clé -> { avg, max, last }
  }

  record(key, ms) {
    let s = this._stats.get(key);
    if (!s) this._stats.set(key, (s = { avg: ms, max: ms, last: ms }));
    s.last = ms;
    s.avg += (ms - s.avg) * this.smoothing;
    s.max = Math.max(ms, s.max * this.maxDecay); // le max "oublie" lentement les vieux pics
  }

  get(key) {
    const s = this._stats.get(key);
    return s ? { key, avgMs: s.avg, maxMs: s.max, lastMs: s.last } : null;
  }

  report() {
    return [...this._stats.entries()]
      .map(([key, s]) => ({ key, avgMs: +s.avg.toFixed(3), maxMs: +s.max.toFixed(3), lastMs: +s.last.toFixed(3) }))
      .sort((a, b) => b.avgMs - a.avgMs);
  }

  print() {
    const rows = this.report();
    if (typeof console.table === "function") console.table(rows);
    return rows;
  }

  reset() { this._stats.clear(); }
}
