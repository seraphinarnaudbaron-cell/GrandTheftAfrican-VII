// Radio (Leo) : joue la musique générée par music.js avec Web Audio, sur le bus `radio`.
// On ordonnance un peu à l'avance (update() appelé à chaque image), sans timer.

import { stepEvents, midiToFreq } from "./music.js";
import { noiseBurst, tone } from "./synth.js";

const LOOKAHEAD = 0.3; // s programmées à l'avance

export function createRadio(ctx, out, noise) {
  let station = null; // station choisie (même si la radio ne joue pas)
  let active = false; // le joueur est-il dans un véhicule ?
  let chain = null;   // { gain } de la station en cours de lecture
  let ducked = false; // annonce en cours : musique en retrait
  let step = 0, next = 0, rate = 1; // rate < 1 : ralenti (musique plus lente et plus grave, comme une bande qui ralentit)

  function makeChain() {
    const gain = ctx.createGain(); gain.gain.value = 0;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 90;   // haut-parleur de voiture :
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 7500;  // pas de grave ni d'aigu extrêmes
    gain.connect(hp); hp.connect(lp); lp.connect(out);
    gain.gain.setTargetAtTime(ducked ? 0.15 : 0.6, ctx.currentTime, 0.12);
    return { gain };
  }
  function drop() {
    if (!chain) return;
    chain.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    chain = null;
  }
  function start(withStatic) {
    drop();
    if (!station || !active) return;
    chain = makeChain();
    step = 0; next = ctx.currentTime + 0.05;
    if (withStatic) noiseBurst(ctx, out, noise, ctx.currentTime, { dur: 0.25, type: "bandpass", f0: 2500, q: 0.5, peak: 0.12 });
  }

  // Nappe tenue : attaque douce, palier, relâchement (l'enveloppe de tone() décroît trop vite pour ça).
  function pad(st, chord, t, len) {
    const flt = ctx.createBiquadFilter(); flt.type = "lowpass"; flt.frequency.value = st.pad.cutoff; flt.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.045, t + 0.12);
    g.gain.setValueAtTime(0.045, t + len - 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + len);
    flt.connect(g); g.connect(chain.gain);
    for (const m of chord) {
      const o = ctx.createOscillator(); o.type = st.pad.wave; o.frequency.value = midiToFreq(m) * rate;
      o.connect(flt); o.start(t); o.stop(t + len + 0.02);
    }
  }

  // Un pas de musique à l'instant t.
  function play(st, e, t, dur) {
    const dest = chain.gain;
    if (e.kick) tone(ctx, dest, t, { f0: 150 * rate, f1: 45 * rate, dur: 0.22, peak: 0.9 });
    if (e.snare) {
      noiseBurst(ctx, dest, noise, t, { dur: 0.15, type: "bandpass", f0: 1800, q: 0.8, peak: 0.35 });
      tone(ctx, dest, t, { f0: 190, f1: 120, dur: 0.1, peak: 0.25 });
    }
    if (e.hat) noiseBurst(ctx, dest, noise, t, { dur: 0.04, type: "highpass", f0: 7000, peak: 0.12 * e.hat });
    if (e.bass !== null) tone(ctx, dest, t, { type: "sawtooth", f0: midiToFreq(e.bass) * rate, dur: dur * 1.8, peak: 0.28 });
    if (e.chord) pad(st, e.chord, t, dur * 16);
    if (e.lead !== null) tone(ctx, dest, t, { type: st.lead.wave, f0: midiToFreq(e.lead) * rate, dur: dur * 1.5, peak: 0.1 });
  }

  return {
    get station() { return station; },
    get playing() { return !!chain; },
    setStation(st) {
      if (st === station) return;
      station = st;
      start(active); // bruit de changement de fréquence seulement si ça jouait
    },
    duck(d) {
      d = !!d;
      if (d === ducked) return;
      ducked = d;
      if (chain) chain.gain.gain.setTargetAtTime(ducked ? 0.15 : 0.6, ctx.currentTime, 0.2);
    },
    setRate(r) { rate = Math.max(0.3, Math.min(1, r)); },
    setActive(a) {
      a = !!a;
      if (a === active) return;
      active = a;
      if (active) start(false); else drop();
    },
    update() {
      if (!chain || !station) return;
      const dur = 60 / station.bpm / 4 / rate;
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05; // onglet en pause : on repart sans rattraper
      while (next < ctx.currentTime + LOOKAHEAD) {
        const t = next + (step % 2 ? station.swing * dur : 0);
        play(station, stepEvents(station, step), t, dur);
        step++; next += dur;
      }
    },
  };
}
