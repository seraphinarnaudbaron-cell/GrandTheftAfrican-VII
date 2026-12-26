// Module audio (Leo) : moteur Web Audio, bus, sons de véhicules, pas, ambiances.
// Non pausable (reçoit le dt réel). API et événements : voir claude/leo.md.
// Le contexte audio n'est créé qu'après un geste du joueur (contrainte des navigateurs).

import { relative, headingFromForward, selectVoices, engineParams, familyOf, strideFor, surfaceFor, ambienceSpec, weaponSound, impactSound, engineProfile, quarterAmbience, thunderFor, critters, ambienceTrim, slowmoRate, outputCutoff } from "./mix.js";
import { createPlaceAmbience } from "./lieux.js";
import { STATIONS, stationById } from "./music.js";
import { createRadio } from "./radio.js";
import { createAnnouncer } from "./annonces.js";
import { createRain } from "./pluie.js";
import { loadSamples, engineSample } from "./echantillons.js";
import { createNoiseBuffer, createEngineVoice, createAmbienceLayer, createCricketLayer, SOUNDS } from "./synth.js";

export const CONFIG = {
  maxEngineVoices: 3,   // moteurs audibles en même temps (celui du joueur + les plus proches)
  engineMaxDist: 80,    // m
  oneShotMaxDist: 150,  // m : au-delà, un son ponctuel n'est pas joué
  maxOneShots: 24,      // sons ponctuels simultanés
  zoneEvery: 0.5,       // s entre deux lectures de la zone du joueur (ambiance)
  swimStroke: 0.8,      // s entre deux brassées
};

// Gain de départ par son ponctuel, réglé à la mesure (rendu hors ligne) pour qu'un crash ou une explosion
// dominent le moteur, et qu'un pas reste net sans couvrir le reste.
const SOUND_GAIN = {
  footstep: 3, jump: 6, land: 2.5, hit: 3, crash: 3.5, tireBurst: 2.5, glass: 3, explosion: 1.5, splash: 3, stroke: 5, door: 3,
  gunPistol: 2.4, gunSmg: 2.1, gunRifle: 2.2, gunSniper: 2.3, gunShotgun: 2.1, rpgLaunch: 2, meleeSwing: 3,
  reload: 1.2, dryFire: 3, impactBody: 2.5, impactMetal: 3.2, impactHard: 3, impactWood: 3, thunder: 3, bird: 0.3, specialOn: 1.5, specialOff: 1.5, pedShout: 3, pedGrunt: 3.2, copShout: 3,
};

const BUSES = ["master", "sfx", "ambience", "radio"];
const GESTURES = ["pointerdown", "mousedown", "keydown", "touchstart"];

let G = null; // game
let S = null; // état du module (recréé à chaque init)

const newState = () => ({
  ctx: null, noise: null, nodes: null, unlocked: false, muted: false,
  volumes: { master: 0.8, sfx: 1, ambience: 0.7, radio: 0.8 },
  voices: new Map(), shots: [],
  amb: { name: null, layer: null }, zoneTimer: 0,
  stepAcc: 0, foot: 0, swimming: false, swimTimer: 0, gestureHandler: null,
  shouts: [], special: {}, rate: 1, underwater: false, pending: [], hours: 12, crickets: null, cricketIdle: 0, lastCricket: -1, birdTimer: 2, lastTrim: 1,
  radio: null, announcer: null, rain: null, samples: null, place: null, radioId: STATIONS[0].id, radioOn: true,
});

// ---------- contexte et bus ----------
function ensureContext() {
  if (S.ctx) return S.ctx;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  try {
    const ctx = new AC({ latencyHint: "interactive" });
    const master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    // Compresseur puis limiteur doux (tanh) : un empilement crash + explosion + radio ne doit jamais saturer.
    comp.threshold.value = -10; comp.ratio.value = 3; comp.knee.value = 10;
    const water = ctx.createBiquadFilter(); water.type = "lowpass"; water.frequency.value = 22000; // s'étouffe sous l'eau
    master.connect(water); water.connect(comp);
    if (ctx.createWaveShaper) {
      // Marge (x0.6) avant la courbe : les crêtes qui dépassent 1 sont arrondies, pas écrêtées net.
      const pre = ctx.createGain(), shaper = ctx.createWaveShaper(), curve = new Float32Array(1024);
      pre.gain.value = 0.6;
      for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / (curve.length - 1)) * 2 - 1) * 2) / Math.tanh(2);
      shaper.curve = curve;
      comp.connect(pre); pre.connect(shaper); shaper.connect(ctx.destination);
    } else comp.connect(ctx.destination);
    const nodes = { master, water };
    for (const name of BUSES.slice(1)) { nodes[name] = ctx.createGain(); nodes[name].connect(master); }
    S.ctx = ctx; S.nodes = nodes; S.noise = createNoiseBuffer(ctx);
    applyVolumes(); applyWater();
    return ctx;
  } catch (error) {
    G.emit("audio:error", { error });
    return null;
  }
}

function applyWater() {
  if (S.nodes && S.nodes.water) S.nodes.water.frequency.setTargetAtTime(outputCutoff(S.underwater, S.rate), S.ctx.currentTime, 0.08);
}

function applyVolumes() {
  if (!S.nodes) return;
  for (const name of BUSES) S.nodes[name].gain.value = name === "master" && S.muted ? 0 : S.volumes[name];
}

function unlock() {
  const ctx = ensureContext();
  if (!ctx) return false;
  if (ctx.state === "suspended") { const r = ctx.resume(); if (r && r.catch) r.catch(() => {}); }
  if (!S.unlocked) { S.unlocked = true; G.emit("audio:ready", {}); }
  return true;
}

// ---------- auditeur ----------
// Position du joueur (il suit son véhicule en voiture) ; à défaut, la caméra.
// Cap : celui de la CAMÉRA (render.getCameraForward, Boris), car « à gauche / à droite » s'entend à l'écran,
// pas selon la direction où le personnage regarde ; repli sur le cap du joueur, puis 0.
const fwd = { x: 0, y: 0, z: 1 };
function listenerHeading(fallback) {
  const r = G.render;
  if (r && typeof r.getCameraForward === "function") {
    try {
      const h = headingFromForward(r.getCameraForward(fwd));
      if (h !== null) return h;
    } catch { /* repli ci-dessous */ }
  }
  return fallback || 0;
}
function listener() {
  const p = G.player && G.player.position;
  if (p) return { x: p.x, y: p.y, z: p.z, heading: listenerHeading(G.player.heading) };
  const c = G.camera && G.camera.position;
  return c ? { x: c.x, y: c.y, z: c.z, heading: listenerHeading(0) } : null;
}

// ---------- sons ponctuels ----------
function playSound(name, opts = {}) {
  const fn = SOUNDS[name];
  if (!fn || !S.ctx || !S.noise) return false;
  const ctx = S.ctx, now = ctx.currentTime;
  S.shots = S.shots.filter((end) => end > now);
  if (S.shots.length >= CONFIG.maxOneShots) return false;
  // opts.volume : multiplicateur ; opts.maxDist : portée (m) ; opts.ref : distance sous laquelle le son est plein (m).
  let gain = (SOUND_GAIN[name] ?? 2) * (opts.volume ?? 1), pan = opts.pan ?? 0;
  if (opts.x !== undefined && opts.z !== undefined) {
    const L = listener();
    if (L) {
      const r = relative(L, opts.x, opts.z);
      const ref = opts.ref ?? 8;
      if (r.dist > (opts.maxDist ?? CONFIG.oneShotMaxDist)) return false;
      gain *= r.dist <= ref ? 1 : ref / r.dist;
      pan = r.pan;
    }
  }
  const g = ctx.createGain(); g.gain.value = gain;
  let out = S.nodes[opts.bus || "sfx"];
  if (ctx.createStereoPanner && pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out);
  const end = fn(ctx, g, S.noise, now + 0.005, opts);
  S.shots.push(end);
  return true;
}

// Un son qui plante ne doit jamais casser le jeu.
const safe = (fn) => (e) => { try { fn(e || {}); } catch (error) { G.emit("audio:error", { error }); } };

// ---------- véhicules ----------
function updateVehicles(L) {
  const list = G.vehicles && G.vehicles.list ? Array.from(G.vehicles.list()) : [];
  const playerVid = G.state.get("inVehicle") || null;
  const ids = new Set(selectVoices(list, L, playerVid, CONFIG.maxEngineVoices, CONFIG.engineMaxDist));
  for (const [id, voice] of S.voices) if (!ids.has(id)) { voice.stop(); S.voices.delete(id); }
  for (const v of list) {
    if (!ids.has(v.id)) continue;
    let voice = S.voices.get(v.id);
    if (!voice) { if (!S.samples) S.samples = loadSamples(S.ctx);
      voice = createEngineVoice(S.ctx, S.nodes.sfx, S.noise, engineProfile(v), S.samples, engineSample(familyOf(v))); S.voices.set(v.id, voice); }
    const params = engineParams(v, L, { inside: v.id === playerVid, rate: S.rate });
    if (voice.gear !== undefined && params.gear !== undefined && params.gear !== voice.gear && params.gear > 0 && voice.gear > 0) voice.shift();
    voice.gear = params.gear;
    voice.apply(params);
  }
}

// ---------- pas du joueur ----------
function updateFootsteps(L, dt) {
  const pl = G.player;
  if (!pl || G.state.get("inVehicle") || pl.status === "dead" || pl.status === "arrested") { S.stepAcc = 0; return; }
  const stride = strideFor(pl.state);
  const vel = pl.velocity;
  const speed = vel ? Math.hypot(vel.x, vel.z) : 0;
  if (!stride || !pl.onGround || speed < 0.4) { S.stepAcc = 0; return; }
  S.stepAcc += speed * dt;
  if (S.stepAcc < stride) return;
  S.stepAcc -= stride;
  S.foot ^= 1;
  const zone = G.terrain && G.terrain.getZoneInfo ? G.terrain.getZoneInfo(L.x, L.z) : null;
  const level = pl.state === "crouchwalk" ? 0.5 : pl.state === "sprint" ? 1.2 : 1;
  playSound("footstep", { surface: surfaceFor(zone && zone.id), level, foot: S.foot });
}

// ---------- ambiances ----------
function updateAmbience(L, dt) {
  S.zoneTimer -= dt;
  if (S.zoneTimer > 0) return;
  S.zoneTimer = CONFIG.zoneEvery;
  if (!S.place) S.place = createPlaceAmbience();
  const lieu = S.place(G, L.x, L.z, CONFIG.zoneEvery); // carte réelle : bourg, hameau, forêt, rivière, campagne
  if (lieu) { setAmbience(lieu); return; }
  const info = G.terrain && G.terrain.getZoneInfo ? G.terrain.getZoneInfo(L.x, L.z) : null;
  const blocks = G.terrain && G.terrain.getBlocks ? G.terrain.getBlocks() : null;
  setAmbience(quarterAmbience(blocks, L.x, L.z, info && info.ambience));
}

function setAmbience(name) {
  const key = ambienceSpec(name) ? name : null;
  if (key === S.amb.name) return;
  if (S.amb.layer) S.amb.layer.stop();
  S.amb = { name: key, layer: key ? createAmbienceLayer(S.ctx, S.nodes.ambience, S.noise, ambienceSpec(key)) : null };
  S.lastTrim = -1; // le réglage horaire de la nouvelle couche sera appliqué à la prochaine image
}

// ---------- ralenti (bullet time d'Ada) ----------
// On lit le facteur lissé de l'horloge à chaque image : moteurs et radio plus graves, sortie de plus en plus sourde.
function updateSlowmo() {
  const rate = slowmoRate(G.clock ? G.clock.timeScale : 1);
  if (Math.abs(rate - S.rate) < 0.005) return;
  S.rate = rate;
  applyWater();
  if (S.radio) S.radio.setRate(rate);
}

// ---------- ambiance selon l'heure ----------
const rand = (a, b) => a + Math.random() * (b - a);
function currentHours() {
  if (S.hoursFromEvent) return S.hours;
  const h = G.state && G.state.get ? G.state.get("hour") : undefined;
  return typeof h === "number" ? h : S.hours;
}
function updateCritters(dt) {
  const hours = currentHours(), c = critters(S.amb.name, hours);
  if (S.amb.layer && S.amb.layer.setTrim) {
    const trim = ambienceTrim(S.amb.name, hours);
    if (Math.abs(trim - S.lastTrim) > 0.02) { S.lastTrim = trim; S.amb.layer.setTrim(trim); }
  }
  // Grillons : couche continue, créée à la demande, coupée après 6 s sans besoin.
  if (c.crickets > 0.01 && !S.crickets) S.crickets = createCricketLayer(S.ctx, S.nodes.ambience);
  if (S.crickets) {
    if (Math.abs(c.crickets - S.lastCricket) > 0.01) { S.lastCricket = c.crickets; S.crickets.setLevel(c.crickets); }
    S.cricketIdle = c.crickets <= 0.01 ? S.cricketIdle + dt : 0;
    if (S.cricketIdle > 6) { S.crickets.stop(); S.crickets = null; S.cricketIdle = 0; S.lastCricket = -1; }
  }
  // Oiseaux : un chant de temps en temps, à gauche ou à droite.
  if (c.birdRate > 0) {
    S.birdTimer -= dt;
    if (S.birdTimer <= 0) {
      playSound("bird", { bus: "ambience", pan: rand(-0.8, 0.8), pitch: rand(0.8, 1.3) });
      S.birdTimer = rand(0.5, 1.5) / c.birdRate;
    }
  }
}

// ---------- radio ----------
// Elle joue quand le joueur est dans un véhicule et que la radio n'est pas éteinte.
function createRadioAnnouncer() {
  const a = createAnnouncer({ synth: globalThis.speechSynthesis || null, Utterance: globalThis.SpeechSynthesisUtterance || null,
    emit: (name, data) => G.emit(name, data), duck: (d) => S.radio && S.radio.duck(d) });
  if (typeof fetch === "function") fetch(new URL("../../assets/audio/radio/rose/annonces.json", import.meta.url))
    .then((r) => (r.ok ? r.json() : null)).then((d) => a.setData(d)).catch(() => { /* sans annonces, la radio marche */ });
  return a;
}
function updateRadio(dt) {
  if (!S.radio) { S.radio = createRadio(S.ctx, S.nodes.radio, S.noise); S.radio.setRate(S.rate); }
  S.radio.setStation(S.radioOn ? stationById(S.radioId) : null);
  S.radio.setActive(!!G.state.get("inVehicle"));
  S.radio.update();
  if (!S.announcer) S.announcer = createRadioAnnouncer();
  S.announcer.update(dt, { station: S.radioOn ? S.radioId : null, playing: S.radio.playing, volume: S.muted ? 0 : S.volumes.master * S.volumes.radio });
}

// Cycle : stations dans l'ordre, puis « radio éteinte », puis la première. dir = +1 / -1.
function cycleRadio(dir) {
  const n = STATIONS.length;
  let i = S.radioOn ? STATIONS.findIndex((x) => x.id === S.radioId) : -1; // -1 = éteinte
  i = ((i + 1 + dir + (n + 1)) % (n + 1)) - 1;
  setRadio(i < 0 ? null : STATIONS[i].id);
}
function setRadio(id) {
  const st = id ? stationById(id) : null;
  if (id && !st) return false;
  S.radioOn = !!st;
  if (st) S.radioId = st.id;
  G.emit("radio:changed", { station: st ? st.id : null, name: st ? st.name : null });
  return true;
}

// ---------- module ----------
export function init(game) {
  G = game;
  S = newState();

  G.audio = {
    get available() { return !!(globalThis.AudioContext || globalThis.webkitAudioContext); },
    get unlocked() { return S.unlocked; },
    get context() { return S.ctx; },
    get buses() { return S.nodes; },
    get muted() { return S.muted; },
    get ambience() { return S.amb.name; },
    unlock,
    play: (name, opts) => playSound(name, opts),
    sounds: Object.keys(SOUNDS),
    setVolume(bus, value) {
      if (!BUSES.includes(bus)) return false;
      S.volumes[bus] = Math.min(1, Math.max(0, Number(value) || 0));
      applyVolumes();
      return true;
    },
    getVolume: (bus) => S.volumes[bus],
    setMuted(m) { S.muted = !!m; applyVolumes(); },
    radio: {
      stations: STATIONS.map((x) => ({ id: x.id, name: x.name })),
      get current() { return S.radioOn ? S.radioId : null; },
      get playing() { return !!(S.radio && S.radio.playing); },
      set: setRadio, off: () => setRadio(null), next: () => cycleRadio(1), prev: () => cycleRadio(-1),
    },
    stats: () => ({ samples: Object.keys(S.samples || {}), rain: S.rain ? S.rain.level : 0, rate: S.rate, hours: currentHours(), crickets: !!S.crickets, underwater: S.underwater, pending: S.pending.length, radio: S.radioOn ? S.radioId : null, radioPlaying: !!(S.radio && S.radio.playing), unlocked: S.unlocked, state: S.ctx ? S.ctx.state : "none", engineVoices: S.voices.size, oneShots: S.shots.length, ambience: S.amb.name }),
    config: CONFIG,
  };

  // Geste utilisateur : crée et réveille le contexte (retiré dès que le contexte tourne).
  if (typeof window !== "undefined" && window.addEventListener) {
    S.gestureHandler = () => unlock();
    for (const ev of GESTURES) window.addEventListener(ev, S.gestureHandler, { passive: true });
  }

  // Retour sur l'onglet : le navigateur a pu suspendre le contexte (surtout sur mobile) ; on le réveille.
  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden || !S.ctx || S.ctx.state === "running") return;
      const r = S.ctx.resume(); if (r && r.catch) r.catch(() => {});
    });
  }

  const on = (name, fn) => G.on(name, safe(fn));
  const at = (name, opts) => playSound(name, opts);
  const vpos = (id) => { const v = G.vehicles && G.vehicles.get && G.vehicles.get(id); return v ? { x: v.state.x, y: v.state.y, z: v.state.z } : {}; };

  // Demande générique : n'importe quel module peut émettre audio:play { name, x?, y?, z?, … }.
  on("audio:play", (e) => at(e.name, e));

  // Radio : n'importe quel module (entrées, HUD) peut l'actionner par événement.
  on("radio:next", () => cycleRadio(1));
  on("radio:prev", () => cycleRadio(-1));
  on("radio:off", () => setRadio(null));
  on("core:pause", () => S.announcer?.stop()); // la voix de synthèse ne s'arrête pas avec le jeu
  on("radio:set", (e) => setRadio(e.station));

  // Joueur (Cleo). player:splash { speed, position } et player:swim { swimming } sont émis sur main.
  on("player:jump", () => at("jump"));
  on("player:land", (e) => at("land", { speed: e.speed }));
  on("player:damaged", (e) => at("hit", { amount: e.amount }));
  on("player:splash", (e) => at("splash", { speed: e.speed, ...(e.position ? { x: e.position.x, z: e.position.z } : {}) }));
  on("player:swim", (e) => { S.swimming = !!e.swimming; S.swimTimer = 0; });

  // Véhicules (Dante).
  on("vehicle:crash", (e) => at("crash", { speed: e.speed, x: e.x, y: e.y, z: e.z }));
  on("vehicle:tire-burst", (e) => at("tireBurst", vpos(e.vehicleId)));
  on("vehicle:windshield-break", (e) => at("glass", vpos(e.vehicleId)));
  // Sans module combat, on joue l'explosion de Dante ; avec, il la convertit en combat:explosion (sinon : double son).
  on("vehicle:explode", (e) => { if (!G.combat) at("explosion", { x: e.x, y: e.y, z: e.z, maxDist: 500, ref: 50 }); });
  // Armes (Iris) : tir (portée = `noise`), impacts, rechargement, arme vide, explosions.
  on("weapon:fire", (e) => {
    const pos = e.position || e;
    at(weaponSound(e.weaponId), { x: pos.x, z: pos.z, maxDist: Math.max(150, (e.noise || 0) * 2), ref: 25, volume: e.noise === 0 ? 0.3 : 1 });
  });
  on("weapon:hit", (e) => {
    const sound = impactSound(e.kind);
    if (sound && e.point) at(sound, { x: e.point.x, z: e.point.z, maxDist: 60, ref: 10 });
  });
  on("weapon:reload", (e) => { if (e.state === "start") at("reload", e.position ? { x: e.position.x, z: e.position.z, maxDist: 40 } : {}); });
  on("weapon:empty", () => at("dryFire"));
  on("combat:explosion", (e) => {
    const p = e.position || e;
    at("explosion", { x: p.x, y: p.y, z: p.z, maxDist: 500, ref: 50, volume: Math.min(1.4, Math.max(0.6, (e.radius || 6) / 8)) });
  });

  // Piétons (Hugo) : choc d'un véhicule, mort, fuite. Cris limités (3 par 2 s, 0,3 s d'écart) : une foule paniquée ne doit pas couvrir le reste.
  const shout = (name, p) => {
    if (!S.ctx) return;
    const now = S.ctx.currentTime;
    S.shouts = S.shouts.filter((t) => t > now - 2);
    if (S.shouts.length >= 3 || (S.shouts.length && now - S.shouts[S.shouts.length - 1] < 0.3)) return;
    if (at(name, { ...p, maxDist: 45, ref: 6, pitch: 0.8 + Math.random() * 0.7 })) S.shouts.push(now);
  };
  on("ped:hit", (e) => { const p = vpos(e.vehicleId); at("impactBody", { ...p, volume: 1.8, ref: 12, maxDist: 80 }); shout("pedShout", p); });
  on("ped:killed", (e) => { at("impactBody", { x: e.x, z: e.z, volume: 1.2, ref: 10, maxDist: 60 }); shout("pedGrunt", { x: e.x, z: e.z }); });
  on("ped:flee", (e) => shout("pedShout", { x: e.x, z: e.z }));
  // Policiers à pied (Jules) : ordre crié quand un agent sort de sa voiture, chute (choc + gémissement) quand il tombe. Même limiteur de cris que les piétons :
  // une équipe de 5 étoiles qui descend d'un coup ne doit pas faire une chorale.
  on("police:officer-spawn", (e) => { if (typeof e.x === "number") shout("copShout", { x: e.x, z: e.z }); });
  on("police:officer-down", (e) => {
    if (typeof e.x !== "number") return;
    at("impactBody", { x: e.x, z: e.z, volume: 1.2, ref: 10, maxDist: 60 }); shout("pedGrunt", { x: e.x, z: e.z });
  });

  // Sous l'eau (Cleo) : tout s'étouffe. Éclair (Opale) : le tonnerre arrive après la distance / 343 m/s.
  // Capacité spéciale (Cleo) : son à l'activation et à la fin. (Événement pas encore dans `main` au moment de l'écriture.)
  // `special:changed` est émis à chaque variation de jauge (pas de 2 %), pas seulement aux changements d'état : on ne joue le son
  // que sur une TRANSITION de `active`, par personnage (`characterId`, repli sur `kind`).
  on("special:changed", (e) => {
    const key = e.characterId || e.kind || "_";
    const now = !!e.active, before = !!S.special[key];
    S.special[key] = now;
    if (now !== before) at(now ? "specialOn" : "specialOff");
  });
  on("time:update", (e) => { if (typeof e.hours === "number") { S.hours = e.hours; S.hoursFromEvent = true; } });
  on("player:underwater", (e) => { S.underwater = !!e.underwater; if (S.ctx) applyWater(); });
  on("weather:lightning", (e) => {
    if (!S.ctx) return;
    const th = thunderFor({ strength: e.strength, distance: e.distance });
    S.pending.push({ at: S.ctx.currentTime + th.delay, name: "thunder", opts: { level: th.level } });
  });

  on("vehicle:enter", (e) => { if (e.characterId === "player") at("door"); });
  on("vehicle:exit", (e) => { if (e.characterId === "player") at("door"); });
}

export function update(dt) {
  if (!S || !S.ctx) return; // rien avant le geste de l'utilisateur
  if (S.gestureHandler && S.ctx.state === "running") {
    for (const ev of GESTURES) window.removeEventListener(ev, S.gestureHandler);
    S.gestureHandler = null;
  }
  const L = listener();
  if (!L) return;
  S.shots = S.shots.filter((end) => end > S.ctx.currentTime);
  if (S.pending.length) {
    const now = S.ctx.currentTime;
    for (const p of S.pending) if (p.at <= now) playSound(p.name, p.opts);
    S.pending = S.pending.filter((p) => p.at > now);
  }
  updateSlowmo();
  updateVehicles(L);
  updateFootsteps(L, dt);
  updateAmbience(L, dt);
  updateCritters(dt);
  updateRadio(dt);
  if (!S.rain) S.rain = createRain(S.ctx, S.nodes.ambience, S.noise);
  S.rain.update(G.state.get("rain"), !!G.state.get("inVehicle"));
  if (S.swimming) {
    S.swimTimer -= dt;
    if (S.swimTimer <= 0) { S.swimTimer = CONFIG.swimStroke; playSound("stroke"); }
  }
}

// Sauvegarde (Rosa) : seulement les réglages de volume.
export function serialize() { return { volumes: { ...S.volumes }, muted: S.muted, radio: S.radioOn ? S.radioId : null }; }
export function deserialize(data) {
  if (!data || !S) return;
  if (data.volumes) for (const b of BUSES) if (typeof data.volumes[b] === "number") S.volumes[b] = Math.min(1, Math.max(0, data.volumes[b]));
  S.muted = !!data.muted;
  if ("radio" in data) { S.radioOn = !!stationById(data.radio); if (S.radioOn) S.radioId = data.radio; }
  applyVolumes();
}
