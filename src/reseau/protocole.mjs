// Jeu à deux (décision 0019) : calculs purs, testés sous Node. Un pair n'est PAS de confiance : tout message est validé.
export const ENVOIS_PAR_S = 15;
export const MAX_RECUS_PAR_S = 40;
export const SILENCE_MAX_MS = 10000;   // signal de départ perdu (plantage, coupure) : on libère la place
export const REFUS = Object.freeze({ plein: 1 });   // « la place est prise », envoyé au seul joueur en trop
export const estRefus = (m) => !!m && typeof m === 'object' && m.plein === 1;
export const silencieux = (dernierRecu, maintenant) => maintenant - dernierRecu > SILENCE_MAX_MS;

/** Code de salon venu de l'URL : 8 à 40 caractères sûrs (assez long pour ne pas être deviné), sinon null. */
export function lireSalon(recherche) {
  const s = new URLSearchParams(recherche).get('salon');
  return s && /^[A-Za-z0-9_-]{8,40}$/.test(s) ? s : null;
}
/** ?salon=nouveau : remplace par un code aléatoire de 16 caractères. `octets` : au moins 16 valeurs de crypto.getRandomValues. Renvoie la nouvelle partie « ?… » ou null. */
export function nouveauSalon(recherche, octets) {
  const q = new URLSearchParams(recherche);
  if (q.get('salon') !== 'nouveau') return null;
  const lettres = 'abcdefghijkmnpqrstuvwxyz23456789';   // 32 signes, sans l/1/o/0 qui se confondent
  q.set('salon', Array.from(octets.slice(0, 16), (n) => lettres[n % 32]).join(''));
  return `?${q}`;
}
const borne = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
export function encoder(t, aPied) {
  return { x: +t.position.x.toFixed(2), y: +t.position.y.toFixed(2), z: +t.position.z.toFixed(2), h: +t.heading.toFixed(3), s: +(t.speed || 0).toFixed(2), o: aPied ? 1 : 0 };
}
/** Message reçu → état propre, ou null s'il est invalide. */
export function decoder(m) {
  if (!m || typeof m !== 'object') return null;
  if (!borne(m.x, -20000, 20000) || !borne(m.z, -20000, 20000) || !borne(m.y, -5000, 5000) || !borne(m.h, -1000, 1000) || !borne(m.s, 0, 40) || (m.o !== 0 && m.o !== 1)) return null;
  return { x: m.x, y: m.y, z: m.z, h: m.h, s: m.s, o: m.o };
}
/** Limiteur : true si le message est accepté (au plus `max` par seconde glissante). */
export function limiteur(max = MAX_RECUS_PAR_S) {
  const vus = [];
  return (maintenant) => {
    while (vus.length && maintenant - vus[0] >= 1000) vus.shift();
    if (vus.length >= max) return false;
    vus.push(maintenant); return true;
  };
}
/** Rapproche l'état affiché de la cible ; saute d'un coup au-delà de 15 m (téléportation). Le cap prend le plus court chemin. */
export function lisser(a, b, dt) {
  if (!a || Math.hypot(b.x - a.x, b.z - a.z) > 15) return { ...b };
  const k = 1 - Math.exp(-12 * dt);
  const dh = Math.atan2(Math.sin(b.h - a.h), Math.cos(b.h - a.h));
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, h: a.h + dh * k, s: b.s, o: b.o };
}
