// Demi-tour en plusieurs manœuvres au bout d'un cul-de-sac (Gaia). La corde entre les deux voies (2 à 9 m) est plus courte que le rayon de
// braquage : au lieu de tourner en rond, le conducteur s'arrête puis enchaîne marche avant braquée à gauche et marche arrière braquée à droite.
// Volant : négatif = gauche en marche avant ; en marche arrière, positif fait tourner dans le même sens. Frein à l'arrêt = marche arrière.
import { wrapPi } from "./network.js";

const DONE = 0.4;        // écart de cap (rad) à partir duquel la conduite normale reprend
const MAX_SECONDS = 40;  // au-delà, on rend la main quoi qu'il arrive (la conduite normale ou le retrait pour blocage prennent le relais)

/** Faut-il manœuvrer ici ? Demi-tour (même arête), chaussée de moins de 14 m, et début de la courbe à distance d'arrêt. */
export function needsKTurn(net, d, s, leg, v) {
  if (!d.next || d.next.edgeId !== d.seg.edgeId || d.seg.edge.width >= 14) return false;
  return net.movement(d.seg, d.next, leg).sA - s <= (v * v) / 10 + 2; // assez tôt pour s'arrêter droit, avant d'entamer la courbe
}

/** Démarre la manœuvre : mémorise le repère de départ (cap d'arrivée, côté gauche). */
export function startKTurn(d, self) {
  d.kturn = { phase: "stop", t: 0, h: self.heading, goal: wrapPi(d.seg.heading + Math.PI), x: self.x, z: self.z, px: self.x, pz: self.z };
}

/** Un véhicule ou un piéton dans la direction où l'on va bouger (`dir` = +1 avant, −1 arrière) ? */
function obstructed(others, self, dir) {
  const fx = Math.sin(self.heading) * dir, fz = Math.cos(self.heading) * dir;
  for (const o of others) {
    if (o.id === self.id) continue;
    const dx = o.x - self.x, dz = o.z - self.z, along = dx * fx + dz * fz;
    if (along > 0 && along < (self.len + o.len) / 2 + 1.2 && Math.abs(dx * fz - dz * fx) < (self.w + o.w) / 2 + 0.3) return true;
  }
  return false;
}

/**
 * Un pas de manœuvre. Écrit dans `cmd` ; renvoie true quand le demi-tour est fini (le cap vise la sortie).
 * `room` : déplacement latéral permis vers la gauche depuis le départ (m) ; le recul peut revenir 1,5 m au-delà du départ.
 */
export function stepKTurn(k, self, others, dt, cmd, room) {
  k.t += dt;
  cmd.throttle = 0; cmd.brake = 0; cmd.steer = 0; cmd.handbrake = false; cmd.horn = false;
  const speed = Math.abs(self.vf);
  if (k.t > MAX_SECONDS || Math.abs(wrapPi(k.goal - self.heading)) < DONE) return true;
  // Déplacement vers la gauche (cap de départ + 90°) et distance parcourue dans la phase.
  const left = (self.x - k.x) * Math.cos(k.h) - (self.z - k.z) * Math.sin(k.h), run = Math.hypot(self.x - k.px, self.z - k.pz);
  if (k.phase === "stop") {
    if (speed < 0.6) { k.phase = "fwd"; k.px = self.x; k.pz = self.z; } else { cmd.brake = 0.7; return false; }
  }
  if (k.phase === "fwd" && (left > room || run > 7)) { k.phase = "rev"; k.px = self.x; k.pz = self.z; }
  else if (k.phase === "rev" && (left < -1.5 || run > 5)) { k.phase = "fwd"; k.px = self.x; k.pz = self.z; }
  const dir = k.phase === "fwd" ? 1 : -1;
  if (obstructed(others, self, dir)) {
    k.wait = (k.wait ?? 0) + dt;
    // Gêné dans ce sens : on repart dans l'autre ; si ça dure (deux voitures dans la même impasse), on rend la main pour éviter l'interblocage.
    if (k.wait > 6) return true;
    if (k.wait > 1.5 && !obstructed(others, self, -dir)) { k.phase = dir > 0 ? "rev" : "fwd"; k.px = self.x; k.pz = self.z; }
    cmd.handbrake = true; return false;
  }
  // Obstacle du décor (mur, arbre, talus : inconnu du trafic) : on pousse sans avancer, donc on repart dans l'autre sens.
  k.still = speed < 0.2 ? (k.still ?? 0) + dt : 0;
  if (k.still > 1.5) { k.still = 0; k.phase = dir > 0 ? "rev" : "fwd"; k.px = self.x; k.pz = self.z; return false; }
  cmd.steer = -dir;
  if (dir > 0) { if (speed < 2.5 || self.vf < 0) cmd.throttle = 0.5; }
  else if (self.vf > -2.2) cmd.brake = 0.9; // hors bitume, un recul trop faible cale
  return false;
}
