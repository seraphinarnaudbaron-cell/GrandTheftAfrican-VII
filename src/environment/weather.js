// Météo de base : machine à états pure (ni DOM, ni Three.js), déterministe (graine) donc testable.
// Types : clear (clair), cloudy (nuageux), rain (pluie), fog (brouillard),
//         smog (voile jaune-brun), storm (orage, avec éclairs), clearing (éclaircie après la pluie).
// Les valeurs lissées vont vers la cible du type courant ; la pluie mouille la chaussée (wetness),
// qui sèche ensuite plus lentement. Le vent (force 0..1) suit le type de temps ; sa direction dérive avec l'heure.

export const TYPES = ["clear", "cloudy", "rain", "fog", "smog", "storm", "clearing"];

/**
 * Cibles par type. overcast / fogScale / smog suivent render.setWeather (Boris, valeurs conseillées dans
 * sa fiche, #168) ; `wind` (force 0..1) est un choix d'Opale, pas une valeur de GTA V. `blend` (facultatif) : secondes pour parcourir toute la plage, 30 par défaut.
 */
export const TARGETS = {
  clear:    { overcast: 0.05, fogScale: 1,    rain: 0, smog: 0,    wind: 0.15 },
  cloudy:   { overcast: 0.6,  fogScale: 1,    rain: 0, smog: 0,    wind: 0.3 },
  rain:     { overcast: 0.9,  fogScale: 0.7,  rain: 1, smog: 0,    wind: 0.5 },
  fog:      { overcast: 0.4,  fogScale: 0.25, rain: 0, smog: 0,    wind: 0.05 },
  smog:     { overcast: 0.35, fogScale: 0.5,  rain: 0, smog: 0.85, wind: 0.1 },
  storm:    { overcast: 1,    fogScale: 0.55, rain: 1, smog: 0,    wind: 1 },
  clearing: { overcast: 0.15, fogScale: 1,    rain: 0, smog: 0,    wind: 0.3, blend: 60 }, // le ciel se dégage lentement
};

/**
 * Transitions possibles (probabilités relatives), progressives : soleil, nuages, pluie, nuages.
 * La pluie ne vient qu'après des nuages (ou en fin d'orage), l'orage qu'après la pluie, l'éclaircie qu'après pluie ou orage.
 */
const NEXT = {
  clear:    { clear: 0.45, cloudy: 0.4, smog: 0.15 },
  cloudy:   { clear: 0.3, cloudy: 0.2, rain: 0.3, fog: 0.15, smog: 0.05 },
  rain:     { cloudy: 0.4, clearing: 0.3, storm: 0.15, rain: 0.1, clear: 0.05 },
  fog:      { clear: 0.5, cloudy: 0.4, fog: 0.1 },
  smog:     { clear: 0.5, cloudy: 0.4, smog: 0.1 },
  storm:    { rain: 0.6, clearing: 0.4 },
  clearing: { clear: 0.6, cloudy: 0.4 },
};

/**
 * La météo suit l'heure (claude/MECANIQUES.md §9) : multiplicateur des probabilités de NEXT.
 * Brume surtout à l'aube, rare l'après-midi ; smog surtout en journée, rare la nuit.
 * Bornes et facteurs choisis par Opale (ce ne sont pas des valeurs relevées dans GTA V). Sans heure : 1.
 */
export function hourFactor(type, hour) {
  if (!Number.isFinite(hour)) return 1;
  const h = ((hour % 24) + 24) % 24;
  if (type === "fog") return h >= 4 && h < 9 ? 3 : h >= 11 && h < 19 ? 0.2 : 1;
  if (type === "smog") return h >= 10 && h < 18 ? 2 : h >= 22 || h < 6 ? 0.3 : 1;
  return 1;
}

/**
 * Direction du vent en radians (vers où il souffle ; 0 = vers +x, π/2 = vers +z), dans [0, 2π[.
 * Fonction pure de la graine et du temps de jeu absolu (heures) : aucun tirage aléatoire, rien de plus à sauvegarder.
 */
export function windDirection(seed, absHours) {
  const base = (((seed >>> 0) % 3600) / 3600) * Math.PI * 2;
  const t = Number.isFinite(absHours) ? absHours : 0;
  const a = base + 1.1 * Math.sin(t / 5.3) + 0.7 * Math.sin(t / 2.1 + 1);
  return ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
}

/** Durée d'un type [min, max] en secondes de jeu ; l'éclaircie est courte. */
const DURATIONS = { default: [180, 480], clearing: [60, 150], storm: [120, 300] };

/** Éclairs pendant l'orage : un toutes les 4 à 15 s de jeu, force 0,5 à 1 (valeurs conseillées par Boris). */
export const LIGHTNING_MIN_INTERVAL = 4;
export const LIGHTNING_MAX_INTERVAL = 15;

/** Durée par défaut d'un type de temps, en secondes de jeu : de 3 à 8 minutes. */
export const MIN_DURATION = DURATIONS.default[0];
export const MAX_DURATION = DURATIONS.default[1];
/** Durée (s) pour parcourir toute la plage 0..1 d'une valeur lissée. */
export const BLEND_SECONDS = 30;
export const WET_SECONDS = 60;   // à sec -> trempé sous la pluie
export const DRY_SECONDS = 240;  // trempé -> sec sans pluie

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const toward = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));

export class Weather {
  constructor({ seed = 1, type = "clear" } = {}) {
    this._seed = seed >>> 0;
    this._draws = 0;
    this._rand = mulberry32(this._seed);
    this.type = TYPES.includes(type) ? type : "clear";
    const t = TARGETS[this.type];
    this.overcast = t.overcast; this.fogScale = t.fogScale; this.rain = t.rain; this.smog = t.smog; this.wind = t.wind; this.wetness = 0;
    this.timer = this._duration();
    this.lightningTimer = 0; // 0 = pas d'éclair programmé (hors orage)
  }

  get seed() { return this._seed; }
  _next() { this._draws++; return this._rand(); }
  _duration() {
    const [lo, hi] = DURATIONS[this.type] || DURATIONS.default;
    return lo + this._next() * (hi - lo);
  }
  _pick(from, hour) {
    const table = Object.entries(NEXT[from]).map(([k, w]) => [k, w * hourFactor(k, hour)]);
    let r = this._next() * table.reduce((a, [, w]) => a + w, 0);
    for (const [k, w] of table) { if ((r -= w) <= 0) return k; }
    return from;
  }
  _lightningInterval() {
    return LIGHTNING_MIN_INTERVAL + this._next() * (LIGHTNING_MAX_INTERVAL - LIGHTNING_MIN_INTERVAL);
  }

  /** Force un type (débogage, scénario) : relance le minuteur. @returns {boolean} le type a changé */
  set(type) {
    if (!TYPES.includes(type)) return false;
    const changed = type !== this.type;
    this.type = type;
    this.timer = this._duration();
    if (type !== "storm") this.lightningTimer = 0;
    return changed;
  }

  /**
   * Avance de `dt` secondes de jeu ; `hour` (0..24, facultative) pondère le prochain type.
   * @returns {{changed: boolean, previous: string, lightning: (number|null)}}
   *   changed = le type a changé pendant ce pas ; lightning = force 0,5..1 d'un éclair à émettre, sinon null
   */
  advance(dt, hour) {
    const previous = this.type;
    if (!(dt > 0) || !Number.isFinite(dt)) return { changed: false, previous, lightning: null };
    this.timer -= dt;
    while (this.timer <= 0) { // dt énorme : plusieurs tirages, la boucle reste bornée par la durée minimale
      this.type = this._pick(this.type, hour);
      this.timer += this._duration();
    }
    const t = TARGETS[this.type], k = dt / (t.blend || BLEND_SECONDS);
    this.overcast = toward(this.overcast, t.overcast, k);
    this.fogScale = toward(this.fogScale, t.fogScale, k);
    this.rain = toward(this.rain, t.rain, k);
    this.smog = toward(this.smog, t.smog, k);
    this.wind = toward(this.wind, t.wind, k);
    this.wetness = this.rain > 0.2
      ? toward(this.wetness, 1, (dt / WET_SECONDS) * this.rain)
      : toward(this.wetness, 0, dt / DRY_SECONDS);

    // Éclairs : seulement par orage, une fois la pluie bien installée (rain > 0,5), au plus un par pas.
    let lightning = null;
    if (this.type === "storm" && this.rain > 0.5) {
      if (this.lightningTimer <= 0) this.lightningTimer = this._lightningInterval();
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) { lightning = 0.5 + this._next() * 0.5; this.lightningTimer = this._lightningInterval(); }
    } else if (this.type !== "storm") {
      this.lightningTimer = 0;
    }
    return { changed: this.type !== previous, previous, lightning };
  }

  snapshot() {
    return { type: this.type, overcast: this.overcast, fogScale: this.fogScale, rain: this.rain, smog: this.smog, wind: this.wind, wetness: this.wetness };
  }

  serialize() { return { seed: this._seed, draws: this._draws, timer: this.timer, lightningTimer: this.lightningTimer, ...this.snapshot() }; }

  /** Restitue l'état ; la suite aléatoire est rejouée jusqu'au bon tirage. */
  deserialize(d) {
    if (!d || typeof d !== "object" || !TYPES.includes(d.type)) return;
    this._seed = (Number.isFinite(d.seed) ? d.seed : this._seed) >>> 0;
    this._rand = mulberry32(this._seed);
    const n = Number.isFinite(d.draws) ? Math.max(0, Math.floor(d.draws)) : 0;
    for (let i = 0; i < n; i++) this._rand();
    this._draws = n;
    this.type = d.type;
    const num = (v, def) => (Number.isFinite(v) ? v : def);
    const t = TARGETS[d.type];
    this.overcast = num(d.overcast, t.overcast); this.fogScale = num(d.fogScale, t.fogScale);
    this.rain = num(d.rain, t.rain); this.smog = num(d.smog, t.smog); // anciennes sauvegardes : pas de smog
    this.wind = Math.min(1, Math.max(0, num(d.wind, t.wind))); // anciennes sauvegardes : pas de vent
    this.wetness = Math.min(1, Math.max(0, num(d.wetness, 0)));
    this.timer = num(d.timer, MIN_DURATION);
    this.lightningTimer = Math.max(0, num(d.lightningTimer, 0));
  }
}
