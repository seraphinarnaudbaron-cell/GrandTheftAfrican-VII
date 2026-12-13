// Objectifs de mission (Mona). Pur : aucune dépendance à Three.js, au DOM ni au noyau,
// pour tourner sous Node (tests, CI).
//
// Un objectif est décrit par des DONNÉES : { type, ...paramètres } (types : goto, wait, event, inVehicle, notInVehicle, kill, deliver, wanted, say, all, any). `createObjective(spec)`
// renvoie un petit objet à état avec :
//   update(dt, ctx) -> true quand l'objectif est atteint   (ctx = { player, stars })
//   onEvent(nom, data) -> true quand l'objectif est atteint par un événement
//   target() -> { x, z, radius } | null    (pour que l'interface / la carte affiche un marqueur)
//   begin() (facultatif) : appelé par le moteur quand l'étape démarre (l'objectif « say » y publie sa première ligne)
//   createObjective(spec, { emit, mission, step }) : `emit` publie un événement du bus (dialogue:line…)

// Types ajoutés par le chef le 2026-12-07 pour #106 (Mona absente) : kill, deliver, wanted. Leurs noms d'événements
// et leurs données sont ceux de la décision 0008 (PROPOSÉ) : `combat:kill { victimKind, victimId, weaponId, ... }`
// (Iris), `wanted:change { stars }`, `wanted:lost`, `wanted:cleared` (Jules).
export const OBJECTIVE_TYPES = ["goto", "wait", "event", "inVehicle", "notInVehicle", "kill", "deliver", "wanted", "say", "all", "any"];
export const WANTED_GOALS = ["reach", "lost", "cleared", "none"];

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

/** Durée d'affichage d'une ligne de sous-titre (s de jeu) si les données n'en donnent pas : lecture confortable, entre 2 et 12 s. */
export function lineDuration(line) {
  if (isNum(line.duration)) return Math.max(1, line.duration); // l'interface affiche au minimum 1 s
  return Math.min(12, Math.max(2, 1 + String(line.text ?? "").length * 0.06));
}

/** Vrai si toutes les clés de `match` valent la même chose dans `data` (égalité stricte, un niveau). */
export function matches(data, match) {
  if (!match) return true;
  for (const [k, v] of Object.entries(match)) if (data?.[k] !== v) return false;
  return true;
}

/** Renvoie une liste d'erreurs lisibles (vide si l'objectif est valide). */
export function validateObjective(spec, where = "objectif") {
  const errs = [];
  if (!spec || typeof spec !== "object") return [`${where} : objet attendu`];
  if (!OBJECTIVE_TYPES.includes(spec.type)) return [`${where} : type inconnu « ${spec.type} » (attendu : ${OBJECTIVE_TYPES.join(", ")})`];
  if (spec.type === "goto") {
    if (spec.poi !== undefined) {
      // Lieu de la ville (Fidel), résolu au démarrage par le module : { kind: "hospital" | "police", index? }
      if (typeof spec.poi?.kind !== "string" || !spec.poi.kind) errs.push(`${where} : poi demande un kind (ex. "hospital")`);
      if (spec.poi?.index !== undefined && !(Number.isInteger(spec.poi.index) && spec.poi.index >= 0)) errs.push(`${where} : poi.index doit être un entier >= 0`);
    } else if (!isNum(spec.x) || !isNum(spec.z)) errs.push(`${where} : goto demande x et z numériques (ou un poi)`);
    if (spec.radius !== undefined && !(isNum(spec.radius) && spec.radius > 0)) errs.push(`${where} : radius doit être > 0`);
  }
  if (spec.type === "wait" && !(isNum(spec.seconds) && spec.seconds >= 0)) errs.push(`${where} : wait demande seconds >= 0`);
  if (spec.type === "all" || spec.type === "any") {
    if (!Array.isArray(spec.of) || spec.of.length === 0) errs.push(`${where} : ${spec.type} demande une liste « of » non vide`);
    else spec.of.forEach((c, i) => errs.push(...validateObjective(c, `${where} > ${spec.type}[${i}]`)));
  }
  if (spec.type === "say") {
    if (!Array.isArray(spec.lines) || spec.lines.length === 0) errs.push(`${where} : say demande une liste « lines » non vide`);
    else spec.lines.forEach((l, i) => {
      if (typeof l?.speaker !== "string" || !l.speaker) errs.push(`${where} > lines[${i}] : speaker manquant`);
      if (typeof l?.text !== "string" || !l.text) errs.push(`${where} > lines[${i}] : text manquant`);
      if (l?.duration !== undefined && !(isNum(l.duration) && l.duration > 0)) errs.push(`${where} > lines[${i}] : duration doit être > 0`);
    });
  }
  if (spec.type === "kill") {
    if (spec.count !== undefined && !(Number.isInteger(spec.count) && spec.count >= 1)) errs.push(`${where} : kill demande count entier >= 1`);
    for (const k of ["victimKind", "weaponId"]) if (spec[k] !== undefined && typeof spec[k] !== "string") errs.push(`${where} : ${k} doit être une chaîne`);
  }
  if (spec.type === "deliver") {
    if (spec.poi !== undefined) {
      if (typeof spec.poi?.kind !== "string" || !spec.poi.kind) errs.push(`${where} : poi demande un kind (ex. "hospital")`);
    } else if (!isNum(spec.x) || !isNum(spec.z)) errs.push(`${where} : deliver demande x et z numériques (ou un poi)`);
    if (spec.radius !== undefined && !(isNum(spec.radius) && spec.radius > 0)) errs.push(`${where} : radius doit être > 0`);
  }
  if (spec.type === "wanted") {
    if (!WANTED_GOALS.includes(spec.goal)) errs.push(`${where} : wanted demande goal parmi ${WANTED_GOALS.join(", ")}`);
    if (spec.stars !== undefined && !(Number.isInteger(spec.stars) && spec.stars >= 1 && spec.stars <= 5)) errs.push(`${where} : stars doit être un entier de 1 à 5`);
  }
  if (spec.type === "event" && (typeof spec.name !== "string" || !spec.name.includes(":"))) errs.push(`${where} : event demande un nom « module:action »`);
  return errs;
}

export function createObjective(spec, env = {}) {
  // Objectifs combinés : « all » = tous les sous-objectifs (dans n'importe quel ordre, chacun reste
  // validé une fois atteint), « any » = le premier atteint suffit.
  if (spec.type === "all" || spec.type === "any") {
    const kids = spec.of.map((c) => ({ obj: createObjective(c, env), done: false }));
    const check = () => (spec.type === "all" ? kids.every((k) => k.done) : kids.some((k) => k.done));
    return {
      spec,
      begin() { for (const k of kids) k.obj.begin?.(); },
      active: () => kids.some((k) => !k.done && k.obj.active?.()),
      update(dt, ctx) {
        for (const k of kids) if (!k.done && k.obj.update(dt, ctx)) k.done = true;
        return check();
      },
      onEvent(name, data) {
        for (const k of kids) if (!k.done && k.obj.onEvent(name, data)) k.done = true;
        return check();
      },
      // Marqueur : le premier sous-objectif non atteint qui a une cible.
      target() {
        for (const k of kids) if (!k.done) { const t = k.obj.target(); if (t) return t; }
        return null;
      },
      remaining: () => kids.filter((k) => !k.done).length,
    };
  }
  // Dialogue : Mona gère l'ordre et la durée, l'interface (Kira) ne fait qu'afficher (contrat de l'Issue #87).
  // Une ligne à la fois : `dialogue:line { id, mission, speaker, text, duration, voice? }`, la suivante remplace la précédente.
  if (spec.type === "say") {
    let i = 0, t = 0, began = false;
    const say = () => {
      const l = spec.lines[i];
      env.emit?.("dialogue:line", { id: `${env.mission}:${env.step}:${i}`, mission: env.mission, speaker: l.speaker, text: l.text, duration: lineDuration(l), ...(l.voice !== undefined && { voice: l.voice }) });
    };
    return {
      spec,
      begin() { if (!began) { began = true; say(); } },
      active: () => began && i < spec.lines.length,
      update(dt) {
        if (!began) return false;
        t += dt;
        while (i < spec.lines.length && t >= lineDuration(spec.lines[i])) {
          t -= lineDuration(spec.lines[i]);
          i++;
          if (i < spec.lines.length) say();
        }
        return i >= spec.lines.length;
      },
      onEvent: () => false,
      target: () => null,
    };
  }
  let elapsed = 0, kills = 0;
  const radius = spec.radius ?? 5;
  return {
    spec,
    update(dt, ctx) {
      elapsed += dt;
      const p = ctx?.player;
      switch (spec.type) {
        case "goto": {
          const pos = p?.position;
          return !!pos && Math.hypot(pos.x - spec.x, pos.z - spec.z) <= radius;
        }
        case "wait": return elapsed >= spec.seconds;
        case "inVehicle": return p?.inVehicle != null && (spec.id === undefined || p.inVehicle === spec.id);
        case "notInVehicle": return !!p && p.inVehicle == null;
        // Recherche déjà en cours au début de l'étape : aucun événement ne viendra, on lit l'état (ctx.stars).
        case "wanted":
          if (spec.goal === "reach") return (ctx?.stars ?? 0) >= (spec.stars ?? 1);
          if (spec.goal === "none") return (ctx?.stars ?? 0) === 0; // pas (ou plus) recherché : état lu, sans événement
          return false;
        // Véhicule à livrer : le joueur est AU VOLANT (du véhicule `id` si précisé) et dans le rayon du point.
        case "deliver": {
          const pos = p?.position;
          if (!pos || p.inVehicle == null) return false;
          if (spec.id !== undefined && p.inVehicle !== spec.id) return false;
          return Math.hypot(pos.x - spec.x, pos.z - spec.z) <= radius;
        }
        default: return false; // « event » ne se résout que par onEvent
      }
    },
    onEvent(name, data) {
      if (spec.type === "event") return name === spec.name && matches(data, spec.match);
      // Cible à éliminer : `count` morts (1 par défaut) correspondant au filtre (victimKind, victimId, weaponId).
      if (spec.type === "kill") {
        if (name !== "combat:kill") return false;
        if (!matches(data, { ...(spec.victimKind !== undefined && { victimKind: spec.victimKind }), ...(spec.victimId !== undefined && { victimId: spec.victimId }), ...(spec.weaponId !== undefined && { weaponId: spec.weaponId }) })) return false;
        kills++;
        return kills >= (spec.count ?? 1);
      }
      // Recherche : reach = atteindre `stars` étoiles (1 par défaut), lost = police semée (wanted:lost), cleared = fin de la recherche.
      if (spec.type === "wanted") {
        if (spec.goal === "reach") return name === "wanted:change" && (data?.stars ?? 0) >= (spec.stars ?? 1);
        if (spec.goal === "lost") return name === "wanted:lost";
        return name === "wanted:cleared";
      }
      return false;
    },
    target() {
      return spec.type === "goto" || spec.type === "deliver" ? { x: spec.x, z: spec.z, radius } : null;
    },
    remaining: () => (spec.type === "kill" ? Math.max(0, (spec.count ?? 1) - kills) : undefined),
  };
}
