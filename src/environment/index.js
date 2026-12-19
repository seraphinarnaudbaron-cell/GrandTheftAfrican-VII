// Module « environment » (agent Opale, département Monde et environnement).
// P1 : l'horloge de jeu. Météo, éclairage, brouillard et eau viendront ensuite.
//
// Contrat publié (voir claude/opale.md) :
//   événement  time:update { hours }   hours dans [0, 24[, fractions autorisées
//   événement  time:hour   <nombre>    heure entière franchie (0..23)
//   état       game.state.get("hour")  même valeur que hours
//   événement  weather:update { overcast, fogScale, smog }   format de render.setWeather (Boris), ~2 Hz pendant un changement
//   événement  weather:lightning { strength }   éclair (0,5..1) pendant un orage, toutes les 4 à 15 s de jeu
//   événement  weather:change { type, previous, rain, wetness }   quand le type de temps change (clear|cloudy|rain|fog|smog|storm|clearing)
//   état       game.state.get("weather") (type), "rain" (0..1), "wetness" (0..1, chaussée mouillée)
//   état       game.state.get("wind") (force 0..1), "windDir" (radians, vers où il souffle, 0 = +x, π/2 = +z) ; pas d'événement
//   API        game.environment.hour / .day / .setHours(h) / .weekday / .isWeekend / .weather / .wind { speed, dir } / .setWeather(type)

import { GameClock, REAL_SECONDS_PER_GAME_HOUR } from "./clock.js";
import { Weather, windDirection } from "./weather.js";

/** Intervalle d'émission : ~0,2 s réelle (soit ~0,1 minute de jeu), mesuré en temps de jeu. */
export const EMIT_INTERVAL_HOURS = 0.2 / REAL_SECONDS_PER_GAME_HOUR;
export const START_HOUR = 8;
export const START_WEEKDAY = 0; // lundi

const clock = new GameClock({ hours: START_HOUR });
let game = null;
let sinceEmit = Infinity;   // Infinity => émission au prochain update (état initial)
let lastWholeHour = -1;

/** Intervalle (s de jeu) entre deux publications de la météo, et écart minimal pour republier. */
export const WEATHER_EMIT_SECONDS = 0.5;
const WEATHER_EPS = 0.002;
let weather = new Weather({ seed: 1 });
let weatherSince = Infinity;
let lastWeather = null; // dernière valeur publiée
let lastWind = null;    // dernière force et direction du vent publiées

/** Heures de jeu absolues (jours entiers compris) : fait dériver la direction du vent. */
const absHours = () => clock.day * 24 + clock.hours;
const currentWind = () => ({ speed: weather.wind, dir: windDirection(weather.seed, absHours()) });

function publishWind() {
  const w = currentWind();
  if (lastWind && Math.abs(w.speed - lastWind.speed) < WEATHER_EPS && Math.abs(w.dir - lastWind.dir) < 0.01) return;
  game.state.set("wind", Math.round(w.speed * 1000) / 1000);
  game.state.set("windDir", Math.round(w.dir * 1000) / 1000);
  lastWind = w;
}

function publishWeather(changedType, previous) {
  const w = weather.snapshot();
  weatherSince = 0;
  const moved = !lastWeather || ["overcast", "fogScale", "smog", "rain", "wetness"].some((k) => Math.abs(w[k] - lastWeather[k]) > WEATHER_EPS);
  if (changedType || !lastWeather || w.type !== lastWeather.type) {
    game.state.set("weather", w.type);
    game.emit("weather:change", { type: w.type, previous: previous ?? w.type, rain: w.rain, wetness: w.wetness });
  }
  if (moved) {
    game.state.set("rain", Math.round(w.rain * 1000) / 1000);
    game.state.set("wetness", Math.round(w.wetness * 1000) / 1000);
    game.emit("weather:update", { overcast: w.overcast, fogScale: w.fogScale, smog: w.smog });
  }
  lastWeather = w;
  publishWind();
}

function publish() {
  const hours = clock.hours;
  const whole = Math.floor(hours);
  game.state.set("hour", hours);
  if (whole !== lastWholeHour) {
    lastWholeHour = whole;
    game.emit("time:hour", whole);
  }
  game.emit("time:update", { hours });
  sinceEmit = 0;
}

/** API publique : game.environment (Gaia et Hugo lisent game.environment.hour en repli). */
const api = {
  get hour() { return clock.hours; },
  get day() { return clock.day; },
  /** Jour de la semaine, 0 = lundi ... 6 = dimanche ; le jeu commence un lundi (day 0). */
  get weekday() { return (START_WEEKDAY + clock.day) % 7; },
  /** Samedi ou dimanche : circulation plus dense (Gaia, #170). */
  get isWeekend() { return ((START_WEEKDAY + clock.day) % 7) >= 5; },
  get weather() { return weather.snapshot(); },
  /** Vent : force 0..1 (suit le type de temps) et direction en radians (vers où il souffle). */
  get wind() { return currentWind(); },

  /** Force un type de temps (clear|cloudy|rain|fog|smog|storm|clearing) et le publie tout de suite. */
  setWeather(type) {
    const previous = weather.type;
    if (!weather.set(type)) return false;
    if (game) publishWeather(true, previous); else weatherSince = Infinity;
    return true;
  },

  /** Force l'heure (débogage, cinématiques, sauvegarde) et la publie tout de suite. */
  setHours(h) {
    clock.set(h);
    lastWholeHour = -1;
    if (game) publish(); else sinceEmit = Infinity;
  },
};

// Exports nommés : main.js enregistre l'espace de noms du module (import()), pas son export par défaut.
export function init(g) {
  game = g;
  game.environment = api;
  clock.set(START_HOUR, 0); // un module peut être réinitialisé : toujours repartir de l'heure de départ
  game.state.set("hour", clock.hours);
  sinceEmit = Infinity;
  lastWholeHour = -1;
  weather = new Weather({ seed: (Math.random() * 4294967296) >>> 0 });
  weatherSince = Infinity;
  lastWeather = null;
  lastWind = null;
  game.state.set("weather", weather.type);
  game.state.set("rain", 0);
  game.state.set("wetness", 0);
  game.state.set("wind", weather.wind);
  game.state.set("windDir", Math.round(currentWind().dir * 1000) / 1000);
}

export function update(dt) {
  if (!game) return;
  const before = clock.hours;
  clock.advance(dt);
  sinceEmit += before <= clock.hours ? clock.hours - before : clock.hours + 24 - before;
  if (sinceEmit >= EMIT_INTERVAL_HOURS - 1e-9) publish(); // tolérance : évite qu'une dérive flottante retarde l'émission d'un pas

  const { changed, previous, lightning } = weather.advance(dt, clock.hours);
  weatherSince += dt;
  if (changed || weatherSince >= WEATHER_EMIT_SECONDS) publishWeather(changed, previous);
  if (lightning !== null) game.emit("weather:lightning", { strength: lightning });
}

export function serialize() { return { hours: clock.hours, day: clock.day, weather: weather.serialize() }; }

export function deserialize(data) {
  if (!data || typeof data !== "object") return;
  clock.set(data.hours, data.day);
  lastWholeHour = -1;
  sinceEmit = Infinity; // republié au prochain update
  if (data.weather) { weather.deserialize(data.weather); lastWeather = null; lastWind = null; weatherSince = Infinity; }
}

export function dispose() { game = null; }

export default { init, update, serialize, deserialize, dispose };
