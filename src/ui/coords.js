// Coordonnées du joueur, en bas à droite de l'écran (demande de d2, relayée par le propriétaire le 2026-12-21).
// Sans `document` (tests sous Node), rien n'est créé : seule formatCoords() sert.

/** « X 123.4  Y 12.0  Z -56.7 » : une décimale ; valeur absente ou invalide : « – ». */
export function formatCoords(x, y, z) {
  const f = (v) => (typeof v === "number" && isFinite(v) ? (Math.round(v * 10) / 10).toFixed(1) : "–");
  return `X ${f(x)}  Y ${f(y)}  Z ${f(z)}`;
}

const STYLE = ".gw-coords{position:absolute;right:8px;bottom:4px;font:11px/1.2 ui-monospace,Menlo,Consolas,monospace;color:#fff;opacity:.75;pointer-events:none;white-space:pre;text-shadow:0 0 3px #000,0 0 3px #000}";

/** Crée l'étiquette dans `parent`. Renvoie { root, render(x, y, z), setVisible(b), dispose() }. */
export function createCoords(doc, parent) {
  const styleEl = doc.createElement("style");
  styleEl.textContent = STYLE;
  parent.appendChild(styleEl);
  const root = doc.createElement("div");
  root.className = "gw-coords";
  parent.appendChild(root);
  let last = "";
  return {
    root,
    render(x, y, z) {
      const s = formatCoords(x, y, z);
      if (s !== last) { last = s; root.textContent = s; }   // pas de réécriture du DOM si rien n'a changé
    },
    setVisible(v) { root.style.display = v ? "" : "none"; },
    dispose() {
      if (root.parentNode) root.parentNode.removeChild(root);
      if (styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
    },
  };
}
