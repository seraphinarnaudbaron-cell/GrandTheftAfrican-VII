// Effets visuels des armes (Eli) : calculs purs, sans Three.js, testables sous Node.
// Les temps sont en secondes ; les courbes sont déterministes (aucun Math.random : mêmes effets à chaque partie).

export const LIMITS = {
  maxExplosions: 8,      // explosions visibles en même temps ; au-delà, la plus ancienne disparaît
  maxSmoke: 10,          // volutes de fumée par explosion
  maxProjectileMeshes: 24,
  maxImpacts: 32,
  maxCasings: 40,
};
export const TIMING = { fire: 0.7, ring: 0.4, flash: 0.2, smoke: 3.2 };

export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeOut = (t) => 1 - (1 - t) * (1 - t);

/** Durée de vie totale d'une explosion (la fumée est le dernier élément à disparaître). */
export const explosionLife = () => TIMING.smoke;

/** Boule de feu : grossit vite puis s'estompe. scale = rayon visuel en mètres. */
export function fireball(age, radius) {
  const t = clamp01(age / TIMING.fire);
  return { scale: Math.max(0.01, radius * 0.6 * easeOut(t)), opacity: t >= 1 ? 0 : 1 - t * t };
}
/** Onde de choc au sol : anneau qui atteint le rayon de l'explosion. */
export function shockwave(age, radius) {
  const t = clamp01(age / TIMING.ring);
  return { scale: Math.max(0.01, radius * easeOut(t)), opacity: t >= 1 ? 0 : 0.8 * (1 - t) };
}
/** Intensité de la lumière du flash (0 à 1). */
export const flashIntensity = (age) => { const t = clamp01(age / TIMING.flash); return t >= 1 ? 0 : (1 - t) * (1 - t); };

/** Nombre de volutes de fumée selon le rayon (borné). */
export const smokeCount = (radius) => Math.max(3, Math.min(LIMITS.maxSmoke, Math.round(3 + radius)));

/** Volute i sur n : position relative au centre, échelle, opacité (monte, grossit, s'éclaircit). Aucun aléa. */
export function smokePuff(i, n, age, radius) {
  const t = clamp01(age / TIMING.smoke);
  const a = (i / n) * Math.PI * 2 + i * 0.9;                 // angle réparti, décalé par rang
  const spread = radius * 0.35 * (0.4 + ((i * 37) % 10) / 10);
  const delay = (i % 3) * 0.05;
  const k = clamp01((age - delay) / (TIMING.smoke - delay));
  return {
    x: Math.cos(a) * spread * easeOut(k), z: Math.sin(a) * spread * easeOut(k),
    y: radius * 0.25 + (1.5 + radius * 0.5) * easeOut(k),
    scale: Math.max(0.01, radius * (0.25 + 0.35 * k) * (0.7 + ((i * 53) % 10) / 20)),
    opacity: t >= 1 ? 0 : 0.3 * (1 - k) * Math.min(1, age / 0.6),
  };
}

/** Direction unitaire du déplacement entre deux positions ; `fallback` si l'objet n'a pas bougé. */
export function orient(prev, cur, fallback = { x: 0, y: 0, z: 1 }) {
  const dx = cur.x - prev.x, dy = cur.y - prev.y, dz = cur.z - prev.z, l = Math.hypot(dx, dy, dz);
  return l < 1e-6 ? fallback : { x: dx / l, y: dy / l, z: dz / l };
}

// ─── Impacts et douilles ───
export const IMPACT_TIME = 0.4, CASING_TIME = 4, GRAVITY = 9.81;

/** Normale ESTIMÉE (`weapon:hit` ne la donne pas) : sol si la balle descend sur le terrain, sinon l'opposé du tir. */
export function impactNormal(kind, dir) {
  if (kind === "terrain" && (!dir || dir.y < 0)) return { x: 0, y: 1, z: 0 };
  const l = dir ? Math.hypot(dir.x, dir.y, dir.z) : 0;
  return l < 1e-6 ? { x: 0, y: 1, z: 0 } : { x: -dir.x / l, y: -dir.y / l, z: -dir.z / l };
}
/** Éclat i sur n : déplacement depuis le point touché, autour de la normale `nm`, avec gravité. Aucun aléa. */
export function sparkOffset(i, n, age, nm) {
  const a = (i / n) * Math.PI * 2, t = Math.min(age, IMPACT_TIME), side = 1.2 + (i % 3) * 0.5, out = 1.5 + (i % 2);
  const u = Math.abs(nm.y) > 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  let ax = nm.y * u.z - nm.z * u.y, ay = nm.z * u.x - nm.x * u.z, az = nm.x * u.y - nm.y * u.x; const la = Math.hypot(ax, ay, az) || 1; ax /= la; ay /= la; az /= la;
  const bx = nm.y * az - nm.z * ay, by = nm.z * ax - nm.x * az, bz = nm.x * ay - nm.y * ax;
  const c = Math.cos(a) * side, s = Math.sin(a) * side;
  return { x: (nm.x * out + ax * c + bx * s) * t, y: (nm.y * out + ay * c + by * s) * t - 0.5 * GRAVITY * t * t, z: (nm.z * out + az * c + bz * s) * t };
}
/** Douille : éjectée vers la droite du tireur et vers le haut, tombe puis reste au sol `groundY`. */
export function casingPosition(age, origin, dir, groundY) {
  const l = Math.hypot(dir.x, dir.z) || 1, rx = -dir.z / l, rz = dir.x / l;          // droite d'un tir horizontal (y vers le haut)
  const vy = 1.6, h = Math.max(0, origin.y - groundY);
  const tSol = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * h)) / GRAVITY, t = Math.min(age, tSol);
  return { x: origin.x + rx * 1.4 * t, y: Math.max(groundY, origin.y + vy * t - 0.5 * GRAVITY * t * t), z: origin.z + rz * 1.4 * t, auSol: age >= tSol };
}
