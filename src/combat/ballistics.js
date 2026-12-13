// Fonctions pures du combat (Iris) : aucune dépendance au jeu, testables sous Node.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normalize(v) {
  const l = Math.hypot(v.x, v.y, v.z);
  return l > 1e-9 ? { x: v.x / l, y: v.y / l, z: v.z / l } : { x: 0, y: 0, z: 1 };
}

/** Dévie `dir` (normalisée) au hasard dans un cône de `deg` degrés de demi-angle (répartition uniforme sur la calotte). */
export function spreadDirection(dir, deg, rng) {
  const d = normalize(dir);
  if (!deg) return d;
  const maxA = (deg * Math.PI) / 180;
  const cosT = 1 - rng() * (1 - Math.cos(maxA));
  const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
  const phi = rng() * Math.PI * 2;
  // base orthonormée (u, w) perpendiculaire à d
  const ref = Math.abs(d.y) < 0.99 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  let u = { x: d.y * ref.z - d.z * ref.y, y: d.z * ref.x - d.x * ref.z, z: d.x * ref.y - d.y * ref.x };
  u = normalize(u);
  const w = { x: d.y * u.z - d.z * u.y, y: d.z * u.x - d.x * u.z, z: d.x * u.y - d.y * u.x };
  const c = Math.cos(phi) * sinT, s = Math.sin(phi) * sinT;
  return normalize({ x: d.x * cosT + u.x * c + w.x * s, y: d.y * cosT + u.y * c + w.y * s, z: d.z * cosT + u.z * c + w.z * s });
}

/**
 * Rayon contre un cylindre vertical (piéton, joueur). `cap` = { x, y, z (pieds), radius, height }.
 * `dir` doit être normalisée. Renvoie { distance, headshot, y } ou null. Les bouts du cylindre sont ignorés.
 */
export function rayCapsule(o, dir, cap, maxDist = Infinity) {
  const a = dir.x * dir.x + dir.z * dir.z;
  if (a < 1e-12) return null;
  const ox = o.x - cap.x, oz = o.z - cap.z;
  const b = ox * dir.x + oz * dir.z;
  const c = ox * ox + oz * oz - cap.radius * cap.radius;
  const disc = b * b - a * c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  let t = (-b - sq) / a;
  if (t < 0) t = (-b + sq) / a;
  if (t < 0 || t > maxDist) return null;
  const y = o.y + dir.y * t;
  if (y < cap.y || y > cap.y + cap.height) return null;
  return { distance: t, y, headshot: y > cap.y + cap.height * 0.84 };
}

/** Atténuation avec la distance : plein dégât jusqu'à la moitié de la portée, puis jusqu'à 50 % à la portée max. */
export function falloff(distance, range) {
  if (!range) return 1;
  const k = Math.min(1, Math.max(0, (distance - range * 0.5) / (range * 0.5)));
  return 1 - 0.5 * k;
}

/** Dégâts d'explosion : 100 % au centre, 0 au bord du rayon (décroissance quadratique). */
export function blastDamage(distance, radius, maxDamage) {
  if (distance >= radius) return 0;
  const k = 1 - distance / radius;
  return maxDamage * k * k;
}
