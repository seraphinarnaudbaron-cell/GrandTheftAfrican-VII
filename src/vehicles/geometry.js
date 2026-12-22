// Géométrie des véhicules (pure, sans dépendance) : boîte orientée et zone d'impact.
// Repère : avant = (sin h, cos h), droite = (-cos h, sin h). Boîte posée à plat sur state.y ;
// tangage et roulis ignorés (comme dans la physique de Nils).

/** Boîte orientée : centre au sol (x, y, z), demi-dimensions, cap et 4 coins au sol [AvG, AvD, ArD, ArG]. */
export function vehicleBox(state, params) {
  const hw = params.size.w / 2, hl = params.size.l / 2;
  const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
  const rx = -fz, rz = fx; // (-cos h, sin h) = (-fz, fx)
  const corner = (f, r) => ({ x: state.x + fx * f + rx * r, z: state.z + fz * f + rz * r });
  return {
    x: state.x, y: state.y, z: state.z, hw, hl, h: params.size.h, heading: state.heading,
    corners: [corner(hl, -hw), corner(hl, hw), corner(-hl, hw), corner(-hl, -hw)],
  };
}

/** Zone touchée (front|rear|left|right) pour un point de contact du monde (px, pz). */
export function zoneOfPoint(state, params, px, pz) {
  const hw = params.size.w / 2, hl = params.size.l / 2;
  const dx = px - state.x, dz = pz - state.z;
  const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
  const f = dx * fx + dz * fz;
  const r = dx * -fz + dz * fx;
  if (Math.abs(f) / hl >= Math.abs(r) / hw) return f >= 0 ? "front" : "rear";
  return r >= 0 ? "right" : "left";
}

/**
 * Position monde d'une place (seat 0 = conducteur, à gauche ; sièges pairs à gauche, impairs à droite).
 * Voiture : rangées de 2 places, la première devant ; moto/vélo : place 0 au centre, place 1 derrière.
 * y = hauteur de la tête assise (pour l'origine d'un tir ou d'une caméra), pas le sol.
 */
export function seatPositionOf(state, params, seat) {
  const hw = params.size.w / 2, hl = params.size.l / 2;
  let f, r; // f : avance depuis le centre, r : décalage vers la droite
  if (params.type === "moto") { f = seat === 0 ? 0.1 * hl : -0.35 * hl; r = 0; }
  else {
    const row = Math.floor(seat / 2);
    const rows = Math.ceil(params.seats / 2);
    const spacing = Math.min(1.0, (params.size.l * 0.6) / Math.max(rows, 1));
    f = 0.25 * hl - row * spacing;
    r = (seat % 2 === 0 ? -1 : 1) * hw * 0.45; // gauche < 0, droite > 0
    if (params.seats === 1) r = 0;
  }
  // La place est un point FIXE du véhicule : on le fait tourner exactement comme le rendu fait tourner le mesh
  // (`mesh.rotation.set(pitch, cap, roulis)` avec l'ordre `YXZ`, voir src/render/world.js : R = Ry(cap) · Rx(tangage) · Rz(roulis),
  // autour de l'origine du véhicule, au sol). Le mesh regarde +Z et son +X est donc la GAUCHE : « vers la droite » = -X.
  // Sans cela, une moto couchée à 0,9 rad déplace sa selle de ~0,7 m sur le côté et le pilote reste sur l'axe (Issue #488).
  const lx = -r, ly = params.size.h * 0.75, lz = f;
  const roll = state.roll || 0, pitch = state.pitch || 0, heading = state.heading || 0;
  const cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(pitch), sp = Math.sin(pitch), ch = Math.cos(heading), sh = Math.sin(heading);
  const x1 = lx * cr - ly * sr, y1 = lx * sr + ly * cr;      // roulis (autour de l'axe avant Z)
  const y2 = y1 * cp - lz * sp, z2 = y1 * sp + lz * cp;       // tangage (autour de X)
  return { x: state.x + x1 * ch + z2 * sh, y: state.y + y2, z: state.z - x1 * sh + z2 * ch }; // cap (autour de Y)
}

/**
 * Convention des indices de pneus (state.health.tires[i]) :
 *   2 pneus (moto, vélo) : [avant, arrière]
 *   4 pneus : [AvG, AvD, ArG, ArD]
 *   6 pneus (camion, bus) : [AvG, AvD, ArG, ArD, Ar2G, Ar2D] (second essieu arrière)
 * f = avance depuis le centre (m), r = décalage vers la droite (m, gauche < 0).
 */
export function tireLayout(params) {
  const wb = params.wheelbase, half = params.size.w * 0.42;
  const names = ["front-left", "front-right", "rear-left", "rear-right", "rear2-left", "rear2-right"];
  if (params.tires === 2) return [{ name: "front", f: wb / 2, r: 0 }, { name: "rear", f: -wb / 2, r: 0 }];
  const rear2 = Math.max(-params.size.l / 2 + 0.3, -wb / 2 - 1.1);
  return Array.from({ length: params.tires }, (_, i) => ({
    name: names[i], f: i < 2 ? wb / 2 : i < 4 ? -wb / 2 : rear2, r: (i % 2 === 0 ? -1 : 1) * half,
  }));
}

/** Indices de pneus d'un côté : "all", "front", "rear", "left", "right", un entier ou un tableau d'entiers. */
export function tireIndices(params, which) {
  const lay = tireLayout(params), n = lay.length;
  if (Number.isInteger(which)) return which >= 0 && which < n ? [which] : [];
  if (Array.isArray(which)) return [...new Set(which.filter((i) => Number.isInteger(i) && i >= 0 && i < n))];
  const pick = (fn) => lay.map((t, i) => (fn(t) ? i : -1)).filter((i) => i >= 0);
  if (which === "all") return pick(() => true);
  if (which === "front") return pick((t) => t.f > 0);
  if (which === "rear") return pick((t) => t.f < 0);
  if (which === "left") return pick((t) => t.r < 0);
  if (which === "right") return pick((t) => t.r > 0);
  return [];
}

/** Position monde (x, z) de chaque pneu. */
export function tireWorldPositions(state, params) {
  const fx = Math.sin(state.heading), fz = Math.cos(state.heading), rx = -fz, rz = fx;
  return tireLayout(params).map((t) => ({ x: state.x + fx * t.f + rx * t.r, z: state.z + fz * t.f + rz * t.r }));
}

/** Distance d'un point (px, pz) au segment [a, b] dans le plan du sol. */
export function distToSegment(px, pz, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
  const t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / l2)) : 0;
  return Math.hypot(px - (a.x + t * dx), pz - (a.z + t * dz));
}

/** Distance minimale entre deux segments [p1, p2] et [q1, q2] dans le plan du sol (0 s'ils se croisent). */
export function segmentDistance(p1, p2, q1, q2) {
  const cross = (o, a, b) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
  const d1 = cross(q1, q2, p1), d2 = cross(q1, q2, p2), d3 = cross(p1, p2, q1), d4 = cross(p1, p2, q2);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
  return Math.min(distToSegment(p1.x, p1.z, q1, q2), distToSegment(p2.x, p2.z, q1, q2), distToSegment(q1.x, q1.z, p1, p2), distToSegment(q2.x, q2.z, p1, p2));
}
