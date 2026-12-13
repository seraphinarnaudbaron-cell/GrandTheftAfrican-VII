// Couche DOM de la minimap (Kira) : un canvas rond, la carte tourne autour du joueur (devant = haut).
// La tuile de pixels est recopiée dans un canvas hors écran seulement quand une nouvelle tuile est prête.

const STYLE = `
.gw-minimap{position:absolute;left:24px;bottom:92px;width:170px;height:170px;border-radius:50%;overflow:hidden;
  border:2px solid rgba(255,255,255,.55);background:#1b2430;box-shadow:0 2px 12px rgba(0,0,0,.6)}
.gw-minimap canvas{display:block;width:100%;height:100%}
.gw-street{position:absolute;left:24px;bottom:72px;width:170px;text-align:center;font:600 12px system-ui,sans-serif;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.9);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
`;

// Lieux : lettre et couleur de fond (texte blanc avec contour noir ; contraste ≥ 4,5 pour 1 sur chaque fond).
export const POI_STYLE = {
  hospital: { letter: "+", color: "#b3261e" },
  police: { letter: "P", color: "#1f5fbf" },
  ammunation: { letter: "A", color: "#a04a00" },
  "clothes-store": { letter: "V", color: "#8a2f8f" },
  barber: { letter: "B", color: "#006b5f" },
  "garage-mods": { letter: "G", color: "#555555" },
  "real-estate": { letter: "$", color: "#2e6b1f" },
};

/** `doc` : document ; `host` : élément du HUD ; `size` : taille du canvas en pixels (côté). */
export function createMinimap(doc, host, size = 170) {
  const styleEl = doc.createElement("style");
  styleEl.textContent = STYLE;
  host.appendChild(styleEl);

  const box = doc.createElement("div");
  box.className = "gw-minimap";
  const canvas = doc.createElement("canvas");
  canvas.width = size; canvas.height = size;
  box.appendChild(canvas);
  host.appendChild(box);
  const ctx = canvas.getContext("2d");
  const street = doc.createElement("div");
  street.className = "gw-street";
  host.appendChild(street);
  let lastStreet = "";

  let tileCanvas = null, tileCtx = null, tileVersion = -1;

  function syncTile(f) {
    if (!tileCanvas) {
      tileCanvas = doc.createElement("canvas");
      tileCanvas.width = f.tilePx; tileCanvas.height = f.tilePx;
      tileCtx = tileCanvas.getContext("2d");
    }
    tileCtx.putImageData(new ImageData(f.data, f.tilePx, f.tilePx), 0, 0);
    tileVersion = f.version;
  }

  /** f : résultat de model.frame(...) ou null. */
  function render(f) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    if (!f) return; // tuile pas encore prête : fond sombre du CSS
    if (f.version !== tileVersion) syncTile(f);
    const scale = (size / 2) / (f.radius * f.pxPerMeter); // pixels écran par pixel de tuile
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(f.rotation);
    ctx.scale(scale, scale);
    ctx.translate(-f.px, -f.py);
    ctx.drawImage(tileCanvas, 0, 0);
    ctx.restore();

    // Lieux : pastille colorée avec une lettre, sous les marqueurs de mission.
    const half0 = size / 2;
    ctx.font = "bold 10px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const q of f.places || []) {
      const st = POI_STYLE[q.kind]; if (!st) continue;
      const px = half0 + q.u * half0, py = half0 + q.v * half0;
      ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fillStyle = st.color; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = "#fff"; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.fillText(st.letter, px, py + 0.5);
    }

    // Marqueurs de mission : point jaune (cercle de la zone si elle est visible), ou point collé au bord s'il est hors champ.
    const half = size / 2;
    for (const m of f.markers || []) {
      const cx = half + m.u * half, cy = half + m.v * half;
      ctx.lineWidth = 2; ctx.strokeStyle = "#000"; ctx.fillStyle = m.edge ? "rgba(240,200,40,.85)" : "#f0c828";
      if (!m.edge && m.r * half > 6) { ctx.beginPath(); ctx.arc(cx, cy, m.r * half, 0, Math.PI * 2); ctx.strokeStyle = "rgba(240,200,40,.9)"; ctx.stroke(); ctx.strokeStyle = "#000"; }
      ctx.beginPath(); ctx.arc(cx, cy, m.edge ? 4 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // Nord : un « N » sur le bord, qui tourne avec la carte.
    const nx = Math.sin(f.rotation), ny = -Math.cos(f.rotation), r = size / 2 - 11;
    ctx.fillStyle = "#fff"; ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("N", size / 2 + nx * r, size / 2 + ny * r);

    // Joueur : flèche fixe au centre.
    ctx.fillStyle = "#fff"; ctx.strokeStyle = "#000"; ctx.lineWidth = 1.5;
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(f.arrow || 0);
    ctx.translate(-size / 2, -size / 2);
    ctx.beginPath();
    ctx.moveTo(size / 2, size / 2 - 8); ctx.lineTo(size / 2 + 6, size / 2 + 7);
    ctx.lineTo(size / 2, size / 2 + 3); ctx.lineTo(size / 2 - 6, size / 2 + 7);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function setStreet(name) {
    const t = name || "";
    if (t !== lastStreet) { lastStreet = t; street.textContent = t; }
  }

  function dispose() {
    if (street.parentNode) street.parentNode.removeChild(street);
    if (box.parentNode) box.parentNode.removeChild(box);
    if (styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
  }

  return { root: box, render, setStreet, dispose };
}
