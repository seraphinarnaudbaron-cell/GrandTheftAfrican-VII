// Événements aléatoires (Jade, Issue #425) : logique pure. Durées, distances et primes sont DE MA CONCEPTION.
export const TYPES = {
  sac: { titre: 'Sac perdu', etapes: ['Ramasse le sac perdu'], duree: 90, prime: 150, portees: [[40, 120]] },
  colis: { titre: 'Colis urgent', etapes: ['Récupère le colis', 'Livre le colis'], duree: 150, prime: 400, portees: [[40, 120], [200, 400]] },
};
export const REGLAGES = { delaiMin: 90, delaiMax: 180, rayon: 5 };

/** Un nœud de route entre min et max mètres de `de`, tiré avec `hasard` ; null s'il n'y en a pas. */
export function choisirPoint(graphe, de, [min, max], hasard) {
  const bons = (graphe && graphe.nodes ? graphe.nodes : []).filter((n) => { const d = Math.hypot(n.x - de.x, n.z - de.z); return d >= min && d <= max; });
  return bons.length ? bons[Math.min(bons.length - 1, Math.floor(hasard() * bons.length))] : null;
}

export function creerAleatoire(graphe, hasard = Math.random, reglages = REGLAGES) {
  const delai = () => reglages.delaiMin + hasard() * (reglages.delaiMax - reglages.delaiMin);
  const a = { actif: null, attente: delai() };
  const finir = () => { a.actif = null; a.attente = delai(); };
  /** Lance un événement maintenant (tirage au sort si `type` est absent). Renvoie les événements à traiter. */
  a.lancer = (s, type = hasard() < 0.5 ? 'sac' : 'colis') => {
    const def = TYPES[type]; const points = [];
    let de = s;
    for (const portee of def.portees) { const p = choisirPoint(graphe, de, portee, hasard); if (!p) { finir(); return []; } points.push({ x: p.x, y: p.y, z: p.z }); de = p; }
    a.actif = { type, def, points, etape: 0, reste: def.duree };
    return [{ type: 'debut' }];
  };
  /** `s` = { x, z, libre } : `libre` faux (mission, recherche, course) suspend le tirage, sans interrompre un événement en cours. */
  a.avancer = (dt, s) => {
    const e = a.actif;
    if (!e) { if (s.libre) a.attente -= dt; return a.attente <= 0 ? a.lancer(s) : []; }
    e.reste -= dt;
    if (e.reste <= 0) { finir(); return [{ type: 'expire', evenement: e }]; }
    const p = e.points[e.etape];
    if (Math.hypot(s.x - p.x, s.z - p.z) >= reglages.rayon) return [];
    if (++e.etape < e.points.length) return [{ type: 'etape' }];
    finir(); return [{ type: 'reussi', evenement: e, temps: e.def.duree - e.reste }];
  };
  a.annuler = () => { const e = a.actif; if (e) finir(); return !!e; };
  return a;
}
