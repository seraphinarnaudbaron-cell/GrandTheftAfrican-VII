// Course de rue contre la montre (Jade, Issue #425) : logique pure, sans Three ni DOM.
// Les distances, temps de médaille et primes sont DE MA CONCEPTION : MECANIQUES §13 ne donne aucun chiffre.
export const CONFIG = {
  longueur: 900, espacement: 150, rayonDepart: 8, rayonPoint: 12, arretMax: 1.5, attenteDepart: 1.5,
  decompte: 3, horsVoitureMax: 10, rearmement: 25, rayonIndice: 30, rayonAbandon: 80,
  vitesses: { or: 18, argent: 14, bronze: 10, limite: 5 },   // m/s de moyenne
  primes: { or: 1000, argent: 600, bronze: 300, aucune: 100 },
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Parcours déterministe sur le graphe de routes : départ au nœud le plus proche de `depuis`, sans repasser par un nœud, au plus droit d'abord. */
export function construireParcours(graphe, depuis, config = CONFIG) {
  const noeuds = graphe && graphe.nodes; if (!noeuds || !noeuds.length || !depuis) return null;
  const premier = noeuds.filter((n) => graphe.neighbors(n.id).length).sort((a, b) => dist(a, depuis) - dist(b, depuis))[0];
  if (!premier) return null;
  let meilleur = [premier], meilleureLg = 0, essais = 0;
  const vus = new Set([premier.id]);
  const chercher = (chemin, lg) => {
    if (lg > meilleureLg) { meilleureLg = lg; meilleur = [...chemin]; }
    if (lg >= config.longueur || ++essais > 4000) return true;
    const ici = chemin[chemin.length - 1], avant = chemin[chemin.length - 2];
    const cap = avant ? Math.atan2(ici.x - avant.x, ici.z - avant.z) : null;
    const virage = (n) => (cap === null ? 0 : Math.abs(Math.atan2(Math.sin(Math.atan2(n.x - ici.x, n.z - ici.z) - cap), Math.cos(Math.atan2(n.x - ici.x, n.z - ici.z) - cap))));
    const suivants = graphe.neighbors(ici.id).map((v) => v.node).filter((n) => !vus.has(n.id) && virage(n) < 2.2).sort((a, b) => virage(a) - virage(b));
    for (const n of suivants) {
      vus.add(n.id); chemin.push(n);
      const fini = chercher(chemin, lg + dist(ici, n));
      chemin.pop(); vus.delete(n.id);
      if (fini) return true;
    }
    return false;
  };
  chercher([premier], 0);
  if (meilleur.length < 2 || meilleureLg < config.espacement) return null;
  const points = [], trace = [{ x: meilleur[0].x, y: meilleur[0].y, z: meilleur[0].z }]; let cumul = 0, prochain = config.espacement;
  const total = Math.min(meilleureLg, config.longueur);
  for (let i = 1; i < meilleur.length; i++) {
    const a = meilleur[i - 1], b = meilleur[i], l = dist(a, b);
    while (l > 0 && prochain <= cumul + l && prochain < total - config.espacement / 2) {
      const t = (prochain - cumul) / l;
      points.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
      prochain += config.espacement;
    }
    if (cumul + l >= total) { const t = (total - cumul) / l; points.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }); trace.push(points[points.length - 1]); break; }
    cumul += l; trace.push({ x: b.x, y: b.y, z: b.z });
  }
  const [a, b] = meilleur;
  return { depart: { x: a.x, y: a.y, z: a.z, heading: Math.atan2(b.x - a.x, b.z - a.z) }, points, trace, longueur: total };
}

export const medaille = (temps, longueur, config = CONFIG) => ['or', 'argent', 'bronze'].find((m) => temps <= longueur / config.vitesses[m]) || 'aucune';

export function creerCourse(parcours, config = CONFIG) {
  const limite = Math.ceil(parcours.longueur / config.vitesses.limite);
  const c = { etat: 'attente', temps: 0, point: 0, compte: 0, arret: 0, hors: 0, arme: true, limite };
  const finir = (etat) => { c.etat = etat; c.arme = false; };
  /** `s` = { x, z, vitesse (m/s), auVolant }. Renvoie la liste des événements de cette image. */
  c.avancer = (dt, s) => {
    const ev = []; const d = dist(s, parcours.depart);
    if (c.etat === 'finie' || c.etat === 'ratee') { if (d > config.rearmement || !s.auVolant) c.etat = 'attente'; else return ev; }
    if (c.etat === 'attente') {
      if (!c.arme) { if (d > config.rearmement || !s.auVolant) c.arme = true; return ev; }
      c.arret = s.auVolant && d < config.rayonDepart && s.vitesse < config.arretMax ? c.arret + dt : 0;
      if (c.arret >= config.attenteDepart) { c.etat = 'decompte'; c.compte = config.decompte; ev.push({ type: 'decompte', n: Math.ceil(c.compte) }); }
    } else if (c.etat === 'decompte') {
      if (!s.auVolant || d > config.rayonDepart) { c.etat = 'attente'; c.arret = 0; ev.push({ type: 'annulee' }); return ev; }
      const avant = Math.ceil(c.compte); c.compte -= dt;
      if (c.compte <= 0) { c.etat = 'course'; c.temps = 0; c.point = 0; c.hors = 0; ev.push({ type: 'depart' }); }
      else if (Math.ceil(c.compte) !== avant) ev.push({ type: 'decompte', n: Math.ceil(c.compte) });
    } else if (c.etat === 'course') {
      c.temps += dt; c.hors = s.auVolant ? 0 : c.hors + dt;
      if (c.hors > config.horsVoitureMax) { finir('ratee'); ev.push({ type: 'ratee', raison: 'left-vehicle' }); return ev; }
      if (c.temps > limite) { finir('ratee'); ev.push({ type: 'ratee', raison: 'timeout' }); return ev; }
      if (s.auVolant && dist(s, parcours.points[c.point]) < config.rayonPoint) {
        c.point++;
        if (c.point >= parcours.points.length) { const m = medaille(c.temps, parcours.longueur, config); finir('finie'); ev.push({ type: 'finie', temps: c.temps, medaille: m, prime: config.primes[m] }); }
        else ev.push({ type: 'point', n: c.point });
      }
    }
    return ev;
  };
  c.remettre = () => { c.etat = 'attente'; c.arret = 0; c.temps = 0; c.point = 0; c.arme = true; };
  return c;
}
