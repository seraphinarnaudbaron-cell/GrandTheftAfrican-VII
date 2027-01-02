// Stand de tir (Jade, Issue #699) : logique pure. Durée, distances, médailles et primes sont DE MA CONCEPTION.
export const TIR = {
  duree: 30, decompte: 3, attente: 1.5, rayonDepart: 4, rayonSortie: 8, rayonCible: 0.8, hauteur: 1.4, rearmement: 12,
  distances: [10, 28], ecart: 3, seuils: { or: 15, argent: 10, bronze: 5 }, primes: { or: 800, argent: 500, bronze: 250, aucune: 0 },
};

/** Le rayon (origine, direction) touche-t-il la sphère de centre `c` et de rayon `r` ? */
export function touche(o, d, c, r) {
  const n = Math.hypot(d.x, d.y, d.z); if (!n) return false;
  const vx = c.x - o.x, vy = c.y - o.y, vz = c.z - o.z;
  const t = (vx * d.x + vy * d.y + vz * d.z) / n;
  if (t < 0) return false;
  return vx * vx + vy * vy + vz * vz - t * t <= r * r;
}
export const medailleTir = (score) => ['or', 'argent', 'bronze'].find((m) => score >= TIR.seuils[m]) || 'aucune';

/** `poste` = { x, z, heading } ; les cibles sortent devant, le long de ce cap. `hauteurSol(x, z)` donne le sol. */
export function creerTir(poste, hauteurSol, hasard = Math.random) {
  const s = { etat: 'attente', compte: 0, reste: 0, arret: 0, score: 0, cible: null, arme: true };
  const nouvelleCible = () => {
    const d = TIR.distances[0] + hasard() * (TIR.distances[1] - TIR.distances[0]); const l = (hasard() * 2 - 1) * TIR.ecart;
    const x = poste.x + Math.sin(poste.heading) * d + Math.cos(poste.heading) * l;
    const z = poste.z + Math.cos(poste.heading) * d - Math.sin(poste.heading) * l;
    s.cible = { x, y: hauteurSol(x, z) + TIR.hauteur, z };
  };
  /** `j` = { x, z, aPied, libre } */
  s.avancer = (dt, j) => {
    const loin = Math.hypot(j.x - poste.x, j.z - poste.z);
    if (s.etat === 'attente') {
      if (!s.arme) { if (loin > TIR.rearmement) s.arme = true; return []; }
      s.arret = j.libre && j.aPied && loin < TIR.rayonDepart ? s.arret + dt : 0;
      if (s.arret < TIR.attente) return [];
      s.etat = 'decompte'; s.compte = TIR.decompte; return [{ type: 'decompte', n: TIR.decompte }];
    }
    if (!j.aPied || loin > TIR.rayonSortie) return s.annuler() ? [{ type: 'annule' }] : [];
    if (s.etat === 'decompte') {
      const avant = Math.ceil(s.compte); s.compte -= dt;
      if (s.compte <= 0) { s.etat = 'tir'; s.reste = TIR.duree; s.score = 0; nouvelleCible(); return [{ type: 'ouvert' }]; }
      return Math.ceil(s.compte) !== avant ? [{ type: 'decompte', n: Math.ceil(s.compte) }] : [];
    }
    s.reste -= dt;
    if (s.reste > 0) return [];
    const m = medailleTir(s.score); s.etat = 'attente'; s.arme = false; s.cible = null; s.arret = 0;
    return [{ type: 'fini', score: s.score, medaille: m, prime: TIR.primes[m] }];
  };
  s.tirer = (origine, direction) => {
    if (s.etat !== 'tir' || !touche(origine, direction, s.cible, TIR.rayonCible)) return [];
    s.score++; nouvelleCible(); return [{ type: 'touche', score: s.score }];
  };
  s.annuler = () => { if (s.etat === 'attente') return false; s.etat = 'attente'; s.cible = null; s.arret = 0; s.arme = false; return true; };
  return s;
}
