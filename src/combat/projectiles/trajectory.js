// Trajectoire d'une balle (Lou) : fonctions pures, sans dépendance au jeu, testables sous Node.
// Modèle : gravité constante + traînée quadratique (a = -k·|v|·v, k en 1/m). Pas de vent, pas de rotation de la Terre.
// Repère du jeu : y vers le haut, g = 9,81 m/s² (même valeur que la grenade d'Iris dans data/weapons.js).

export const G = 9.81;

/**
 * Avance la balle `p` ({ x, y, z, vx, vy, vz }, modifiée en place) de `dt` secondes.
 * Schéma « demi-gravité, traînée exacte, demi-gravité » :
 *  - sans traînée (drag = 0) il est EXACT (parabole) ;
 *  - sans gravité, la traînée est exacte : |v|(t) = v0 / (1 + k·v0·t), distance = ln(1 + k·v0·t) / k ;
 *  - avec les deux, l'erreur est du second ordre (voir test « contre RK4 »).
 */
export function stepBullet(p, dt, { gravity = G, drag = 0 } = {}) {
  p.vy -= (gravity * dt) / 2;
  const s0 = Math.hypot(p.vx, p.vy, p.vz);
  if (drag > 0 && s0 > 1e-9) {
    const a = 1 + drag * s0 * dt;
    const dist = Math.log(a) / drag;
    const ux = p.vx / s0, uy = p.vy / s0, uz = p.vz / s0;
    p.x += ux * dist; p.y += uy * dist; p.z += uz * dist;
    const s1 = s0 / a;
    p.vx = ux * s1; p.vy = uy * s1; p.vz = uz * s1;
  } else {
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  }
  p.vy -= (gravity * dt) / 2;
  return p;
}

/**
 * Vol dans le plan vertical : balle tirée à `speed` m/s avec l'élévation `elev` (radians, > 0 vers le haut),
 * depuis y = 0. Renvoie { t, y, speed } quand elle atteint la distance horizontale `x` (interpolation linéaire
 * entre deux pas), ou null si elle ne l'atteint pas (retombée sous -1000 m, ou plus de 60 s de vol).
 */
export function flightAt(speed, elev, x, { gravity = G, drag = 0, dt = 1 / 600 } = {}) {
  const p = { x: 0, y: 0, z: 0, vx: speed * Math.cos(elev), vy: speed * Math.sin(elev), vz: 0 };
  let t = 0;
  while (t < 60 && p.y > -1000) {
    const x0 = p.x, y0 = p.y;
    stepBullet(p, dt, { gravity, drag });
    t += dt;
    if (p.x >= x) {
      const k = p.x > x0 ? (x - x0) / (p.x - x0) : 1;
      return { t: t - dt + k * dt, y: y0 + k * (p.y - y0), speed: Math.hypot(p.vx, p.vy) };
    }
    if (p.vx <= 0) return null;
  }
  return null;
}

/** Chute (m, positive) par rapport à une ligne droite à l'élévation `elev`, à la distance horizontale `x`. */
export function dropAt(speed, elev, x, opts) {
  const f = flightAt(speed, elev, x, opts);
  return f ? Math.tan(elev) * x - f.y : null;
}

/**
 * Élévation (radians) pour toucher un point à la distance horizontale `x` et `dy` mètres au-dessus de la bouche
 * (dy négatif : en dessous). Tir tendu (la plus petite des deux solutions). Bissection sur [-0.3 ; 0.5] rad.
 * Renvoie null si le point est hors de portée. Sert à la visée des PNJ et de la police (Jules).
 */
export function elevationFor(speed, x, dy, opts) {
  const miss = (e) => { const f = flightAt(speed, e, x, opts); return f ? f.y - dy : -Infinity; };
  let lo = -0.3, hi = 0.5;
  if (miss(hi) < 0) return null;            // même à 0,5 rad on tire sous la cible : trop loin
  if (miss(lo) > 0) return lo;              // cible bien en dessous
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (miss(mid) < 0) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}
