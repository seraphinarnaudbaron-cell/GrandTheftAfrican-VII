// Modèle des sous-titres et des cinématiques (Kira) : logique pure, sans DOM, testable sous Node.
// Contrat : Issue #87 (proposition de Mona, validée par D4) :
//   dialogue:line { id, mission, speaker, text, duration, voice? } : une ligne de sous-titre pendant `duration` s de jeu
//   dialogue:clear {}                                               : efface la ligne en cours
//   cutscene:start { id, mission } / cutscene:end { id, mission }   : le HUD se masque / se réaffiche
// Mona gère le temps et l'ordre ; ici on ne fait qu'afficher. Une nouvelle ligne remplace la précédente.

export const DIALOGUE_CONFIG = {
  fadeIn: 0.15,          // s
  fadeOut: 0.3,          // s
  defaultDuration: 3,    // s, si `duration` est absente ou invalide
  minDuration: 1,        // s : une ligne reste au moins ce temps (lisibilité), quelle que soit `duration`
  maxChars: 400,         // texte tronqué au-delà (une ligne ne doit pas couvrir l'écran)
  // Couleurs du nom du locuteur, toutes claires : contraste ≥ 4,5 pour 1 même sur une scène blanche (fond effectif #404040), voir test.
  speakerColors: ["#ffd166", "#7fe0c3", "#8ab4ff", "#ff9e9e", "#d9a6ff", "#a8e87c"],
};

const isNum = (v) => typeof v === "number" && isFinite(v);
const clamp01 = (v) => (v > 1 ? 1 : v > 0 ? v : 0);

/** Même locuteur → même couleur, d'une session à l'autre (hachage simple du nom). */
export function speakerColor(name, palette = DIALOGUE_CONFIG.speakerColors) {
  let h = 0;
  for (const ch of String(name || "")) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return palette[h % palette.length];
}

/** deps.paused() → vrai pendant la pause : la ligne ne s'écoule pas (le HUD reçoit le dt réel). */
export function createDialogueModel(config = DIALOGUE_CONFIG, deps = {}) {
  const view = { subtitle: null, cutscene: false };
  let line = null;       // { id, speaker, text, color, duration, age }
  let cutscene = null;   // id de la cinématique en cours, ou null
  let enabled = true;    // option d'accessibilité : sous-titres affichés (voir game.ui.setSubtitles)

  function onLine(d) {
    if (!d || typeof d.text !== "string" || !d.text.trim()) return;
    const text = d.text.length > config.maxChars ? d.text.slice(0, config.maxChars - 1) + "…" : d.text;
    const duration = isNum(d.duration) && d.duration > 0 ? d.duration : config.defaultDuration;
    const speaker = typeof d.speaker === "string" ? d.speaker : "";
    line = { id: d.id, speaker, text, color: speakerColor(speaker, config.speakerColors), duration: Math.max(duration, config.minDuration), age: 0 };
  }
  function onClear() { if (line) line.age = Math.max(line.age, line.duration); } // fondu de sortie, pas de coupure sèche
  function onCutsceneStart(d) { cutscene = d && d.id !== undefined ? d.id : true; }
  function onCutsceneEnd(d) {
    if (cutscene === null) return;
    if (d && d.id !== undefined && cutscene !== true && d.id !== cutscene) return; // fin d'une autre cinématique : ignorée
    cutscene = null;
  }
  function setEnabled(v) { enabled = !!v; }

  function tick(dt) {
    dt = isNum(dt) ? dt : 0;
    const paused = !!(deps.paused && deps.paused());
    if (line && !paused) {
      line.age += dt;
      if (line.age >= line.duration + config.fadeOut) line = null;
    }
    view.cutscene = cutscene !== null;
    if (line && enabled) {
      const out = line.age > line.duration ? 1 - (line.age - line.duration) / config.fadeOut : 1;
      view.subtitle = { speaker: line.speaker, text: line.text, color: line.color, alpha: clamp01(Math.min(line.age / config.fadeIn, out)) };
    } else view.subtitle = null;
    return view;
  }

  return { view, onLine, onClear, onCutsceneStart, onCutsceneEnd, setEnabled, tick, get enabled() { return enabled; }, get inCutscene() { return cutscene !== null; } };
}
