// GPS : projection et dessin du tracé sur la minimap. Même repère que src/ui/minimap-model.js (marqueurs).

// Points monde -> fractions du rayon (u vers la droite, v vers le bas), tournées comme la carte.
export function projeter(points, x, z, rotation, radius) {
  const c = Math.cos(rotation), s = Math.sin(rotation);
  return points.map(p => {
    const dx = p.x - x, dz = p.z - z;
    return { u: (dx * c - dz * s) / radius, v: (dx * s + dz * c) / radius };
  });
}

// Trace la ligne sur un canvas 2D de côté `size` ; le découpage rond vient du CSS de la minimap.
export function dessiner(ctx, route, size) {
  if (!route || route.length < 2) return;
  const half = size / 2;
  ctx.save();
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.beginPath();
  route.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](half + p.u * half, half + p.v * half));
  ctx.lineWidth = 6; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.stroke();
  ctx.lineWidth = 3.5; ctx.strokeStyle = "#b04bff"; ctx.stroke();
  ctx.restore();
}
