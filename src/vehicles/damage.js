// Dégâts par zones (moteur, carrosserie, pneus, pare-brise). Pas de déformation de maillage.
// Les fonctions renvoient une liste d'événements {name, data} que le gestionnaire émet.

export function damage(s, p, { engine = 0, body = 0, tire = null, windshield = false } = {}) {
  const evts = [];
  if (s.destroyed) return evts;
  const h = s.health;
  if (body) h.body = Math.max(0, h.body - body);
  if (engine) h.engine = Math.max(0, h.engine - engine);
  if (h.body <= 0) h.engine = 0; // épave : le moteur meurt
  if (tire !== null && tire >= 0 && tire < h.tires.length && !h.tires[tire]) {
    h.tires[tire] = true;
    evts.push({ name: "vehicle:tire-burst", data: { vehicleId: s.id, tire } });
  }
  if (windshield && !h.windshield) {
    h.windshield = true;
    evts.push({ name: "vehicle:windshield-break", data: { vehicleId: s.id } });
  }
  s.smoking = h.engine < 300;
  evts.push({ name: "vehicle:damage", data: { vehicleId: s.id, engine: h.engine, body: h.body } });
  if (h.engine <= 0 && !s.onFire) {
    s.onFire = true;
    evts.push({ name: "vehicle:fire", data: { vehicleId: s.id } });
  }
  return evts;
}

/** Choc détecté par la physique : speed = vitesse perdue (m/s), zone = front|rear|left|right. */
export function applyImpact(s, p, { speed = 0, zone = "front" } = {}, rng = Math.random) {
  if (s.destroyed) return []; // une épave ne subit plus rien et n'émet plus de vehicle:crash
  const excess = Math.max(0, speed - p.impactThreshold);
  if (!excess) return [];
  const dmg = excess * excess * p.fragility;
  const front = zone === "front";
  const opts = { body: dmg, engine: dmg * (front ? 0.8 : 0.15) };
  // Choc réel (au-dessus du seuil) : événement pour les piétons, la police, les sons, la caméra.
  const crash = { name: "vehicle:crash", data: { vehicleId: s.id, speed, zone, damage: dmg, x: s.x, y: s.y, z: s.z } };
  if (front && speed > 12) opts.windshield = true;
  if (dmg > 150 && rng() < Math.min(0.8, dmg / 600)) opts.tire = Math.floor(rng() * s.health.tires.length);
  return [crash, ...damage(s, p, opts)];
}

/** Feu : le véhicule explose après p.burnTime secondes. */
export function tickDamage(s, p, dt) {
  if (!s.onFire || s.destroyed) return [];
  s.burn += dt;
  if (s.burn < p.burnTime) return [];
  s.destroyed = true;
  s.health.body = 0;
  return [{ name: "vehicle:explode", data: { vehicleId: s.id, x: s.x, y: s.y, z: s.z, radius: p.explosionRadius ?? 8 } }];
}
