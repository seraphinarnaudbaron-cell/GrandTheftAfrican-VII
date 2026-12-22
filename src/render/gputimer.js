// Chronomètre GPU optionnel (#477, #483, #363) : EXT_disjoint_timer_query_webgl2 autour des PASSES de `post.render` et de `renderer.render`.
// Résultat dans `render.stats.gpuMs` (ms de GPU par image, moyenne sur ~0,5 s) et `render.stats.gpuPassMs` ({ scene, bloom, final }) ; `null` quand
// l'extension manque (rendu logiciel, Firefox, WebGL1), quand le chronomètre est éteint, ou tant qu'aucun résultat n'est revenu.
// - ÉTEINT par défaut : `render.gpu.enable(true)` (la page de mesure `qa/perf/gpu/` le fait). Son coût n'est pas mesuré sur GPU.
// - Une seule requête TIME_ELAPSED peut être active à la fois (pas d'imbrication) : les passes sont séquentielles. La passe `scene` COMPREND les
//   ombres (Three les dessine dans `renderer.render`) ; les ombres ne sont pas séparables sans modifier Three.
// - Les résultats arrivent avec 1 à 3 images de retard (WebGL est asynchrone) ; un événement « disjoint » (changement de fréquence, veille) jette
//   les requêtes en attente. Au plus `maxPending` requêtes en vol : au-delà on saute des mesures plutôt que d'accumuler.
export function createGpuTimer(renderer, { maxPending = 24, windowMs = 500 } = {}) {
  let gl = null, ext = null;
  try {
    gl = renderer.getContext();
    if (renderer.capabilities && renderer.capabilities.isWebGL2) ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  } catch (e) { ext = null; }
  const t = { supported: !!ext, enabled: false, gpuMs: null, passMs: null, samples: 0, disjoints: 0, skipped: 0 };
  const pending = [];                       // { q, frame, name }
  const frames = new Map();                 // frame -> { sum, pass: {}, open }
  let frameId = 0, active = null, accN = 0, accSum = 0, accPass = {}, lastPublish = null;

  t.enable = (on = true) => { t.enabled = !!on && t.supported; if (!t.enabled) t.reset(); return t.enabled; };
  t.reset = () => {
    if (active) { try { gl.endQuery(ext.TIME_ELAPSED_EXT); } catch (e) { /* rien */ } active = null; }
    for (const p of pending) { try { gl.deleteQuery(p.q); } catch (e) { /* rien */ } }
    pending.length = 0; frames.clear(); accN = 0; accSum = 0; accPass = {}; lastPublish = null; t.gpuMs = null; t.passMs = null;
  };
  /** Début d'une nouvelle image (avant les passes). */
  t.frame = () => { if (!t.enabled) return; frameId++; };
  /** Ouvre une passe nommée ; ignoré si une autre est déjà ouverte ou si trop de requêtes sont en vol. */
  t.begin = (name) => {
    if (!t.enabled || active) return false;
    if (pending.length >= maxPending) { t.skipped++; return false; }
    const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
    active = { q, frame: frameId, name }; return true;
  };
  t.end = () => {
    if (!active) return false;
    gl.endQuery(ext.TIME_ELAPSED_EXT);
    pending.push(active);
    let f = frames.get(active.frame); if (!f) { f = { sum: 0, pass: {} }; frames.set(active.frame, f); }
    active = null; return true;
  };
  /** Relève les résultats prêts (à appeler une fois par image, après les passes) et publie la moyenne toutes les `windowMs`. */
  t.collect = (nowMs) => {
    if (!t.enabled) return;
    if (pending.length && gl.getParameter(ext.GPU_DISJOINT_EXT)) {            // mesures invalides : on repart de zéro
      t.disjoints++; for (const p of pending) gl.deleteQuery(p.q); pending.length = 0; frames.clear(); return;
    }
    while (pending.length) {                                                  // FIFO : on s'arrête à la première requête pas encore prête
      const p = pending[0];
      if (!gl.getQueryParameter(p.q, gl.QUERY_RESULT_AVAILABLE)) break;
      const ms = gl.getQueryParameter(p.q, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(p.q); pending.shift();
      const f = frames.get(p.frame); if (!f) continue;
      f.sum += ms; f.pass[p.name] = (f.pass[p.name] || 0) + ms;
    }
    // une image est complète quand plus aucune requête en attente ne lui appartient et qu'une image plus récente existe
    for (const [id, f] of [...frames]) {
      if (id >= frameId || pending.some((p) => p.frame === id)) continue;
      frames.delete(id);
      accN++; accSum += f.sum; for (const k in f.pass) accPass[k] = (accPass[k] || 0) + f.pass[k]; t.samples++;
    }
    if (lastPublish === null) lastPublish = nowMs;
    if (accN > 0 && nowMs - lastPublish >= windowMs) {
      t.gpuMs = +(accSum / accN).toFixed(2);
      t.passMs = {}; for (const k in accPass) t.passMs[k] = +(accPass[k] / accN).toFixed(2);
      accN = 0; accSum = 0; accPass = {}; lastPublish = nowMs;
    }
  };
  return t;
}
