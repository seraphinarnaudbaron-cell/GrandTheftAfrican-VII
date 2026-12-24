// Annonces et publicités de la radio (Leo, #457) : lit les textes de Rose (assets/audio/radio/rose/annonces.json) avec la voix de synthèse du
// navigateur (speechSynthesis), sans aucun fichier son. Une annonce toutes les minutes environ pendant que la radio joue ; la musique baisse
// pendant la lecture. Le texte est aussi émis (`radio:annonce`) pour un éventuel sous-titre. Sans voix disponible : l'événement seul.

export const FIRST_DELAY = 20, PERIOD = 60; // secondes de radio écoutée
const MAX_SPEAK = (text) => 4 + text.length * 0.1; // filet de sécurité si `onend` n'arrive jamais

/** Voix française, locale de préférence (les voix distantes envoient le texte à un service externe). */
export function pickVoice(voices) {
  const fr = (voices || []).filter((v) => /^fr\b|^fr[-_]/i.test(v.lang || ""));
  return fr.find((v) => v.localService) || fr[0] || null;
}

/**
 * `synth` : window.speechSynthesis (ou null) ; `Utterance` : SpeechSynthesisUtterance ; `emit(nom, données)` ; `duck(bool)` : baisse la musique.
 * `update(dt, { station, playing, volume })` à chaque image ; `stop()` coupe la voix.
 */
export function createAnnouncer({ synth = null, Utterance = null, emit = () => {}, duck = () => {} } = {}) {
  let data = null, station = null, wait = FIRST_DELAY, left = 0, current = null;
  const index = {}; // prochaine entrée par station

  function stop() {
    if (!current) return;
    current = null; left = 0; duck(false);
    try { synth?.cancel(); } catch { /* navigateur sans voix */ }
  }
  function say(entry, volume) {
    emit("radio:annonce", { station, id: entry.id, type: entry.type, texte: entry.texte });
    const voice = synth && Utterance ? pickVoice(synth.getVoices()) : null;
    if (!voice || !(volume > 0)) return;
    const u = new Utterance(entry.texte);
    u.voice = voice; u.lang = voice.lang; u.volume = Math.min(1, volume);
    const me = (current = {}); left = MAX_SPEAK(entry.texte);
    u.onend = u.onerror = () => { if (current === me) { current = null; left = 0; duck(false); } };
    duck(true);
    synth.speak(u);
  }

  return {
    setData(d) { data = d && d.stations ? d.stations : null; },
    get speaking() { return !!current; },
    stop,
    update(dt, { station: st = null, playing = false, volume = 1 } = {}) {
      if (st !== station) { stop(); station = st; wait = FIRST_DELAY; }
      if (!playing || !station) { stop(); return; }
      if (current) {
        duck(true); // la chaîne musicale a pu être recréée
        if ((left -= dt) <= 0 || volume <= 0) stop();
        return;
      }
      if ((wait -= dt) > 0) return;
      const list = data?.[station];
      if (!list?.length) return;
      const i = index[station] || 0; index[station] = (i + 1) % list.length;
      wait = PERIOD;
      say(list[i], volume);
    },
  };
}
