// Tir des agents : logique PURE (rafales, délai de réaction, précision). Le tir réel passe par
// game.combat.shootRay (Iris) dans cruisers.js. Valeurs de départ « à confirmer ».

// Par arme (ids du catalogue d'Iris) : cadence (coups/s), coups par rafale, pause entre rafales (s),
// portée utile (m), imprécision de base (rad).
export const WEAPON_STATS = {
  pistol:        { rate: 2.0, burst: 3, pause: 1.6, range: 40, spread: 0.05 },
  combat_pistol: { rate: 2.5, burst: 3, pause: 1.4, range: 45, spread: 0.045 },
  pump_shotgun:  { rate: 0.9, burst: 1, pause: 1.0, range: 25, spread: 0.04 },
  smg:           { rate: 7.0, burst: 6, pause: 1.2, range: 40, spread: 0.06 },
  assault_rifle: { rate: 5.0, burst: 5, pause: 1.1, range: 60, spread: 0.04 },
  carbine_rifle: { rate: 1.2, burst: 1, pause: 0.5, range: 110, spread: 0.02 },   // tireur d'élite d'hélicoptère (3★) : lent, précis, longue portée
};
export const DEFAULT_WEAPON = "pistol";
export const REACTION_TIME = 0.8;      // s entre le moment où l'agent a le joueur en ligne de vue et son premier tir

export const statsFor = (weaponId) => WEAPON_STATS[weaponId] || WEAPON_STATS[DEFAULT_WEAPON];

// Erreur de visée (rad) : plus on est loin et plus la voiture roule vite, moins c'est précis.
export function aimError(weaponId, distance, carSpeed = 0) {
  const s = statsFor(weaponId);
  return Math.min(0.2, s.spread + 0.0012 * distance + 0.004 * Math.abs(carSpeed));
}

// Dévie une direction unitaire d'au plus `angle` rad (aléatoire, uniforme dans un cône).
export function jitterDirection(dir, angle, rng = Math.random) {
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const d = { x: dir.x / len, y: dir.y / len, z: dir.z / len };
  const r = Math.tan(angle) * Math.sqrt(rng()), a = rng() * Math.PI * 2;
  // base orthonormée (u, w) perpendiculaire à d
  const ref = Math.abs(d.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  const u = norm(cross(d, ref)), w = cross(d, u);
  return norm({ x: d.x + r * (Math.cos(a) * u.x + Math.sin(a) * w.x), y: d.y + r * (Math.cos(a) * u.y + Math.sin(a) * w.y), z: d.z + r * (Math.cos(a) * u.z + Math.sin(a) * w.z) });
}
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = (v) => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };

// Un tireur : appelle update() chaque frame ; renvoie le nombre de coups à tirer maintenant (0 ou 1).
export function createShooter() {
  let reaction = REACTION_TIME, cooldown = 0, burstLeft = 0, pause = 0;
  return {
    update(dt, { weaponId, distance, los, allowed }) {
      const s = statsFor(weaponId);
      if (!allowed || !los || distance > s.range) { reaction = REACTION_TIME; burstLeft = 0; cooldown = 0; return 0; }
      if (reaction > 0) { reaction -= dt; return 0; }
      if (pause > 0) { pause -= dt; return 0; }
      if (burstLeft <= 0) burstLeft = s.burst;
      cooldown -= dt;
      if (cooldown > 0) return 0;
      cooldown = 1 / s.rate; burstLeft--;
      if (burstLeft <= 0) pause = s.pause;
      return 1;
    },
    reset() { reaction = REACTION_TIME; cooldown = 0; burstLeft = 0; pause = 0; },
  };
}
