// Poses précédente et courante des véhicules pour l'interpolation du rendu (Nils, Issue #66, demande d'Ada).
//
// Principe : physics.fixedUpdate tourne AVANT vehicles.fixedUpdate (ordre des `deps`). Au début de chaque
// pas fixe, l'état d'un véhicule est donc celui de la FIN du pas précédent : on en garde une copie, avant
// nos corrections de collision (une poussée devient ainsi un glissement sur un pas, pas un saut). Après
// tous les pas de la frame, la pose COURANTE est simplement `v.state` (Dante). Le rendu affiche
// lerp(précédente, courante, game.alpha). Sans nouveau pas fixe dans la frame (rendu plus rapide que 60 Hz),
// la copie ne change pas et alpha grandit : c'est le comportement voulu.

const TELEPORT_DIST = 4;   // m : au-delà, entre deux pas (72 m/s ≈ 1,2 m par pas), c'est une téléportation, pas un déplacement

function wrapPi(a) {
  a = (a + Math.PI) % (2 * Math.PI);
  if (a < 0) a += 2 * Math.PI;
  return a - Math.PI;
}

export function createInterpolation() {
  const prev = new Map();   // id -> { x, y, z, heading, gen }
  let gen = 0;

  /** À appeler au début de physics.fixedUpdate, avant toute correction. */
  function snapshot(vehicles) {
    gen++;
    for (const v of vehicles) {
      const s = v.state;
      let p = prev.get(v.id);
      if (!p) { p = { x: 0, y: 0, z: 0, heading: 0, gen: 0 }; prev.set(v.id, p); }
      p.x = s.x; p.y = s.y; p.z = s.z; p.heading = s.heading; p.gen = gen;
    }
    if (prev.size > vehicles.length) {            // retirer les véhicules supprimés
      for (const [id, p] of prev) if (p.gen !== gen) prev.delete(id);
    }
  }

  /** Pose précédente (lecture seule : ne pas modifier l'objet), ou null si inconnue. */
  function getPrevious(id) { return prev.get(id) || null; }

  /**
   * Pose interpolée du véhicule `v` entre sa pose précédente et sa pose courante. Écrit dans `out`
   * ({x,y,z,heading}) et le renvoie. Pas de pose précédente (véhicule tout juste créé) ou saut de plus de
   * TELEPORT_DIST (téléportation) : la pose courante, sans balayage. `alpha` est borné à [0, 1].
   */
  function interpolate(v, alpha, out = {}) {
    const s = v.state, p = prev.get(v.id);
    const a = alpha < 0 ? 0 : alpha > 1 ? 1 : (alpha || 0);
    if (!p || Math.hypot(s.x - p.x, s.z - p.z) > TELEPORT_DIST) {
      out.x = s.x; out.y = s.y; out.z = s.z; out.heading = s.heading;
      return out;
    }
    if (a === 1) { out.x = s.x; out.y = s.y; out.z = s.z; out.heading = s.heading; return out; }   // exact aux bornes
    out.x = p.x + (s.x - p.x) * a;
    out.y = p.y + (s.y - p.y) * a;
    out.z = p.z + (s.z - p.z) * a;
    out.heading = p.heading + wrapPi(s.heading - p.heading) * a;   // plus court chemin : pas de tour complet à ±π
    return out;
  }

  function clear() { prev.clear(); }
  return { snapshot, getPrevious, interpolate, clear };
}
