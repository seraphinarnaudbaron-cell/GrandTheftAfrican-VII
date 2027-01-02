// Lecture PURE des touchers (sans DOM), même forme que la manette (input.setTouch, #508).
// Moitié gauche : stick flottant (déplacement). Moitié droite : stick flottant (vitesse de regard).
export function createTouch({ radius = 60, deadzone = 0.12 } = {}) {
  const fingers = new Map(); // id -> { role, x0, y0, x, y }
  const role = (r) => [...fingers.values()].find((f) => f.role === r);
  const stick = (f) => {
    if (!f) return [0, 0];
    const dx = (f.x - f.x0) / radius, dy = (f.y - f.y0) / radius;
    const len = Math.hypot(dx, dy);
    if (len <= deadzone) return [0, 0];
    const k = (Math.min(len, 1) - deadzone) / (1 - deadzone) / len;
    return [dx * k, dy * k];
  };
  return {
    start(id, x, y, width) {
      const r = x < width / 2 ? "move" : "look";
      if (!role(r)) fingers.set(id, { role: r, x0: x, y0: y, x, y }); // un seul doigt par zone
    },
    move(id, x, y) { const f = fingers.get(id); if (f) { f.x = x; f.y = y; } },
    end(id) { fingers.delete(id); },
    reset() { fingers.clear(); },
    finger: (r) => role(r) || null,
    /** null sans doigt. move.z = avant ; look.y = bas. */
    state() {
      if (!fingers.size) return null;
      const [mx, my] = stick(role("move")), [lx, ly] = stick(role("look"));
      return { move: { x: mx, z: 0 - my }, look: { x: lx, y: ly }, lt: 0, rt: 0, codes: [] };
    },
  };
}
