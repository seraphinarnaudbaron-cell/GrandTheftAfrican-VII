import { MISSION, registerMission } from "./mission.js";
// Braquages (Emma) : écran de préparation (touche U). N'écrit aucune règle : tout passe par game.missions.heist (Mona).
const HEIST_ID = "bijouterie";
let game = null, panel = null;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const btn = (act, arg, label, on = false) => `<button data-act="${act}" data-arg="${esc(arg)}" style="margin:3px;padding:6px 10px;cursor:pointer;${on ? "background:#f5c542;color:#111" : ""}">${esc(label)}</button>`;

/** HTML du panneau pour un plan de braquage (pur : testable sans DOM). */
export function panelHtml(plan) {
  let h = `<h2 style="margin:0 0 8px">${esc(plan.def.title)}</h2><div>Approche : ${plan.approaches().map((a) => btn("choose", a.id, a.name, a.id === plan.approachId)).join("")}</div>`;
  if (!plan.approachId) return h + "<p>Choisis une approche.</p>";
  h += "<h3>Équipe</h3>";
  for (const role of new Set(plan.slots().map((s) => s.role))) {
    const places = plan.slots().filter((s) => s.role === role);
    h += `<p>${role === "shooter" ? "Tireurs" : role === "driver" ? "Pilotes" : esc(role)} : ${places.filter((s) => s.crewId).length}/${places.length}<br>`;
    for (const c of plan.def.crewPool.filter((c) => c.role === role)) {
      const hired = plan.hired.includes(c.id);
      if (hired || plan.available(role).some((a) => a.id === c.id)) h += btn(hired ? "fire" : "hire", c.id, `${c.name} · ${Math.round(plan.skills()[c.id] * 100)} % compétence · part ${c.cut} %`, hired);
    }
    h += "</p>";
  }
  const prep = plan.prepRemaining();
  h += `<p>Part de l’équipe : ${plan.cutPercent()} %</p><h3>Préparations</h3>`;
  h += prep.length ? prep.map((id) => btn("prep", id, `Lancer « ${id} »`)).join("") : "<p>Toutes terminées.</p>";
  return h + (plan.ready() ? `<p>${btn("launch", MISSION.id, "Lancer le braquage")}</p>` : "<p><b>Pas encore prêt.</b></p>");
}

function refresh() {
  const plan = game.missions?.heist(HEIST_ID);
  panel.innerHTML = (plan ? panelHtml(plan) : "<p>Braquage indisponible.</p>") + '<small>U pour fermer</small>';
}

export function toggle(open = panel.hidden) {
  panel.hidden = !open;
  if (open) { document.exitPointerLock?.(); refresh(); }
}

export function init(g) {
  game = g;
  registerMission(game, HEIST_ID);
  if (typeof document === "undefined") return;
  panel = document.createElement("div");
  panel.id = "heist-panel";
  panel.hidden = true;
  panel.style.cssText = "position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:1500;width:min(560px,92vw);max-height:86vh;overflow:auto;padding:18px;background:rgba(15,18,24,.95);color:#fff;font:14px system-ui,sans-serif;border-radius:10px";
  document.body.appendChild(panel);
  panel.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    const { act, arg } = b.dataset;
    if (act === "prep" || act === "launch") { if (game.missions.start(arg)) toggle(false); else b.textContent = "Impossible ici (lieux absents de cette carte : essaie ?carte=baie-nova)"; return; }
    game.missions.heist(HEIST_ID)?.[act](arg);
    refresh();
  });
  window.addEventListener("keydown", (e) => {
    const enMenu = [...document.querySelectorAll(".gwm-menu")].some((m) => m.offsetParent !== null || m.getClientRects().length);
    if (e.code === "KeyU" && !e.repeat && (!panel.hidden || !enMenu)) toggle();
  });
}
