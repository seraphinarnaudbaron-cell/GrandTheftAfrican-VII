// Niveau de recherche : logique PURE (aucun THREE, aucun DOM, aucun module du jeu).
// Voir claude/MECANIQUES.md §6. Le branchement au jeu est dans index.js.
//
// Phases :
//   idle      aucune étoile
//   chasing   la police voit le joueur (ou vient d'être alertée) : étoiles fixes
//   searching le joueur est hors de vue : la police fouille autour de `lastKnown` ; le minuteur
//             `searchLeft` descend (il repart de zéro si la police revoit le joueur)
//   lost      minuteur écoulé : les étoiles viennent de tomber (affichage bref, puis retour à idle)

import { CRIMES, HEAT_THRESHOLDS, SEARCH_TIME, DEFAULTS } from "./crimes.js";

export function createWantedSystem(opts = {}) {
  const cfg = { ...DEFAULTS, ...opts };
  const crimes = opts.crimes || CRIMES;
  const thresholds = opts.heatThresholds || HEAT_THRESHOLDS;
  const searchTime = opts.searchTime || SEARCH_TIME;
  const emit = opts.emit || (() => {});

  let stars = 0, heat = 0, floorStars = 0, phase = "idle";
  let unseen = 0, searchLeft = 0, lostLeft = 0;
  let lastKnown = null;
  let pending = [];   // alertes de témoins : { left, crime, position }

  const starsFromHeat = (h) => { let s = 0; for (let i = 1; i < thresholds.length; i++) if (h >= thresholds[i]) s = i; return s; };
  const copy = (p) => p ? { x: p.x, z: p.z, ...(p.y !== undefined ? { y: p.y } : {}) } : null;

  function setPhase(next) {
    if (next === phase) return;
    const previous = phase; phase = next;
    emit("wanted:phase", { phase, previous, stars });
  }

  function setStars(n, crime) {
    n = Math.max(0, Math.min(cfg.maxStars, n | 0));
    if (n === stars) return;
    const previous = stars; stars = n;
    emit("wanted:change", { stars, previous, phase, crime: crime || null });
  }

  // Un crime est signalé. `seen` : "police" (un agent l'a vu : effet immédiat), "witness" (un civil
  // l'a vu : la police est alertée après `witnessDelay`), ou faux (personne : ignoré), sauf pour
  // un crime `anySight`. Renvoie true si le crime est pris en compte (immédiatement ou en attente).
  function reportCrime(id, { position = null, seen = "police" } = {}) {
    const c = crimes[id];
    if (!c) return false;
    if (c.anySight) seen = "police";
    if (!seen) return false;
    if (seen === "witness") { pending.push({ left: cfg.witnessDelay, id, position: copy(position) }); return true; }
    apply(id, c, position);
    return true;
  }

  function apply(id, c, position) {
    heat += c.heat || 0;
    floorStars = Math.max(floorStars, c.stars || 0);
    if (position) lastKnown = copy(position);
    const target = Math.max(floorStars, starsFromHeat(heat));
    if (target <= 0) return;
    setStars(Math.max(stars, target), id);
    unseen = 0;
    if (phase === "idle" || phase === "lost" || phase === "searching") {
      lostLeft = 0;
      setPhase("chasing");
    }
    emit("wanted:crime", { crime: id, stars, position: copy(position) });
  }

  // À appeler à chaque frame avec ce que la police voit : { seen: bool, position?: {x,z} }.
  function observe({ seen, position } = {}) {
    if (stars === 0 || phase === "lost") return;
    if (seen) {
      unseen = 0;
      if (position) lastKnown = copy(position);
      if (phase === "searching") { searchLeft = 0; setPhase("chasing"); }
    }
    observed = !!seen;
  }
  let observed = true;

  function update(dt) {
    // Alertes de témoins
    if (pending.length) {
      const due = [];
      pending = pending.filter(p => (p.left -= dt) > 0 ? true : (due.push(p), false));
      for (const p of due) apply(p.id, crimes[p.id], p.position);
    }
    if (phase === "idle") {
      if (cfg.heatDecay && heat > 0) { heat = Math.max(0, heat - cfg.heatDecay * dt); if (heat === 0) floorStars = 0; }
      return;
    }
    if (phase === "chasing") {
      if (observed) { unseen = 0; }
      else {
        unseen += dt;
        if (unseen >= cfg.sightGrace) { searchLeft = searchTime[stars] ?? searchTime[searchTime.length - 1]; setPhase("searching"); }
      }
    } else if (phase === "searching") {
      searchLeft -= dt;
      if (searchLeft <= 0) { searchLeft = 0; lostLeft = cfg.lostHold; setPhase("lost"); emit("wanted:lost", { stars, lastKnown: copy(lastKnown) }); }
    } else if (phase === "lost") {
      lostLeft -= dt;
      if (lostLeft <= 0) clear("lost");
    }
    observed = false;   // doit être ré-affirmé par observe() à la frame suivante
  }

  // La police a perdu la trace du joueur (il a changé de véhicule hors de vue) : on passe directement à `lost`.
  // Sans effet en poursuite : tant qu'un agent le voit, rien à perdre.
  function loseTrack(reason = "lost-track") {
    if (stars === 0 || phase !== "searching") return false;
    searchLeft = 0; lostLeft = cfg.lostHold;
    setPhase("lost");
    emit("wanted:lost", { stars, lastKnown: copy(lastKnown), reason });
    return true;
  }

  // Efface la recherche (mort, arrestation, mission, triche…).
  function clear(reason = "clear") {
    const previous = stars;
    pending = []; heat = 0; floorStars = 0; unseen = 0; searchLeft = 0; lostLeft = 0; lastKnown = null; observed = true;
    stars = 0;
    if (previous > 0) emit("wanted:change", { stars: 0, previous, phase, reason });
    setPhase("idle");
    if (previous > 0) emit("wanted:cleared", { previous, reason });
  }

  // Fixe directement un niveau (missions, debug) ; passe par la phase `chasing`.
  function setLevel(n, position = null) {
    if (n <= 0) return clear("set");
    floorStars = Math.max(floorStars, n); heat = Math.max(heat, thresholds[Math.min(n, thresholds.length - 1)]);
    if (position) lastKnown = copy(position);
    setStars(n, "set"); unseen = 0; lostLeft = 0;
    setPhase("chasing");
  }

  return {
    reportCrime, observe, update, clear, setLevel, loseTrack,
    get stars() { return stars; },
    get phase() { return phase; },
    get heat() { return heat; },
    get lastKnown() { return copy(lastKnown); },
    get searchLeft() { return searchLeft; },
    // 1 = vient de perdre la vue, 0 = police semée (pour faire clignoter les étoiles : Kira)
    get searchProgress() { return phase === "searching" ? searchLeft / (searchTime[stars] || 1) : phase === "chasing" ? 1 : 0; },
    get pendingAlerts() { return pending.length; },
    serialize() { return { stars, heat, floorStars, phase, searchLeft, lastKnown: copy(lastKnown) }; },
    deserialize(d = {}) {
      const previous = stars, previousPhase = phase;
      stars = Math.max(0, Math.min(cfg.maxStars, d.stars | 0)); heat = +d.heat || 0; floorStars = d.floorStars | 0;
      phase = stars > 0 ? "searching" : "idle";       // à la reprise, la police a perdu le joueur de vue
      searchLeft = stars > 0 ? (searchTime[stars] ?? 30) : 0; lostLeft = 0; unseen = 0; pending = [];
      lastKnown = copy(d.lastKnown); observed = false;
      // L'interface (Kira) ne lit pas l'état : elle suit les événements, il faut donc lui dire ce qui a été restauré.
      if (stars !== previous) emit("wanted:change", { stars, previous, phase, reason: "load" });
      if (phase !== previousPhase) emit("wanted:phase", { phase, previous: previousPhase, stars });
    },
  };
}
