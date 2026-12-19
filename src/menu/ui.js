// Couche DOM du menu (Rosa) : écran de chargement, menu principal, pause, sauvegardes, options.
// Aucune dépendance ni asset. Le HUD de Kira est à z-index 1000 : le menu passe au-dessus.

const STYLE = `
.gwm-menu,.gwm-loading{position:fixed;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;color:#f2f2f2;font-family:system-ui,Segoe UI,Roboto,Arial,sans-serif;user-select:none}
.gwm-menu{background:rgba(8,10,14,.78)}
.gwm-menu.gwm-title{background:linear-gradient(160deg,#10151f,#05070a 70%)}
.gwm-loading{background:#05070a;z-index:2100;flex-direction:column;gap:14px}
.gwm-menu[hidden],.gwm-loading[hidden],.gwm-toast[hidden]{display:none}
.gwm-toast{position:fixed;top:16px;left:50%;transform:translateX(-50%);white-space:nowrap;z-index:1900;padding:8px 14px;background:rgba(8,10,14,.82);color:#f2f2f2;font:14px system-ui,sans-serif;border-left:3px solid #e0b232;pointer-events:none}
.gwm-panel{width:min(520px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;display:flex;flex-direction:column;gap:8px}
.gwm-panel h1{margin:0 0 12px;font-size:40px;letter-spacing:.04em}
.gwm-panel button{font:inherit;color:inherit;text-align:left;padding:10px 14px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);border-radius:3px;cursor:pointer}
.gwm-panel button:hover:not(:disabled),.gwm-panel button:focus-visible{background:#e0b232;color:#111;outline:none}
.gwm-panel button:disabled{opacity:.4;cursor:default}
.gwm-row{display:flex;gap:8px;align-items:center}
.gwm-row>.gwm-grow{flex:1}
.gwm-note{min-height:1.4em;color:#e0b232;margin:4px 0}
.gwm-track{width:min(360px,70vw);height:8px;background:rgba(255,255,255,.15)}
.gwm-track div{height:100%;width:0;background:#e0b232}
`;

const ACTION_LABELS = {
  forward: "Avancer", back: "Reculer", left: "Gauche", right: "Droite", sprint: "Sprint",
  crouch: "Accroupi", jump: "Saut", interact: "Interaction", handbrake: "Frein à main", wheel: "Roue d'armes",
  aim: "Viser", fire: "Tirer", reload: "Recharger", characterWheel: "Roue des personnages", characterNext: "Personnage suivant",
  special: "Capacité spéciale", cover: "Abri", horn: "Klaxon", lights: "Phares", siren: "Sirène", radioNext: "Radio suivante",
  radioPrev: "Radio précédente", radioOff: "Éteindre la radio",
};
const MOUSE_NAMES = { Mouse0: "Clic gauche", Mouse1: "Clic molette", Mouse2: "Clic droit" };

const BUS_LABELS = { master: "Volume général", sfx: "Effets sonores", ambience: "Ambiance", radio: "Radio" };

export function createUi(doc, controller, { onNewGame }) {
  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(doc.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const style = el("style", { textContent: STYLE });
  const panel = el("div", { className: "gwm-panel" });
  const root = el("div", { className: "gwm-menu", hidden: true }, panel);
  const bar = el("div");
  const loading = el("div", { className: "gwm-loading", hidden: true },
    el("div", { textContent: "Chargement…" }), el("div", { className: "gwm-track" }, bar));
  const toast = el("div", { className: "gwm-toast", hidden: true, role: "status" });
  doc.body.append(style, root, loading, toast);
  let toastTime = 0;

  let screen = "pause";   // title | pause | save | load | options
  let home = "pause";     // title | pause : où ramène « Retour »
  let note = "";
  let waiting = null;     // action en attente d'une touche
  let confirm = null;     // clé du bouton à confirmer
  let layout = null;      // noms des touches selon la disposition du clavier (AZERTY...)
  doc.defaultView?.navigator?.keyboard?.getLayoutMap?.().then((m) => { layout = m; }).catch(() => {});

  const keyName = (code) => layout?.get(code)?.toUpperCase() ?? code.replace(/^Key|^Digit/, "");

  const button = (label, onClick, props = {}) => el("button", { type: "button", textContent: label, onclick: onClick, ...props });
  const go = (next) => { screen = next; note = ""; waiting = null; confirm = null; draw(); };

  /** Premier clic : demande confirmation ; second clic : exécute. */
  const confirmed = (key, label, action) => button(confirm === key ? "Confirmer ?" : label, () => {
    if (confirm === key) { confirm = null; action(); } else { confirm = key; draw(); }
  });

  function close() { controller.closeMenu(); root.hidden = true; }

  function slotRows(mode) {
    const blocked = controller.blockedReason();
    const auto = controller.autoSlot();
    const list = mode === "load" && !auto.empty ? [auto, ...controller.slots()] : controller.slots();
    return list.map((s) => {
      const name = s.slot === "auto" ? "Sauvegarde automatique" : `Emplacement ${s.slot}`;
      const label = s.empty ? `${name} — vide`
        : s.corrupted ? `${name} — illisible`
        : `${name} — ${new Date(s.savedAt).toLocaleString("fr-FR")}`;
      const run = () => {
        if (mode === "save") {
          const r = controller.save(s.slot);
          note = r.ok ? "Partie sauvegardée." : r.error;
          confirm = null;
          draw();
        } else {
          const r = controller.load(s.slot);
          if (r.ok) close(); else { note = r.error; draw(); }
        }
      };
      const main = mode === "save" && !s.empty && !blocked
        ? confirmed(`write${s.slot}`, label, run)
        : button(label, run, { disabled: !!blocked || (mode === "load" && (s.empty || s.corrupted)) });
      main.className = "gwm-grow";
      const row = el("div", { className: "gwm-row" }, main);
      if (!s.empty) row.append(confirmed(`del${s.slot}`, "Effacer", () => { controller.deleteSlot(s.slot); draw(); }));
      return row;
    });
  }

  function optionRows() {
    const toggle = (name, label) => button(`${label} : ${controller.settings[name] ? "oui" : "non"}`,
      () => { controller.setOption(name, !controller.settings[name]); draw(); });
    const keys = controller.keyBindings().map(({ action, codes }) => button(
      waiting === action ? `${ACTION_LABELS[action]} : appuie sur une touche (Échap annule)`
        : `${ACTION_LABELS[action]} : ${codes.map((c) => MOUSE_NAMES[c] ?? keyName(c)).join(", ")}`,
      () => { waiting = action; note = ""; draw(); }));
    const reset = keys.length ? [button("Touches par défaut", () => { controller.resetBindings(); note = "Touches réinitialisées."; draw(); })] : [];
    const volumes = controller.audioVolumes().map(({ bus, value }) => {
      const step = (d) => () => { controller.setVolume(bus, value + d); draw(); };
      return el("div", { className: "gwm-row" },
        el("span", { className: "gwm-grow", textContent: `${BUS_LABELS[bus]} : ${Math.round(value * 100)} %` }),
        button("−", step(-0.1), { ariaLabel: `Baisser : ${BUS_LABELS[bus]}` }),
        button("+", step(0.1), { ariaLabel: `Monter : ${BUS_LABELS[bus]}` }));
    });
    const ratio = controller.hasResolution()
      ? [button(`Résolution maximale : ${{ 2: "haute", 1.5: "moyenne", 1: "basse", 0.75: "très basse" }[controller.settings.pixelRatioMax]}`, () => { controller.cyclePixelRatio(); draw(); })]
      : [];
    const sens = button(`Sensibilité de la souris : ×${controller.settings.sensitivity}`, () => { controller.cycleSensitivity(); draw(); });
    return [...volumes, sens, toggle("postProcessing", "Effets visuels"), toggle("shadows", "Ombres"), ...(controller.hasSubtitles() ? [toggle("subtitles", "Sous-titres")] : []), ...ratio, ...keys, ...reset];
  }

  const enabled = () => [...panel.querySelectorAll("button:not(:disabled)")];
  let drawn = null;       // dernier écran dessiné

  function draw() {
    const kept = drawn === screen ? enabled().indexOf(doc.activeElement) : -1;
    drawn = screen;
    const back = () => go(home);
    root.className = home === "title" ? "gwm-menu gwm-title" : "gwm-menu";
    const content = {
      title: () => {
        const last = [controller.autoSlot(), ...controller.slots()].filter((s) => s.data).sort((a, b) => b.savedAt - a.savedAt)[0];
        return ["GTA-wish", [
          ...(last ? [button("Continuer", () => { const r = controller.load(last.slot); if (r.ok) close(); else { note = r.error; draw(); } })] : []),
          button("Jouer", close),
          button("Charger", () => go("load")),
          button("Options", () => go("options")),
        ]];
      },
      pause: () => ["Pause", [
        button("Reprendre", close),
        button("Sauvegarder", () => go("save")),
        button("Charger", () => go("load")),
        button("Options", () => go("options")),
        confirmed("new", "Nouvelle partie (la partie non sauvegardée est perdue)", onNewGame),
      ]],
      save: () => ["Sauvegarder", [...slotRows("save"), button("Retour", back)]],
      load: () => ["Charger", [...slotRows("load"), button("Retour", back)]],
      options: () => ["Options", [...optionRows(), button("Retour", back)]],
    };
    const [title, items] = content[screen]();
    const warnings = [];
    if (!controller.persistent) warnings.push("Stockage du navigateur indisponible : rien ne sera conservé.");
    if ((screen === "save" || screen === "load") && controller.blockedReason()) warnings.push(controller.blockedReason());
    panel.replaceChildren(el("h1", { textContent: title }), ...items,
      el("p", { className: "gwm-note", textContent: [note, ...warnings].filter(Boolean).join(" ") }));
    // On garde le focus clavier dans le menu après un redessin.
    const buttons = enabled();
    (buttons[Math.min(Math.max(kept, 0), buttons.length - 1)])?.focus();
  }

  return {
    get visible() { return !root.hidden; },
    get capturing() { return waiting !== null; },
    show(which) {
      controller.openMenu();
      home = which;
      drawn = null;
      root.hidden = false;
      go(which);
    },
    close,
    /** Manette : déplace la sélection (+1 / -1) et active le bouton sélectionné. */
    move(delta) {
      const buttons = enabled();
      if (!buttons.length) return;
      const i = buttons.indexOf(doc.activeElement);
      buttons[(i + delta + buttons.length) % buttons.length].focus();
    },
    activate() { if (panel.contains(doc.activeElement)) doc.activeElement.click(); },
    /** Échap : annule, revient en arrière, ou reprend le jeu. */
    escape() {
      if (waiting) { waiting = null; draw(); } else if (screen !== home) go(home); else if (home === "pause") close();
    },
    captureKey(code) {
      if (code === "Escape") return this.escape();
      const r = controller.rebindKey(waiting, code);
      note = r.ok ? "" : r.clash ? `${r.error} (${ACTION_LABELS[r.clash]})` : r.error;
      waiting = null;
      draw();
    },
    /** Court message en jeu ; `tick(dt)` le fait disparaître. */
    notify(text) { toast.textContent = text; toast.hidden = false; toastTime = 3; },
    tick(dt) { if (toastTime > 0 && (toastTime -= dt) <= 0) toast.hidden = true; },
    setLoading(progress) {
      loading.hidden = progress === null;
      if (progress !== null) bar.style.width = `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%`;
    },
    dispose() { style.remove(); root.remove(); loading.remove(); toast.remove(); },
  };
}
