// Personnages jouables (Michael / Franklin / Trevor) : logique PURE, testée sous Node (MECANIQUES.md §2 et §3).
//
// Chaque personnage garde SON état : position, santé, armure, compétences, jauge de capacité spéciale. Le module
// joueur (index.js) tient l'état « vivant » du personnage actif ; ici on range, copie, assainit et sérialise les
// fiches (« records ») de tous. L'argent et les armes ne sont pas ici : Quentin et Iris les rangent par
// `characterId` (le personnage actif est `game.state.get("activeCharacter")`).

import { CONFIG } from "./config.js";

/** Compétences stockées dans `p.skills` (l'endurance et la capacité pulmonaire restent dans `p.endurance` / `p.lungs`). */
export const EXTRA_SKILLS = ["shooting", "strength", "stealth", "flying", "driving", "special"];
/** Les huit compétences de MECANIQUES §3. */
export const SKILL_NAMES = ["endurance", "shooting", "strength", "stealth", "flying", "driving", "lungs", "special"];

/** Noms que d'autres modules peuvent employer pour une compétence → nom canonique. */
const SKILL_ALIASES = { stamina: "endurance", lung: "lungs", lungcapacity: "lungs", lung_capacity: "lungs", shoot: "shooting", drive: "driving", fly: "flying", piloting: "flying", stealthy: "stealth", ability: "special" };

export function canonicalSkill(name) {
  if (typeof name !== "string") return null;
  const key = name.toLowerCase();
  const canon = SKILL_ALIASES[key] || key;
  return SKILL_NAMES.includes(canon) ? canon : null;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** Nombre fini borné, sinon la valeur par défaut (les sauvegardes peuvent être corrompues ou trafiquées). */
/** Limite de coordonnées acceptée dans une fiche (m) : bien au-delà de la carte, mais finie. */
export const WORLD_LIMIT = 100000;

/** `d` ramené dans [0, perPoint[ (`perPoint` invalide : inchangé). */
export function wrapMeters(d, perPoint) {
  return perPoint > 0 && Number.isFinite(perPoint) ? d % perPoint : d;
}

export function num(v, fallback, lo = -Infinity, hi = Infinity) {
  return typeof v === "number" && Number.isFinite(v) ? clamp(v, lo, hi) : fallback;
}

/** Compétences supplémentaires de départ d'un personnage (copie). */
export function startingSkills(id, C = CONFIG) {
  const base = (C.characters.skills && C.characters.skills[id]) || {};
  const out = {};
  for (const k of EXTRA_SKILLS) out[k] = num(base[k], 0, 0, 100);
  return out;
}

/** Fiche neuve d'un personnage qui n'a pas encore joué : pas placé, pleine santé, sans armure. */
export function createRecord(id, C = CONFIG) {
  return {
    id,
    placed: false,           // faux tant qu'on ne l'a pas incarné : sa position est alors celle de son « chez lui »
    x: 0, y: 0, z: 0, heading: 0,
    health: C.vitals.maxHealth, armor: 0,
    endurance: 0, lungs: 0, runDistance: 0, sneakDistance: 0,
    skills: startingSkills(id, C),
    gauge: 0,                // jauge de capacité spéciale 0..1
  };
}

/**
 * Remplit une fiche à partir de données (sauvegarde, anciens formats) en assainissant chaque champ.
 * Les champs absents gardent la valeur actuelle de la fiche.
 */
export function readRecord(rec, d, C = CONFIG) {
  if (!d || typeof d !== "object") return rec;
  const V = C.vitals;
  if (d.placed !== undefined) rec.placed = !!d.placed;
  rec.x = num(d.x, rec.x, -WORLD_LIMIT, WORLD_LIMIT); rec.y = num(d.y, rec.y, -WORLD_LIMIT, WORLD_LIMIT);
  rec.z = num(d.z, rec.z, -WORLD_LIMIT, WORLD_LIMIT); rec.heading = num(d.heading, rec.heading);
  rec.health = num(d.health, rec.health, 0, V.maxHealth);
  rec.armor = num(d.armor, rec.armor, 0, V.maxArmor);
  rec.endurance = num(d.endurance, rec.endurance, 0, 100);
  rec.lungs = num(d.lungs, rec.lungs, 0, 100);
  // Distances restant à parcourir avant le prochain point de compétence : toujours dans [0, mètres par point[ (une valeur
  // démesurée dans une sauvegarde ne doit pas allonger une boucle du contrôleur)
  rec.runDistance = wrapMeters(num(d.runDistance, rec.runDistance, 0), C.enduranceMetersPerPoint);
  rec.sneakDistance = wrapMeters(num(d.sneakDistance, rec.sneakDistance, 0), C.stealthMetersPerPoint);
  rec.gauge = num(d.gauge, rec.gauge, 0, 1);
  if (d.skills && typeof d.skills === "object") {
    for (const k of EXTRA_SKILLS) rec.skills[k] = num(d.skills[k], rec.skills[k], 0, 100);
  }
  return rec;
}

/** Fiche prête à être sérialisée (JSON-safe, copie). */
export function writeRecord(rec) {
  return {
    placed: rec.placed,
    x: rec.x, y: rec.y, z: rec.z, heading: rec.heading,
    health: rec.health, armor: rec.armor,
    endurance: rec.endurance, lungs: rec.lungs, runDistance: rec.runDistance, sneakDistance: rec.sneakDistance,
    skills: { ...rec.skills },
    gauge: rec.gauge,
  };
}

/** Distribution des personnages : fiches de chacun, personnage actif, points de départ imposés. */
export function createRoster(active, C = CONFIG) {
  const ids = [...C.characters.order];
  const records = {};
  for (const id of ids) records[id] = createRecord(id, C);
  return { ids, active: ids.includes(active) ? active : ids[0], records, homes: {} };
}

export const isCharacter = (roster, id) => typeof id === "string" && roster.ids.includes(id);

/** Personnage suivant (step = 1) ou précédent (step = -1), en boucle. */
export function nextCharacter(roster, from = roster.active, step = 1) {
  const i = roster.ids.indexOf(from);
  const n = roster.ids.length;
  return roster.ids[(((i < 0 ? 0 : i) + step) % n + n) % n];
}

/** { michael: {...}, franklin: {...}, trevor: {...} } sérialisable. */
export function exportRoster(roster) {
  const out = {};
  for (const id of roster.ids) out[id] = writeRecord(roster.records[id]);
  return out;
}

/** Charge des fiches sérialisées ; les identifiants inconnus sont ignorés. */
export function importRoster(roster, data, C = CONFIG) {
  if (!data || typeof data !== "object") return roster;
  for (const id of roster.ids) if (data[id]) readRecord(roster.records[id], data[id], C);
  return roster;
}

/** Ajoute `amount` (> 0) à une compétence d'un dictionnaire de compétences, borné à 100. Renvoie le gain réel. */
export function gainExtraSkill(skills, name, amount) {
  if (!EXTRA_SKILLS.includes(name) || !(amount > 0) || !Number.isFinite(amount)) return 0;
  const before = skills[name] || 0;
  skills[name] = Math.min(100, before + amount);
  return skills[name] - before;
}

// ---------------------------------------------------------------- lieu de départ

/**
 * Point devant la porte d'une maison du quartier voulu, pour le « chez lui » d'un personnage jamais incarné.
 * `city` : l'API de Fidel (`getBuildings`, `isInsideBuilding`, `getCollidersNear`, tous facultatifs sauf `getBuildings`).
 * `isFree(x, z)` (facultatif) : test supplémentaire (pas d'eau, dans la carte…).
 * `skip` : nombre de candidats valides à ignorer (pour que deux personnages d'un même quartier ne se superposent pas).
 * Renvoie { x, z, heading } ou null. Déterministe : mêmes bâtiments, même résultat.
 */
export function pickHome(city, quarter, { clearance = 1.4, skip = 0, isFree = null } = {}) {
  if (!city || typeof city.getBuildings !== "function") return null;
  let buildings;
  try { buildings = city.getBuildings(); } catch { return null; }
  if (!Array.isArray(buildings)) return null;
  const pool = buildings
    .filter((b) => b && b.quarter === quarter && (b.kind === "house" || b.kind === "apartment"))
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
  let skipped = 0;
  for (const b of pool) {
    for (const d of b.details || []) {
      if (!d || d.type !== "door" || !(Math.hypot(d.nx, d.nz) > 0.5)) continue;
      const len = Math.hypot(d.nx, d.nz);
      const nx = d.nx / len, nz = d.nz / len;
      const x = (d.minX + d.maxX) / 2 + nx * clearance;
      const z = (d.minZ + d.maxZ) / 2 + nz * clearance;
      if (typeof city.isInsideBuilding === "function" && city.isInsideBuilding(x, z, 0.4)) continue;
      if (typeof city.getCollidersNear === "function" && city.getCollidersNear(x, z, 0.5).length) continue;
      if (isFree && !isFree(x, z)) continue;
      if (skipped < skip) { skipped++; break; } // un seul candidat par bâtiment
      return { x, z, heading: Math.atan2(nx, nz) };
    }
  }
  return null;
}
