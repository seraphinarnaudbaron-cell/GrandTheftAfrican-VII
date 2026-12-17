// Personnages (Kira) : jauge de capacité spéciale, fondu de changement et messages de refus. Logique pure, sans DOM.
// Contrats de Cleo (claude/cleo.md) : game.player.special, character:switching / switched / switch-denied, special:denied.

export const CHARACTER_CONFIG = {
  characters: [ // ordre d'affichage sur la roue
    { id: "michael", name: "Michael" },
    { id: "franklin", name: "Franklin" },
    { id: "trevor", name: "Trevor" },
  ],
  fadeOut: 0.45,     // secondes pour revenir du noir
  fadeTimeout: 1,    // secondes au noir, au-delà de la transition, sans character:switched : on rouvre
  noticeHold: 2.2,
  noticeFade: 0.4,
  switchDenied: {    // les autres raisons (same, busy, dead, unknown, cancelled) restent silencieuses
    wanted: "Changement impossible : vous êtes recherché",
    locked: "Changement de personnage indisponible",
  },
  specialDenied: {
    gauge: "Capacité spéciale : jauge insuffisante",
    context: "Capacité spéciale indisponible ici",
  },
};

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function createCharacterModel(config = CHARACTER_CONFIG, deps = {}) {
  const view = { fade: 0, notice: null, special: null };
  let phase = "idle"; // idle | in (vers le noir) | out (retour)
  let fade = 0;
  let duration = 0;
  let held = 0;
  let text = "";
  let timer = 0;

  function onSwitching(d) {
    // Changement instantané (missions) : pas de flash noir d'une image.
    if (!d || !(d.duration > 0)) return;
    phase = "in"; duration = d.duration; held = 0;
  }
  function onSwitched() { if (phase === "in") phase = "out"; }

  function notify(message) {
    if (!message) return;
    text = message; timer = config.noticeHold + config.noticeFade;
  }
  function onSwitchDenied(d) {
    if (!d) return;
    if (d.reason === "cancelled" && phase === "in") phase = "out";
    notify(config.switchDenied[d.reason]);
  }
  function onSpecialDenied(d) { if (d) notify(config.specialDenied[d.reason]); }

  /** À appeler à chaque image avec le dt réel et game.player. */
  function tick(dt, player) {
    dt = dt > 0 && isFinite(dt) ? dt : 0;
    if (deps.paused && deps.paused()) dt = 0; // la transition de Cleo est figée en pause : le fondu aussi
    if (phase === "in") {
      fade = clamp01(fade + dt / duration);
      if (fade >= 1) { held += dt; if (held > config.fadeTimeout) phase = "out"; }
    } else if (phase === "out") {
      fade = clamp01(fade - dt / config.fadeOut);
      if (fade <= 0) phase = "idle";
    }
    view.fade = fade;

    timer = Math.max(0, timer - dt);
    view.notice = timer > 0 ? { text, alpha: clamp01(timer / config.noticeFade) } : null;

    const s = player ? player.special : null;
    view.special = s && typeof s.gauge === "number" && isFinite(s.gauge)
      ? { value: clamp01(s.gauge), active: !!s.active, ready: !!s.ready }
      : null;
    return view;
  }

  return { view, onSwitching, onSwitched, onSwitchDenied, onSpecialDenied, tick };
}
