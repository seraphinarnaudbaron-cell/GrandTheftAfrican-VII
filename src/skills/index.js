// Module « skills » (Paul, #427). Il ne stocke RIEN : les huit compétences et leur progression sont tenues par le module
// joueur (`game.player.skills`, sauvegardées avec lui). Ici : (1) `game.skills.multiplier(effet)` pour les modules qui
// appliquent un effet, (2) une notification à l'écran quand une compétence gagne un niveau.
import { multiplier, levelUps, LABELS, EFFECTS } from "./effects.js";
import { createPanel, PANEL_KEY } from "./panel.js";

const CHECK_EVERY = 0.25; // s

export function createSkillsModule({ doc = typeof document !== "undefined" ? document : null } = {}) {
  let game = null, before = null, who = null, box = null, hideIn = 0, wait = 0;
  const read = () => game?.player?.skills || null;
  const panel = createPanel(doc);
  function onKey(e) {
    if (e.code === "Escape") { panel.close(); return; }
    if (e.code !== PANEL_KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || "")) return;   // saisie de texte
    if (game?.paused) return;   // un menu est ouvert
    // le joueur a pu donner cette touche à une action (menu, #241) : son choix passe avant le panneau
    if (Object.values(game?.player?.input?.bindings || {}).some((codes) => codes.includes(PANEL_KEY))) return;
    panel.toggle(); panel.render(read());
  }

  function show(text) {
    if (!doc || !doc.body) return;
    if (!box) {
      box = doc.createElement("div");
      box.id = "gw-skills-toast";
      box.style.cssText = "position:fixed;right:16px;top:25%;z-index:1500;pointer-events:none;background:rgba(12,14,18,.82);color:#fff;font:600 15px system-ui,sans-serif;padding:9px 16px;border-radius:8px;white-space:pre;text-align:center";
      doc.body.appendChild(box);
    }
    box.textContent = text; box.hidden = false; hideIn = 3;
  }

  const activeId = () => game?.state?.get?.("activeCharacter") ?? null;
  // `player.skills` renvoie une copie à chaque appel : les modules qui lisent un effet à chaque pas de physique
  // (véhicules, #554) reçoivent les valeurs en cache, rafraîchies par update().
  function cached() {
    const id = activeId();
    if (!before || id !== who) { const now = read(); if (!now) return null; who = id; before = { ...now }; }
    return before;
  }

  const api = {
    effects: EFFECTS,
    values: () => ({ ...(read() || {}) }),
    multiplier: (effect) => multiplier(effect, cached()),
  };

  return {
    init(g) {
      game = g; g.skills = api;
      doc?.addEventListener?.("keydown", onKey);
      // sauvegarde chargée : ses valeurs ne sont pas des gains, on repart d'elles sans les annoncer
      g.on?.("menu:loaded", () => { before = null; wait = 0; });
    },
    update(dt) {
      if (hideIn > 0) { hideIn -= dt; if (hideIn <= 0 && box) box.hidden = true; }
      wait -= dt; if (wait > 0) return; wait = CHECK_EVERY;
      const now = read(); if (!now) return;
      panel.render(now);
      const id = activeId();
      // changement de personnage : on repart de ses valeurs, sans annoncer l'écart entre deux personnages
      if (before && id === who) {
        const ups = levelUps(before, now);
        if (ups.length) show(ups.map((u) => `${LABELS[u.skill]} : ${u.level} / 100`).join("\n"));
      }
      who = id; before = { ...now };
    },
  };
}

export default createSkillsModule();
