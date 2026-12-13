// Pilotage d'une voiture de police vers un point : logique PURE (aucun import du jeu).
// Conventions de Dante : cap `h`, avant = (sin h, cos h), steer > 0 = tourner à droite (donc cap qui diminue).
// Entrées renvoyées : { throttle, brake, steer, handbrake } (steer -1..1). Marche arrière : brake > 0 avec throttle = 0 à l'arrêt.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createDriver(cfg = {}) {
  const c = { turnGain: 1.8, stuckTime: 1.2, reverseTime: 1.4, minSpeed: 0.8, ...cfg };
  let stuck = 0, reversing = 0, reverseSteer = 0;
  const out = { throttle: 0, brake: 0, steer: 0, handbrake: false };      // réutilisé à chaque appel (évite une allocation par voiture et par image)
  const set = (t, b, st, h) => { out.throttle = t; out.brake = b; out.steer = st; out.handbrake = h; return out; };
  return {
    // s : état du véhicule { x, z, heading, vf (vitesse avant, m/s) } ; target : { x, z } ;
    // opts : { speed (m/s voulue en croisière), arrive (freiner à l'arrivée), stopDist }.
    drive(dt, s, target, { speed = 20, arrive = false, stopDist = 6 } = {}) {
      const dx = target.x - s.x, dz = target.z - s.z, d = Math.hypot(dx, dz);
      const err = wrap(Math.atan2(dx, dz) - s.heading);       // > 0 : cible à gauche
      const vf = s.vf ?? 0;

      // Récupération : coincé contre un mur ou une voiture → marche arrière en braquant de l'autre côté.
      if (reversing > 0) {
        reversing -= dt;
        return set(0, 1, reverseSteer, false);
      }
      const wantsMove = d > stopDist;
      if (wantsMove && Math.abs(vf) < c.minSpeed) stuck += dt; else stuck = Math.max(0, stuck - dt * 2);
      if (stuck > c.stuckTime) { stuck = 0; reversing = c.reverseTime; reverseSteer = err >= 0 ? 1 : -1; }   // recule en braquant à l'opposé de la cible

      const steer = clamp(-err * c.turnGain, -1, 1);
      // Vitesse voulue : ralentit dans les virages serrés et à l'arrivée.
      let v = speed * clamp(1 - Math.abs(err) / 1.3, 0.25, 1);
      if (arrive) v = Math.min(v, Math.max(0, (d - stopDist) * 0.5));
      if (!wantsMove && arrive) return set(0, 1, 0, true);
      const throttle = vf < v ? clamp((v - vf) / 4, 0, 1) : 0;
      const brake = vf > v + 1.5 ? clamp((vf - v) / 8, 0, 1) : 0;
      return set(brake > 0 ? 0 : throttle, brake, steer, false);
    },
    reset() { stuck = 0; reversing = 0; },
    get reversing() { return reversing > 0; },
  };
}

// Suivi d'itinéraire : renvoie le prochain point à viser (nœud suivant) et avance quand on en est proche.
export function createPathFollower(reach = 12) {
  let path = [], i = 0, lastX = 0, lastZ = 0;
  return {
    set(nodes) { path = nodes || []; i = path.length > 1 ? 1 : 0; },
    clear() { path = []; i = 0; },
    next(x, z) {
      lastX = x; lastZ = z;
      while (i < path.length - 1 && Math.hypot(path[i].x - x, path[i].z - z) < reach) i++;
      return path[i] || null;
    },
    // Vrai quand on a atteint le dernier nœud.
    get done() { return path.length > 0 && i >= path.length - 1 && Math.hypot(path[i].x - lastX, path[i].z - lastZ) < reach; },
    get length() { return path.length; },
    get index() { return i; },
  };
}

// Point d'interception : où sera la cible quand on l'atteindra ? (éperonnage : on vise devant elle, pas derrière.)
// `target` { x, z }, `vel` { x, z } (m/s), `from` { x, z }, `speed` : notre vitesse (m/s). Avance de `maxLead` s au plus.
export function interceptPoint(target, vel, from, speed, maxLead = 1.5) {
  if (!vel) return { x: target.x, z: target.z };
  const d = Math.hypot(target.x - from.x, target.z - from.z);
  const t = Math.min(maxLead, d / Math.max(speed, 1));
  return { x: target.x + (vel.x || 0) * t, z: target.z + (vel.z || 0) * t };
}
