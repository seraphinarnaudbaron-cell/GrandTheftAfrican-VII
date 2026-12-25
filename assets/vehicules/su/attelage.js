// Cinématique pure d'un attelage (aucun Three.js). Convention du jeu : avant = +z local, monde = (sin cap, cos cap).
export const ARTICULATION_MAX = 1.3;   // radians : évite que la remorque traverse le véhicule en marche arrière
export const ecartAngle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const pointAttelage = (v, longueur, recul = 0.2) => ({ x: v.x - Math.sin(v.heading) * (longueur / 2 + recul), z: v.z - Math.cos(v.heading) * (longueur / 2 + recul) });

/**
 * prec : { x, z, heading } = essieu de la remorque à l'image précédente (ou null) ; h : point d'attelage ; capVoiture ; d : attelage -> essieu.
 * L'essieu est tiré vers l'attelage à distance constante. Après un saut (téléport, > d + 5 m) la remorque est réalignée.
 */
export function suivre(prec, h, capVoiture, d, corriger = null) {
  let cap = capVoiture;
  if (prec && Math.hypot(h.x - prec.x, h.z - prec.z) <= d + 5) {
    const dx = h.x - prec.x, dz = h.z - prec.z;
    cap = Math.hypot(dx, dz) > 1e-6 ? Math.atan2(dx, dz) : prec.heading;
    const e = ecartAngle(cap, capVoiture);
    if (Math.abs(e) > ARTICULATION_MAX) cap = capVoiture + Math.sign(e) * ARTICULATION_MAX;
  }
  // Obstacle : `corriger(avant, voulu)` renvoie l'essieu repoussé ; la remorque pivote alors autour de l'attelage (longueur conservée).
  if (corriger && prec) {
    const voulu = { x: h.x - Math.sin(cap) * d, z: h.z - Math.cos(cap) * d };
    const c = corriger(prec, voulu);
    if (c && Math.hypot(c.x - voulu.x, c.z - voulu.z) > 1e-4 && Math.hypot(h.x - c.x, h.z - c.z) > 1e-6) {
      cap = Math.atan2(h.x - c.x, h.z - c.z);
      const e = ecartAngle(cap, capVoiture);
      if (Math.abs(e) > ARTICULATION_MAX) cap = capVoiture + Math.sign(e) * ARTICULATION_MAX;
    }
  }
  return { x: h.x - Math.sin(cap) * d, z: h.z - Math.cos(cap) * d, heading: cap };
}
