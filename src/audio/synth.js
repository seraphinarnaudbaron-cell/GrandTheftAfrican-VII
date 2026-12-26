// Audio (Leo) : sons SYNTHÉTISÉS avec Web Audio (aucun fichier, aucun son du vrai jeu).
// Toutes les fonctions prennent le contexte `ctx` en paramètre : testable avec un faux contexte.

const rnd = (a, b) => a + Math.random() * (b - a);

// 2 s de bruit blanc, partagé par tous les sons.
export function createNoiseBuffer(ctx) {
  const n = Math.floor(ctx.sampleRate * 2);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

const env = (g, t, peak, attack, dur) => {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
};

// Rafale de bruit filtré (f0 → f1 pendant `dur`). Renvoie la fin du son.
export function noiseBurst(ctx, out, noise, t, { dur = 0.1, type = "lowpass", f0 = 800, f1 = f0, q = 0.7, peak = 0.5, attack = 0.004 } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const flt = ctx.createBiquadFilter();
  flt.type = type; flt.Q.value = q;
  flt.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) flt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ctx.createGain();
  env(g, t, peak, attack, dur);
  src.connect(flt); flt.connect(g); g.connect(out);
  src.start(t, rnd(0, Math.max(0, noise.duration - dur - 0.05)));
  src.stop(t + dur + 0.02);
  return t + dur + 0.02;
}

// Note simple (f0 → f1 pendant `dur`).
export function tone(ctx, out, t, { type = "sine", f0 = 200, f1 = f0, dur = 0.2, peak = 0.4, attack = 0.004 } = {}) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + dur);
  const g = ctx.createGain();
  env(g, t, peak, attack, dur);
  osc.connect(g); g.connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.02);
  return t + dur + 0.02;
}


// Voix simplifiée : dents de scie + vibrato → deux filtres passe-bande (formants) + un peu de souffle.
function voice(ctx, out, noise, t, { f0, rise, dur, f1, f2, peak }) {
  const osc = ctx.createOscillator(); osc.type = "sawtooth";
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.linearRampToValueAtTime(f0 * rise, t + dur * 0.4);
  osc.frequency.linearRampToValueAtTime(f0 * rise * 0.9, t + dur);
  const vib = ctx.createOscillator(); vib.frequency.value = 6;
  const vibG = ctx.createGain(); vibG.gain.value = f0 * 0.03;
  vib.connect(vibG); vibG.connect(osc.frequency);
  const g = ctx.createGain(); env(g, t, peak, 0.03, dur);
  for (const [f, lvl] of [[f1, 1], [f2, 0.6]]) {
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f; bp.Q.value = 5;
    const bg = ctx.createGain(); bg.gain.value = lvl;
    osc.connect(bp); bp.connect(bg); bg.connect(g);
  }
  g.connect(out);
  noiseBurst(ctx, out, noise, t, { dur: dur * 0.8, type: "bandpass", f0: 2500, q: 1, peak: peak * 0.12, attack: 0.03 });
  osc.start(t); vib.start(t); osc.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
  return t + dur + 0.05;
}

const lvl = (x, lo, hi) => Math.min(1, Math.max(0, (x - lo) / (hi - lo)));

// Sons ponctuels : (ctx, out, noise, t, opts) → temps de fin. `opts.level` (0..1) règle l'intensité.
export const SOUNDS = {
  footstep(ctx, out, n, t, { surface = "pavement", level = 1, foot = 0 } = {}) {
    const j = 1 + (foot ? 0.08 : -0.08) + rnd(-0.05, 0.05);
    if (surface === "sand")  return noiseBurst(ctx, out, n, t, { dur: 0.14, f0: 900 * j, f1: 250, peak: 0.20 * level });
    if (surface === "grass") return noiseBurst(ctx, out, n, t, { dur: 0.12, f0: 1200 * j, f1: 300, peak: 0.25 * level });
    tone(ctx, out, t, { f0: 95 * j, f1: 50, dur: 0.08, peak: 0.22 * level });
    return noiseBurst(ctx, out, n, t, { dur: 0.09, f0: 1800 * j, f1: 400, peak: 0.32 * level });
  },
  jump(ctx, out, n, t, { level = 1 } = {}) {
    return noiseBurst(ctx, out, n, t, { dur: 0.12, f0: 700, f1: 300, peak: 0.18 * level });
  },
  land(ctx, out, n, t, { speed = 4 } = {}) {
    const l = Math.max(0.15, lvl(speed, 0, 12));
    tone(ctx, out, t, { f0: 85, f1: 40, dur: 0.18, peak: 0.5 * l });
    return noiseBurst(ctx, out, n, t, { dur: 0.12, f0: 800, f1: 250, peak: 0.3 * l });
  },
  hit(ctx, out, n, t, { amount = 10 } = {}) {
    const l = Math.max(0.3, lvl(amount, 0, 40));
    tone(ctx, out, t, { f0: 150, f1: 60, dur: 0.25, peak: 0.5 * l });
    return noiseBurst(ctx, out, n, t, { dur: 0.15, type: "bandpass", f0: 450, f1: 300, q: 1, peak: 0.35 * l });
  },
  crash(ctx, out, n, t, { speed = 10 } = {}) {
    const l = Math.max(0.2, lvl(speed, 0, 25));
    tone(ctx, out, t, { f0: 70, f1: 35, dur: 0.4, peak: 0.6 * l });
    noiseBurst(ctx, out, n, t, { dur: 0.25, type: "bandpass", f0: 2200, f1: 900, q: 1.2, peak: 0.3 * l });
    return noiseBurst(ctx, out, n, t, { dur: 0.6, f0: 3000, f1: 300, peak: 0.8 * l });
  },
  tireBurst(ctx, out, n, t) {
    tone(ctx, out, t, { f0: 120, f1: 50, dur: 0.15, peak: 0.4 });
    noiseBurst(ctx, out, n, t, { dur: 0.25, f0: 5000, f1: 500, peak: 0.7 });
    return noiseBurst(ctx, out, n, t + 0.05, { dur: 0.6, type: "highpass", f0: 4000, peak: 0.15 });
  },
  glass(ctx, out, n, t) {
    noiseBurst(ctx, out, n, t, { dur: 0.5, type: "highpass", f0: 6000, f1: 3000, peak: 0.5 });
    for (let i = 0; i < 4; i++) tone(ctx, out, t + rnd(0, 0.25), { type: "triangle", f0: rnd(2500, 4500), dur: 0.08, peak: 0.08 });
    return t + 0.6;
  },
  explosion(ctx, out, n, t) {
    tone(ctx, out, t, { f0: 55, f1: 25, dur: 1.2, peak: 0.9, attack: 0.01 });
    noiseBurst(ctx, out, n, t + 0.12, { dur: 1.0, f0: 600, f1: 40, peak: 0.6 });
    return noiseBurst(ctx, out, n, t, { dur: 1.4, f0: 1800, f1: 60, peak: 1.0, attack: 0.01 });
  },
  splash(ctx, out, n, t, { speed = 5 } = {}) {
    const l = Math.max(0.25, lvl(speed, 0, 12));
    return noiseBurst(ctx, out, n, t, { dur: 0.5, type: "bandpass", f0: 1500, f1: 500, q: 0.8, peak: 0.5 * l });
  },
  stroke(ctx, out, n, t) {
    return noiseBurst(ctx, out, n, t, { dur: 0.35, type: "bandpass", f0: 900, f1: 400, q: 0.8, peak: 0.18 });
  },
  door(ctx, out, n, t) {
    tone(ctx, out, t, { f0: 150, f1: 70, dur: 0.1, peak: 0.4 });
    return noiseBurst(ctx, out, n, t, { dur: 0.08, f0: 1200, f1: 400, peak: 0.25 });
  },
  // ---- Armes (Iris) : un coup de feu = claquement (bruit large) + corps grave + queue de salle.
  gunPistol(ctx, out, n, t) {
    tone(ctx, out, t, { f0: 180, f1: 60, dur: 0.12, peak: 0.6 });
    noiseBurst(ctx, out, n, t, { dur: 0.35, f0: 900, f1: 200, peak: 0.22 });
    return noiseBurst(ctx, out, n, t, { dur: 0.09, type: "bandpass", f0: 1800, f1: 1000, q: 0.5, peak: 0.9, attack: 0.001 });
  },
  gunSmg(ctx, out, n, t) {
    tone(ctx, out, t, { f0: 220, f1: 90, dur: 0.08, peak: 0.5 });
    noiseBurst(ctx, out, n, t, { dur: 0.2, f0: 1100, f1: 250, peak: 0.18 });
    return noiseBurst(ctx, out, n, t, { dur: 0.06, type: "bandpass", f0: 2200, f1: 1200, q: 0.5, peak: 0.8, attack: 0.001 });
  },
  gunRifle(ctx, out, n, t) {
    tone(ctx, out, t, { f0: 140, f1: 45, dur: 0.18, peak: 0.8 });
    noiseBurst(ctx, out, n, t, { dur: 0.5, f0: 800, f1: 150, peak: 0.28 });
    return noiseBurst(ctx, out, n, t, { dur: 0.12, type: "bandpass", f0: 1600, f1: 800, q: 0.5, peak: 1.0, attack: 0.001 });
  },
  gunSniper(ctx, out, n, t) {
    tone(ctx, out, t, { f0: 100, f1: 32, dur: 0.3, peak: 0.95 });
    noiseBurst(ctx, out, n, t, { dur: 1.1, f0: 700, f1: 90, peak: 0.4 });
    return noiseBurst(ctx, out, n, t, { dur: 0.15, type: "bandpass", f0: 1400, f1: 600, q: 0.5, peak: 1.0, attack: 0.001 });
  },
  gunShotgun(ctx, out, n, t) {
    tone(ctx, out, t, { f0: 90, f1: 35, dur: 0.25, peak: 0.9 });
    noiseBurst(ctx, out, n, t, { dur: 0.6, f0: 700, f1: 120, peak: 0.3 });
    return noiseBurst(ctx, out, n, t, { dur: 0.2, f0: 3000, f1: 300, peak: 1.0, attack: 0.001 });
  },
  rpgLaunch(ctx, out, n, t) {
    tone(ctx, out, t, { f0: 70, f1: 40, dur: 0.5, peak: 0.6, attack: 0.03 });
    return noiseBurst(ctx, out, n, t, { dur: 0.9, type: "bandpass", f0: 400, f1: 2200, q: 0.7, peak: 0.55, attack: 0.05 });
  },
  meleeSwing(ctx, out, n, t) {
    return noiseBurst(ctx, out, n, t, { dur: 0.2, type: "bandpass", f0: 900, f1: 2200, q: 0.8, peak: 0.28, attack: 0.06 });
  },
  reload(ctx, out, n, t) { // chargeur retiré puis remis : deux clics
    noiseBurst(ctx, out, n, t, { dur: 0.04, type: "highpass", f0: 3000, peak: 0.4 });
    tone(ctx, out, t, { type: "square", f0: 900, f1: 500, dur: 0.04, peak: 0.12 });
    noiseBurst(ctx, out, n, t + 0.45, { dur: 0.05, type: "highpass", f0: 2200, peak: 0.5 });
    return tone(ctx, out, t + 0.45, { type: "square", f0: 600, f1: 300, dur: 0.06, peak: 0.15 });
  },
  dryFire(ctx, out, n, t) {
    noiseBurst(ctx, out, n, t, { dur: 0.03, type: "highpass", f0: 3500, peak: 0.4 });
    return tone(ctx, out, t, { type: "square", f0: 1200, f1: 700, dur: 0.03, peak: 0.1 });
  },
  impactBody(ctx, out, n, t) {
    tone(ctx, out, t, { f0: 120, f1: 55, dur: 0.1, peak: 0.4 });
    return noiseBurst(ctx, out, n, t, { dur: 0.08, f0: 700, f1: 250, peak: 0.25 });
  },
  impactMetal(ctx, out, n, t) {
    tone(ctx, out, t, { type: "triangle", f0: 1900, f1: 1000, dur: 0.18, peak: 0.18 });
    return noiseBurst(ctx, out, n, t, { dur: 0.05, type: "highpass", f0: 4000, peak: 0.3 });
  },
  impactHard(ctx, out, n, t) {
    tone(ctx, out, t, { f0: 220, f1: 100, dur: 0.08, peak: 0.25 });
    return noiseBurst(ctx, out, n, t, { dur: 0.1, type: "bandpass", f0: 2200, f1: 800, q: 0.8, peak: 0.3 });
  },
  impactWood(ctx, out, n, t) { // balle ou coup dans un tronc : « toc » grave et court, puis éclat d'écorce (#340)
    tone(ctx, out, t, { type: "triangle", f0: 330, f1: 150, dur: 0.09, peak: 0.35 });
    return noiseBurst(ctx, out, n, t, { dur: 0.07, type: "bandpass", f0: 1100, f1: 500, q: 1.4, peak: 0.35 });
  },
  // Oiseau : 2 à 4 notes courtes qui glissent (jour, campagne et banlieue). `pitch` varie l'espèce.
  bird(ctx, out, n, t, { pitch = 1 } = {}) {
    let tt = t;
    for (let i = 0, k = 2 + Math.floor(rnd(0, 3)); i < k; i++) {
      const f0 = rnd(2200, 4200) * pitch;
      tone(ctx, out, tt, { f0, f1: f0 * rnd(0.7, 1.5), dur: rnd(0.05, 0.1), peak: 0.5, attack: 0.005 });
      tt += rnd(0.08, 0.16);
    }
    return tt + 0.1;
  },
  // Voix de piéton (Hugo) : source en dents de scie à vibrato filtrée par deux formants (voyelle « a »), `pitch` = voix.
  pedShout(ctx, out, n, t, { pitch = 1 } = {}) { return voice(ctx, out, n, t, { f0: 200 * pitch, rise: 1.3, dur: 0.5, f1: 850, f2: 1300, peak: 0.5 }); },
  pedGrunt(ctx, out, n, t, { pitch = 1 } = {}) { return voice(ctx, out, n, t, { f0: 130 * pitch, rise: 0.85, dur: 0.22, f1: 500, f2: 950, peak: 0.5 }); },
  // Voix de policier à pied (Jules) : même source que les piétons, plus grave et voyelle « o » (« Police ! »), `pitch` = voix.
  copShout(ctx, out, n, t, { pitch = 1 } = {}) { return voice(ctx, out, n, t, { f0: 120 * pitch, rise: 1.15, dur: 0.6, f1: 560, f2: 1000, peak: 0.5 }); },
  // Capacité spéciale (Cleo) : montée (activation) ou descente (fin) de l'effet, avec un souffle.
  specialOn(ctx, out, n, t) {
    tone(ctx, out, t, { type: "sawtooth", f0: 120, f1: 700, dur: 0.5, peak: 0.25, attack: 0.05 });
    return noiseBurst(ctx, out, n, t, { dur: 0.5, type: "bandpass", f0: 400, f1: 3000, q: 0.8, peak: 0.3, attack: 0.1 });
  },
  specialOff(ctx, out, n, t) {
    tone(ctx, out, t, { type: "sawtooth", f0: 600, f1: 90, dur: 0.6, peak: 0.22, attack: 0.02 });
    return noiseBurst(ctx, out, n, t, { dur: 0.6, type: "bandpass", f0: 2500, f1: 300, q: 0.8, peak: 0.25, attack: 0.02 });
  },
  // Tonnerre (Opale) : grondement long + craquements d'autant plus nets que l'éclair est proche (level 0..1).
  thunder(ctx, out, n, t, { level = 0.6 } = {}) {
    noiseBurst(ctx, out, n, t, { dur: 3.5, f0: 320, f1: 40, peak: 0.8 * level, attack: 0.15 });
    noiseBurst(ctx, out, n, t + 0.6, { dur: 2.5, f0: 200, f1: 35, peak: 0.5 * level, attack: 0.3 });
    if (level > 0.6) for (let i = 0; i < 3; i++) noiseBurst(ctx, out, n, t + i * 0.18, { dur: 0.2, type: "bandpass", f0: 1500, f1: 400, q: 0.8, peak: 0.35 * level });
    return t + 4;
  },
};

// Voix continue d'un véhicule : moteur (2 oscillateurs + filtre), dérapage (bruit), klaxon, sirène, et selon le profil de
// la famille (voir ENGINE_PROFILES dans mix.js) : claquement/galop (modulation d'amplitude à la cadence de tir), sifflement
// de turbo, souffle d'admission. apply(p) reçoit les paramètres de `engineParams` ; stop() la coupe en douceur.
export function createEngineVoice(ctx, out, noise, profile = {}, bank = null, engine = 'voiture') {
  const prof = { wave: "sawtooth", rumble: 0, whine: 0, roar: 0, horn: { f1: 420, f2: 530, wave: "square", cutoff: 1800 }, ...profile };
  const now = () => ctx.currentTime;
  const mk = (type) => { const o = ctx.createOscillator(); o.type = type; return o; };
  const mkGain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };

  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  const master = mkGain(1);
  if (pan) { master.connect(pan); pan.connect(out); } else master.connect(out);

  // Moteur ; si la famille « claque » (diesel, V8 au ralenti), une modulation d'amplitude à la cadence de tir s'intercale.
  const o1 = mk(prof.wave), o2 = mk("square");
  const g2 = mkGain(0.3);
  const flt = ctx.createBiquadFilter(); flt.type = "lowpass"; flt.Q.value = 1.2;
  const engineNode = mkGain(0);
  const engineGain = engineNode.gain;
  o1.connect(flt); o2.connect(g2); g2.connect(flt); flt.connect(engineNode);
  let am = null, lfo = null, lfoG = null;
  if (prof.rumble > 0) {
    am = mkGain(1); lfo = mk("sine"); lfo.frequency.value = 30; lfoG = mkGain(0);
    lfo.connect(lfoG); lfoG.connect(am.gain); engineNode.connect(am); am.connect(master);
  } else engineNode.connect(master);

  // Sifflement de turbo / compresseur
  let wosc = null, wgain = null;
  if (prof.whine > 0) { wosc = mk("sine"); wosc.frequency.value = 2500; wgain = mkGain(0); wosc.connect(wgain); wgain.connect(master); }

  // Souffle d'admission (bruit filtré qui monte avec le régime)
  let rsrc = null, rflt = null, rgain = null;
  if (prof.roar > 0) {
    rsrc = ctx.createBufferSource(); rsrc.buffer = noise; rsrc.loop = true;
    rflt = ctx.createBiquadFilter(); rflt.type = "bandpass"; rflt.frequency.value = 600; rflt.Q.value = 0.8;
    rgain = mkGain(0); rsrc.connect(rflt); rflt.connect(rgain); rgain.connect(master);
  }

  // Dérapage
  const nsrc = ctx.createBufferSource(); nsrc.buffer = noise; nsrc.loop = true;
  const nflt = ctx.createBiquadFilter(); nflt.type = "bandpass"; nflt.frequency.value = 1800; nflt.Q.value = 3; // crissement plus tonal qu'un souffle
  const skid = mkGain(0);
  nsrc.connect(nflt); nflt.connect(skid); skid.connect(master);

  // Klaxon (deux notes, propres à la famille) et sirène (triangle balayé, voir `apply`)
  const h1 = mk(prof.horn.wave), h2 = mk(prof.horn.wave);
  h1.frequency.value = prof.horn.f1; h2.frequency.value = prof.horn.f2;
  const hflt = ctx.createBiquadFilter(); hflt.type = "lowpass"; hflt.frequency.value = prof.horn.cutoff;
  const horn = mkGain(0);
  h1.connect(hflt); h2.connect(hflt); hflt.connect(horn); horn.connect(master);
  const sir = mk("triangle"); sir.frequency.value = 900;
  const siren = mkGain(0);
  sir.connect(siren); siren.connect(master);

  const all = [o1, o2, nsrc, h1, h2, sir, lfo, wosc, rsrc].filter(Boolean);
  all.forEach((x) => x.start());

  // Sons réels (#642) : chaque boucle remplace sa version synthétique dès que son fichier est décodé.
  const layers = {};
  function sample(name) {
    const s = bank?.[name];
    if (!s) return null;
    if (!layers[name]) {
      const src = ctx.createBufferSource(); src.buffer = s.buffer; src.loop = true;
      const g = mkGain(0); src.connect(g); g.connect(master); src.start(); all.push(src);
      layers[name] = { src, gain: g.gain, level: s.level };
    }
    return layers[name];
  }
  let stopped = false, dipUntil = 0;

  return {
    // Changement de rapport : le moteur « lâche » un instant.
    shift() { dipUntil = now() + 0.14; },
    apply(p) {
      if (stopped) return;
      const t = now();
      o1.frequency.setTargetAtTime(p.freq, t, 0.04);
      o2.frequency.setTargetAtTime(p.freq * 2, t, 0.04);
      g2.gain.setTargetAtTime(p.sub, t, 0.1);
      flt.frequency.setTargetAtTime(p.cutoff, t, 0.05);
      const gain = t < dipUntil ? p.gain * 0.35 : p.gain;
      const real = sample(engine);
      if (real) { real.gain.setTargetAtTime(gain * real.level * 1.6, t, 0.03); real.src.playbackRate.setTargetAtTime(p.playback || 1, t, 0.05); }
      engineGain.setTargetAtTime(real ? 0 : gain, t, 0.03);
      if (am) {
        const d = p.rumbleDepth || 0;
        am.gain.setTargetAtTime(1 - d / 2, t, 0.05);
        lfoG.gain.setTargetAtTime(d / 2, t, 0.05);
        lfo.frequency.setTargetAtTime(p.rumbleHz || 30, t, 0.05);
      }
      if (wosc) { wosc.frequency.setTargetAtTime(p.whineHz || 2500, t, 0.08); wgain.gain.setTargetAtTime(real ? 0 : p.whine || 0, t, 0.08); }
      if (rsrc) { rflt.frequency.setTargetAtTime(p.roarHz || 600, t, 0.08); rgain.gain.setTargetAtTime(real ? 0 : (p.roar || 0) * 5, t, 0.08); } // x5 : filtre étroit
      const tyres = p.skid > 0 || layers.pneus ? sample("pneus") : null;
      if (tyres) tyres.gain.setTargetAtTime(p.skid * 0.6 * tyres.level, t, 0.06);
      skid.gain.setTargetAtTime(tyres ? 0 : p.skid * 3, t, 0.06); // x3 : le filtre étroit ne laisse passer que ~3 % de la puissance du bruit
      const beep = p.horn > 0 || layers.klaxon ? sample("klaxon") : null;
      if (beep) { beep.gain.setTargetAtTime(p.horn * beep.level, t, 0.02); beep.src.playbackRate.setTargetAtTime(p.hornRate || 1, t, 0.02); }
      horn.gain.setTargetAtTime(beep ? 0 : p.horn, t, 0.02);
      siren.gain.setTargetAtTime(p.siren, t, 0.03);
      if (p.siren > 0) sir.frequency.setTargetAtTime(900 + 350 * Math.sin(t * 5), t, 0.03); // wail
      if (pan) pan.pan.setTargetAtTime(p.pan, t, 0.05);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      const t = now();
      master.gain.setTargetAtTime(0, t, 0.05);
      all.forEach((x) => { try { x.stop(t + 0.4); } catch { /* déjà arrêté */ } });
    },
  };
}

// Couche d'ambiance : bruit filtré en boucle, houle/rafales par LFO. Fondu entrant et sortant.
export function createAmbienceLayer(ctx, out, noise, spec) {
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
  const flt = ctx.createBiquadFilter(); flt.type = spec.type; flt.frequency.value = spec.f; flt.Q.value = spec.q;
  const g = ctx.createGain(); g.gain.value = 0;
  const trim = ctx.createGain(); trim.gain.value = 1; // réglage selon l'heure (ville plus calme la nuit)
  src.connect(flt); flt.connect(g); g.connect(trim); trim.connect(out);
  let lfo = null, lfoGain = null;
  if (spec.lfoRate > 0) {
    lfo = ctx.createOscillator(); lfo.frequency.value = spec.lfoRate;
    lfoGain = ctx.createGain(); lfoGain.gain.value = spec.level * spec.lfoDepth;
    lfo.connect(lfoGain); lfoGain.connect(g.gain);
    lfo.start();
  }
  src.start();
  g.gain.setTargetAtTime(spec.level, t, 0.8);
  return {
    setTrim(v) { trim.gain.setTargetAtTime(v, ctx.currentTime, 1.5); },
    stop() {
      const now = ctx.currentTime, end = now + 3.5;
      g.gain.setTargetAtTime(0, now, 0.7);
      if (lfoGain) lfoGain.gain.setTargetAtTime(0, now, 0.7);
      try { src.stop(end); if (lfo) lfo.stop(end); } catch { /* déjà arrêté */ }
    },
  };
}

// Grillons (nuit) : un sinus aigu haché très vite (pulsations) puis par séquences (≈ 2 par seconde).
export function createCricketLayer(ctx, out) {
  const osc = ctx.createOscillator(); osc.type = "sine"; osc.frequency.value = 4300;
  const pulse = ctx.createGain(); pulse.gain.value = 0.5;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 32;
  const lfoG = ctx.createGain(); lfoG.gain.value = 0.5; lfo.connect(lfoG); lfoG.connect(pulse.gain);
  const gate = ctx.createGain(); gate.gain.value = 0.5;
  const slow = ctx.createOscillator(); slow.frequency.value = 2.2;
  const slowG = ctx.createGain(); slowG.gain.value = 0.5; slow.connect(slowG); slowG.connect(gate.gain);
  const level = ctx.createGain(); level.gain.value = 0;
  osc.connect(pulse); pulse.connect(gate); gate.connect(level); level.connect(out);
  [osc, lfo, slow].forEach((x) => x.start());
  return {
    setLevel(v) { level.gain.setTargetAtTime(v * 0.14, ctx.currentTime, 1.5); },
    stop() {
      const t = ctx.currentTime;
      level.gain.setTargetAtTime(0, t, 0.5);
      for (const x of [osc, lfo, slow]) { try { x.stop(t + 3); } catch { /* déjà arrêté */ } }
    },
  };
}
