// Couche DOM de la roue d'armes (Kira) : des boutons disposés en cercle, le nom de l'arme choisie au centre.

const STYLE = `
.gw-wheel{position:absolute;inset:0;z-index:50;display:none;background:rgba(0,0,0,.5);pointer-events:auto}
.gw-wheel-ring{position:absolute;left:50%;top:50%;width:0;height:0}
.gw-wheel-item{position:absolute;width:150px;margin:-34px 0 0 -75px;padding:8px 6px;box-sizing:border-box;text-align:center;color:#fff;background:rgba(20,20,24,.82);border:2px solid rgba(255,255,255,.4);border-radius:6px;font:700 15px system-ui,sans-serif;text-shadow:0 0 3px #000;cursor:pointer}
.gw-wheel-item small{display:block;font-weight:600;font-size:13px;opacity:.8;min-height:16px}
.gw-wheel-item.gw-current{border-color:#e0b232}
.gw-wheel-item.gw-selected{background:#fff;color:#000;border-color:#fff;text-shadow:none}
.gw-wheel-label{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);color:#fff;font:800 26px system-ui,sans-serif;text-shadow:0 0 4px #000,0 2px 8px #000;text-align:center;pointer-events:none}
`;

/** handlers : { onPick(i) } appelé au clic sur une arme, { onHover(i) } au survol. */
export function createWheel(doc, host, handlers = {}) {
  const styleEl = doc.createElement("style");
  styleEl.textContent = STYLE;
  host.appendChild(styleEl);
  const root = doc.createElement("div");
  root.className = "gw-wheel";
  const ring = doc.createElement("div");
  ring.className = "gw-wheel-ring";
  const label = doc.createElement("div");
  label.className = "gw-wheel-label";
  root.appendChild(ring); root.appendChild(label);
  host.appendChild(root);

  let key = "";
  let nodes = [];

  function render(view) {
    root.style.display = view.open ? "block" : "none";
    if (!view.open) { key = ""; return; }
    const k = view.items.map((it) => it.weaponId + "|" + it.ammo + "|" + it.current).join(",");
    if (k !== key) { // la liste change : on reconstruit les boutons
      key = k;
      for (const n of nodes) ring.removeChild(n.el);
      nodes = view.items.map((it, i) => {
        const el = doc.createElement("div");
        el.className = "gw-wheel-item";
        const name = doc.createElement("span");
        name.textContent = it.name;
        const ammo = doc.createElement("small");
        ammo.textContent = it.ammo;
        el.appendChild(name); el.appendChild(ammo);
        const R = Math.max(150, 38 * view.items.length);
        el.style.left = Math.round(Math.cos(it.angle) * R * 1.2) + "px";
        el.style.top = Math.round(Math.sin(it.angle) * R) + "px";
        el.onmouseenter = () => handlers.onHover && handlers.onHover(i);
        el.onclick = () => handlers.onPick && handlers.onPick(i);
        ring.appendChild(el);
        return { el };
      });
    }
    view.items.forEach((it, i) => {
      const cls = "gw-wheel-item" + (it.selected ? " gw-selected" : "") + (it.current ? " gw-current" : "");
      if (nodes[i] && nodes[i].el.className !== cls) nodes[i].el.className = cls;
    });
    if (label.textContent !== view.label) label.textContent = view.label;
  }

  function dispose() {
    if (root.parentNode) root.parentNode.removeChild(root);
    if (styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
  }

  return { root, render, dispose };
}
