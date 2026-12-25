// Son de pluie (Leo) : bruit filtré en boucle, synthétisé, dont le niveau suit `game.state.rain` (0..1, météo d'Opale, déjà lissée).
// En voiture : plus sourd et un peu moins fort. Créé seulement quand il pleut, détruit au retour du sec.

/** Niveau et coupure du filtre selon la pluie et l'abri. Fonction pure. */
export function rainParams(rain, inVehicle) {
  const r = Math.min(1, Math.max(0, Number(rain) || 0));
  if (r < 0.01) return { gain: 0, cutoff: 0 };
  return { gain: 0.32 * Math.pow(r, 0.8) * (inVehicle ? 0.7 : 1), cutoff: inVehicle ? 1400 : 3000 + 4000 * r };
}

export function createRain(ctx, out, noise) {
  let layer = null;
  return {
    get playing() { return !!layer; },
    get level() { return layer ? layer.target : 0; },
    update(rain, inVehicle) {
      const { gain, cutoff } = rainParams(rain, inVehicle);
      const t = ctx.currentTime;
      if (!gain) {
        if (layer) { layer.gain.gain.setTargetAtTime(0, t, 0.3); layer.src.stop(t + 2); layer = null; }
        return;
      }
      if (!layer) {
        const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
        const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 400;
        const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = cutoff;
        const g = ctx.createGain(); g.gain.value = 0;
        src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(out); src.start(t);
        layer = { src, lp, gain: g, target: -1, cutoff: -1 };
      }
      // On ne reprogramme que sur un changement : update() passe à chaque image.
      if (Math.abs(gain - layer.target) > 0.005) { layer.target = gain; layer.gain.gain.setTargetAtTime(gain, t, 0.5); }
      if (Math.abs(cutoff - layer.cutoff) > 50) { layer.cutoff = cutoff; layer.lp.frequency.setTargetAtTime(cutoff, t, 0.2); }
    },
  };
}
