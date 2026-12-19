// Couche DOM du HUD (Kira) : barres de santé, d'armure et d'endurance, écrans WASTED / BUSTED.
// Aucune dépendance, pas de CDN, pas d'asset. Le style est injecté dans une balise <style> unique.
// N'écrit dans le DOM que quand une valeur change (pas de recalcul de mise en page à chaque frame).

const STYLE = `
.gw-hud{position:fixed;inset:0;pointer-events:none;z-index:1000;font-family:system-ui,Segoe UI,Roboto,Arial,sans-serif;user-select:none}
.gw-hud-bars{position:absolute;left:24px;bottom:24px;width:220px;display:flex;flex-direction:column;gap:6px}
.gw-bar{position:relative;height:10px;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.25);border-radius:2px;overflow:hidden}
.gw-fill{position:absolute;left:0;top:0;bottom:0;width:100%;transform-origin:left center;transform:scaleX(1)}
.gw-health .gw-fill{background:#3fae49}
.gw-armor .gw-fill{background:#4a8fd6}
.gw-stamina .gw-fill{background:#e0b232}
.gw-bar.gw-low{animation:gw-pulse .6s ease-in-out infinite alternate}
.gw-health.gw-low{background:rgba(0,0,0,.85)}
.gw-health.gw-low .gw-fill{background:#d03a2f}
.gw-flash{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(200,0,0,0) 40%,rgba(200,0,0,.55) 100%);opacity:0}
.gw-overlay{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;opacity:0;visibility:hidden}
.gw-overlay-text{font-size:min(14vw,160px);font-weight:900;letter-spacing:.08em;text-shadow:0 0 3px #000,0 0 3px #000,0 2px 8px rgba(0,0,0,.8)}
.gw-overlay.gw-wasted{background:rgba(20,0,0,.85)}
.gw-overlay.gw-wasted .gw-overlay-text{color:#e0645a}
.gw-overlay.gw-busted{background:rgba(0,10,30,.7)}
.gw-overlay.gw-busted .gw-overlay-text{color:#7fb0f0}
.gw-money{position:absolute;right:28px;top:22px;text-align:right;color:#8fd18f;text-shadow:0 0 3px #000,0 0 3px #000,0 2px 8px rgba(0,0,0,.8)}
.gw-money-total{font-size:30px;font-weight:700;letter-spacing:.03em}
.gw-money-delta{font-size:20px;font-weight:700;min-height:24px}
.gw-money-delta.gw-plus{color:#8fd18f}
.gw-money-delta.gw-minus{color:#e0645a}
.gw-clock{position:absolute;left:24px;top:20px;display:none;color:#fff;font:700 20px system-ui,sans-serif;letter-spacing:.06em;font-variant-numeric:tabular-nums;text-shadow:0 0 3px #000,0 0 3px #000,0 2px 8px rgba(0,0,0,.8)}
.gw-wanted{position:absolute;right:28px;top:92px;display:none;font-size:30px;letter-spacing:.12em;line-height:1;text-shadow:0 0 3px #000,0 0 3px #000,0 2px 8px rgba(0,0,0,.8)}
.gw-star{display:inline-block;color:#f0c828}
.gw-star.gw-off{color:#555}
.gw-breath .gw-fill{background:#5cc8f0}
.gw-breath.gw-low .gw-fill{background:#e0645a}
.gw-subtitle{position:absolute;left:50%;bottom:9%;transform:translateX(-50%);max-width:min(70vw,900px);padding:8px 16px;border-radius:4px;background:rgba(0,0,0,.75);color:#fff;font-size:22px;line-height:1.35;text-align:center;opacity:0;visibility:hidden}
.gw-subtitle-speaker{display:block;font-size:16px;font-weight:800;letter-spacing:.04em;margin-bottom:2px}
.gw-cutscene .gw-hud-bars,.gw-cutscene .gw-minimap,.gw-cutscene .gw-street,.gw-cutscene .gw-money,.gw-cutscene .gw-clock,.gw-cutscene .gw-weapon,.gw-cutscene .gw-objective,.gw-cutscene .gw-toast{display:none !important}
.gw-special .gw-fill{background:#b07ae0;opacity:.55}
.gw-special.gw-ready .gw-fill{opacity:1}
.gw-special.gw-active{animation:gw-pulse .4s ease-in-out infinite alternate}
.gw-fade{position:absolute;inset:0;background:#000;opacity:0}
.gw-notice{position:absolute;left:50%;bottom:22%;transform:translateX(-50%);width:max-content;max-width:70vw;text-align:center;color:#fff;font-size:20px;font-weight:700;text-shadow:0 0 3px #000,0 2px 8px #000;opacity:0}
.gw-cutscene .gw-notice{display:none !important}
.gw-weapon{position:absolute;right:28px;bottom:24px;text-align:right;color:#fff;text-shadow:0 0 3px #000,0 0 3px #000,0 2px 8px rgba(0,0,0,.8)}
.gw-weapon-name{font-size:16px;font-weight:700;letter-spacing:.08em}
.gw-weapon-ammo{font-size:26px;font-weight:700}
.gw-weapon-ammo small{font-size:15px;opacity:.75}
.gw-weapon-ammo.gw-reload{color:#e0b232;font-size:16px}
.gw-objective{position:absolute;left:50%;top:22px;transform:translateX(-50%);max-width:70vw;text-align:center;color:#fff;font-size:20px;font-weight:600;text-shadow:0 2px 6px rgba(0,0,0,.85);display:none}
.gw-objective-step{opacity:.7;margin-right:10px;font-size:15px}
.gw-objective-timer{margin-left:12px;font-variant-numeric:tabular-nums;color:#e0b232}
.gw-objective-timer.gw-urgent{color:#e0645a}
.gw-toast{position:absolute;left:50%;top:22%;transform:translateX(-50%);color:#fff;font-size:34px;font-weight:800;letter-spacing:.06em;text-shadow:0 3px 14px rgba(0,0,0,.9);opacity:0;white-space:nowrap}
.gw-result{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;opacity:0;visibility:hidden;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,.85)}
.gw-result.gw-passed{background:rgba(0,0,0,.7)}
.gw-result.gw-failed{background:rgba(25,0,0,.8)}
.gw-result-title{font-size:min(9vw,84px);font-weight:900;letter-spacing:.06em}
.gw-result.gw-passed .gw-result-title{color:#e0b232}
.gw-result.gw-failed .gw-result-title{color:#ef6a5c}
.gw-result-line{font-size:24px;font-weight:600}
.gw-result-buttons{display:flex;gap:14px;margin-top:18px}
.gw-result-buttons button{pointer-events:auto;cursor:pointer;font:inherit;font-size:18px;font-weight:700;padding:10px 22px;border:2px solid #fff;border-radius:3px;background:rgba(0,0,0,.55);color:#fff;text-shadow:none}
.gw-result-buttons button:hover,.gw-result-buttons button:focus{background:#fff;color:#000;outline:none}
@keyframes gw-pulse{from{opacity:1}to{opacity:.45}}
`;

function el(doc, cls, parent) {
  const e = doc.createElement("div");
  e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
}

/** Construit le HUD dans `doc` (document). Renvoie { root, render(view), dispose() }. */
export function createHud(doc, parent, handlers = {}) {
  const host = parent || doc.body;
  const styleEl = doc.createElement("style");
  styleEl.textContent = STYLE;
  host.appendChild(styleEl);

  const root = el(doc, "gw-hud", host);
  const fade = el(doc, "gw-fade", root); // premier enfant : le HUD reste lisible par-dessus
  const flash = el(doc, "gw-flash", root);
  const bars = el(doc, "gw-hud-bars", root);
  const armorBar = el(doc, "gw-bar gw-armor", bars);
  const armorFill = el(doc, "gw-fill", armorBar);
  const healthBar = el(doc, "gw-bar gw-health", bars);
  const healthFill = el(doc, "gw-fill", healthBar);
  const specialBar = el(doc, "gw-bar gw-special", bars);
  const specialFill = el(doc, "gw-fill", specialBar);
  specialBar.style.display = "none";
  const staminaBar = el(doc, "gw-bar gw-stamina", bars);
  const staminaFill = el(doc, "gw-fill", staminaBar);
  const breathBar = el(doc, "gw-bar gw-breath", bars);
  const breathFill = el(doc, "gw-fill", breathBar);
  breathBar.style.display = "none";
  const money = el(doc, "gw-money", root);
  const moneyTotal = el(doc, "gw-money-total", money);
  const moneyDelta = el(doc, "gw-money-delta", money);
  const clock = el(doc, "gw-clock", root);
  const wanted = el(doc, "gw-wanted", root);
  const stars = [];
  for (let i = 0; i < 5; i++) { const st = el(doc, "gw-star gw-off", wanted); st.textContent = "★"; stars.push(st); }
  const weapon = el(doc, "gw-weapon", root);
  const weaponName = el(doc, "gw-weapon-name", weapon);
  const weaponAmmo = el(doc, "gw-weapon-ammo", weapon);
  const objective = el(doc, "gw-objective", root);
  const objectiveStep = el(doc, "gw-objective-step", objective);
  const objectiveText = el(doc, "gw-objective-text", objective);
  const objectiveTimer = el(doc, "gw-objective-timer", objective);
  const toast = el(doc, "gw-toast", root);
  const notice = el(doc, "gw-notice", root);
  const result = el(doc, "gw-result", root);
  const resultTitle = el(doc, "gw-result-title", result);
  const resultLines = el(doc, "gw-result-lines", result);
  const resultButtons = el(doc, "gw-result-buttons", result);
  const retryBtn = doc.createElement("button");
  const skipBtn = doc.createElement("button");
  retryBtn.className = "gw-btn-retry"; skipBtn.className = "gw-btn-skip";
  retryBtn.onclick = () => handlers.onRetry && handlers.onRetry();
  skipBtn.onclick = () => handlers.onSkip && handlers.onSkip();
  resultButtons.appendChild(retryBtn); resultButtons.appendChild(skipBtn);
  const subtitle = el(doc, "gw-subtitle", root);
  const subtitleSpeaker = el(doc, "gw-subtitle-speaker", subtitle);
  const subtitleText = el(doc, "gw-subtitle-text", subtitle);
  const overlay = el(doc, "gw-overlay", root);
  const overlayText = el(doc, "gw-overlay-text", overlay);

  const last = {};
  function set(key, value, apply) {
    if (last[key] === value) return;
    last[key] = value;
    apply(value);
  }
  const q = (v, n = 100) => Math.round(v * n) / n; // quantifie : évite des écritures pour 0,0001

  function render(view) {
    set("h", q(view.health), (v) => { healthFill.style.transform = `scaleX(${v})`; });
    set("a", q(view.armor), (v) => { armorFill.style.transform = `scaleX(${v})`; });
    set("av", view.armorVisible, (v) => { armorBar.style.display = v ? "block" : "none"; });
    set("s", q(view.stamina), (v) => { staminaFill.style.transform = `scaleX(${v})`; });
    set("sa", q(view.staminaAlpha, 20), (v) => { staminaBar.style.opacity = String(v); });
    set("low", view.lowHealth, (v) => { healthBar.className = v ? "gw-bar gw-health gw-low" : "gw-bar gw-health"; });
    set("f", q(view.flash, 20), (v) => { flash.style.opacity = String(v); });

    set("m", view.money, (v) => { moneyTotal.textContent = v || ""; money.style.display = v ? "block" : "none"; });
    const md = view.moneyDelta;
    set("mdt", md ? md.text : "", (v) => { moneyDelta.textContent = v; moneyDelta.className = md ? `gw-money-delta ${md.sign > 0 ? "gw-plus" : "gw-minus"}` : "gw-money-delta"; });
    set("mda", md ? q(md.alpha, 20) : 0, (v) => { moneyDelta.style.opacity = String(v); });
    const w = view.weapon;
    set("wn", w ? w.name : "", (v) => { weaponName.textContent = v; weapon.style.display = v ? "block" : "none"; });
    const ammoText = !w || w.melee ? "" : (w.reloading ? (view.reloadLabel || "RELOADING") : `${w.mag}|${w.reserve}`);
    set("wa", ammoText, (v) => {
      weaponAmmo.className = w && w.reloading ? "gw-weapon-ammo gw-reload" : "gw-weapon-ammo";
      weaponAmmo.textContent = "";
      if (!v) return;
      if (w.reloading) { weaponAmmo.textContent = v; return; }
      const [mag, reserve] = v.split("|");
      weaponAmmo.textContent = mag + " ";
      const small = doc.createElement("small");
      small.textContent = "/ " + reserve;
      weaponAmmo.appendChild(small);
    });

    set("ck", view.clock || "", (v) => { clock.textContent = v; clock.style.display = v ? "block" : "none"; });
    const wn = view.wanted;
    set("wd", wn ? "on" : "off", (v) => { wanted.style.display = v === "on" ? "block" : "none"; });
    for (let i = 0; i < stars.length; i++) {
      const lit = !!(wn && i < wn.stars && wn.lit);
      set("w" + i, lit, (v) => { stars[i].className = v ? "gw-star" : "gw-star gw-off"; });
    }

    const br = view.breath;
    set("bv", br ? q(br.value) : -1, (v) => { breathFill.style.transform = `scaleX(${Math.max(0, v)})`; breathBar.style.display = v < 0 ? "none" : "block"; });
    set("bl", !!(br && br.low), (v) => { breathBar.className = v ? "gw-bar gw-breath gw-low" : "gw-bar gw-breath"; });
    set("ba", br ? q(br.alpha, 20) : 0, (v) => { breathBar.style.opacity = String(v); });

    const sp = view.special;
    set("sv", sp ? q(sp.value) : -1, (v) => { specialFill.style.transform = `scaleX(${Math.max(0, v)})`; specialBar.style.display = v < 0 ? "none" : "block"; });
    set("sc", sp && sp.active ? "gw-bar gw-special gw-ready gw-active" : sp && sp.ready ? "gw-bar gw-special gw-ready" : "gw-bar gw-special", (v) => { specialBar.className = v; });
    set("fd", q(view.fade || 0, 50), (v) => { fade.style.opacity = String(v); });
    const nt = view.notice;
    set("nt", nt ? nt.text : "", (v) => { notice.textContent = v; });
    set("na", nt ? q(nt.alpha, 20) : 0, (v) => { notice.style.opacity = String(v); });

    const dl = view.dialogue || {};
    set("cs", !!dl.cutscene, (v) => { root.className = v ? "gw-hud gw-cutscene" : "gw-hud"; });
    const sub = dl.subtitle;
    set("st", sub ? sub.speaker + "|" + sub.text + "|" + sub.color : "", () => {
      subtitleSpeaker.textContent = sub ? sub.speaker : "";
      subtitleSpeaker.style.color = sub ? sub.color : "";
      subtitleSpeaker.style.display = sub && sub.speaker ? "block" : "none";
      subtitleText.textContent = sub ? sub.text : "";
    });
    set("sa2", sub ? q(sub.alpha, 20) : 0, (v) => { subtitle.style.opacity = String(v); subtitle.style.visibility = v > 0 ? "visible" : "hidden"; });

    const ms = view.mission || {};
    const ob = ms.objective;
    set("ot", ob ? ob.text : "", (v) => { objectiveText.textContent = v; objective.style.display = v ? "block" : "none"; });
    set("os", ob ? ob.step : "", (v) => { objectiveStep.textContent = v; });
    set("ox", ob ? ob.timer : "", (v) => { objectiveTimer.textContent = v; });
    set("ou", !!(ob && ob.urgent), (v) => { objectiveTimer.className = v ? "gw-objective-timer gw-urgent" : "gw-objective-timer"; });
    const ts = ms.toast;
    set("tt", ts ? ts.text : "", (v) => { toast.textContent = v; });
    set("ta", ts ? q(ts.alpha, 20) : 0, (v) => { toast.style.opacity = String(v); });
    const rs = ms.result;
    set("rk", rs ? rs.kind + "|" + rs.title + "|" + rs.lines.join("/") + "|" + rs.retry + "|" + rs.skip : "", () => {
      result.className = rs ? `gw-result gw-${rs.kind}` : "gw-result";
      resultTitle.textContent = rs ? rs.title : "";
      resultLines.textContent = "";
      if (rs) for (const line of rs.lines) { const l = el(doc, "gw-result-line", resultLines); l.textContent = line; }
      retryBtn.textContent = rs ? rs.retry : ""; retryBtn.style.display = rs && rs.retry ? "inline-block" : "none";
      skipBtn.textContent = rs ? rs.skip : ""; skipBtn.style.display = rs && rs.skip ? "inline-block" : "none";
    });
    set("ro", rs ? q(rs.opacity, 50) : 0, (v) => { result.style.opacity = String(v); result.style.visibility = v > 0 ? "visible" : "hidden"; });

    const o = view.overlay;
    set("ok", o ? o.kind : "", (kind) => {
      overlay.className = kind ? `gw-overlay gw-${kind}` : "gw-overlay";
      overlayText.textContent = o ? o.text : "";
    });
    set("oo", o ? q(o.opacity, 50) : 0, (v) => {
      overlay.style.opacity = String(v);
      overlay.style.visibility = v > 0 ? "visible" : "hidden";
    });
  }

  const onKey = (e) => { if (e && e.key === "Enter" && last.rk && retryBtn.style.display !== "none" && last.ro > 0.5 && handlers.onRetry) handlers.onRetry(); };
  if (typeof doc.addEventListener === "function") doc.addEventListener("keydown", onKey);

  function dispose() {
    if (typeof doc.removeEventListener === "function") doc.removeEventListener("keydown", onKey);
    if (root.parentNode) root.parentNode.removeChild(root);
    if (styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
  }

  render({ health: 1, armor: 0, armorVisible: false, stamina: 1, staminaAlpha: 0, lowHealth: false, flash: 0, overlay: null, money: null, moneyDelta: null, weapon: null });
  return { root, render, dispose };
}
