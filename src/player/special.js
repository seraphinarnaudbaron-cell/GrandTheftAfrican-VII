// Capacité spéciale des personnages (MECANIQUES.md §2) : logique PURE, testée sous Node.
//
// Une jauge de 0 à 1 se remplit par l'action (tuer, rouler vite), se déclenche quand elle est assez pleine, et se
// vide pendant l'usage. Effets selon le personnage (réglages dans CONFIG.special) :
//   - Michael : ralenti du temps (game.requestTimeScale) tant qu'il VISE, à pied ;
//   - Franklin : ralenti du temps tant qu'il CONDUIT ;
//   - Trevor : rage, dégâts reçus × 0,5 et dégâts infligés × 2 (à appliquer par Iris : voir damageDealtMultiplier).
// Les chiffres viennent de comptes rendus de presse de 2013 et sont des réglages de départ (« à confirmer »).

import { CONFIG } from "./config.js";

const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function createSpecial() {
  return { gauge: 0, active: false, used: 0 };
}

/** Réglage d'un personnage, ou null s'il n'a pas de capacité (identifiant inconnu). */
export function specialConfig(id, C = CONFIG) {
  const cfg = C.special && C.special[id];
  return cfg && typeof cfg === "object" ? cfg : null;
}

/** 1 sans compétence, 1 + skillBonus à 100 : la jauge dure plus longtemps et se remplit plus vite. */
export function skillFactor(skill, C = CONFIG) {
  return 1 + C.special.skillBonus * clamp01((Number(skill) || 0) / 100);
}

/** Jauge assez pleine pour se déclencher ? */
export function isReady(sp, C = CONFIG) {
  return sp.gauge >= C.special.minToActivate;
}

/** Ajoute à la jauge (jamais pendant l'usage). Renvoie le gain réel. */
export function fillSpecial(sp, amount, skill, C = CONFIG) {
  if (sp.active || !(amount > 0) || !Number.isFinite(amount)) return 0;
  const before = sp.gauge;
  sp.gauge = clamp01(sp.gauge + amount * skillFactor(skill, C));
  return sp.gauge - before;
}

/** Remplissage dû à une victime : { kill, headshot } du personnage. */
export function killFill(id, { headshot = false } = {}, C = CONFIG) {
  const cfg = specialConfig(id, C);
  const f = cfg && cfg.fill;
  if (!f) return 0;
  return (f.kill || 0) + (headshot ? (f.headshot || 0) : 0);
}

/** Remplissage dû à la conduite rapide (Franklin) sur `dt` secondes à `speed` m/s. */
export function driveFill(id, speed, dt, C = CONFIG) {
  const cfg = specialConfig(id, C);
  const f = cfg && cfg.fill;
  if (!f || !f.perSecond || !(speed >= f.driveSpeed)) return 0;
  return f.perSecond * dt;
}

/**
 * Le contexte permet-il de la déclencher ?
 * ctx = { alive, inVehicle, aiming }. Franklin seulement en voiture ; les autres n'importe où.
 * Renvoie { ok, reason } (reason : "unknown" | "dead" | "active" | "gauge" | "context").
 */
export function canActivate(sp, id, ctx, C = CONFIG) {
  const cfg = specialConfig(id, C);
  if (!cfg) return { ok: false, reason: "unknown" };
  if (!ctx.alive) return { ok: false, reason: "dead" };
  if (sp.active) return { ok: false, reason: "active" };
  if (!isReady(sp, C)) return { ok: false, reason: "gauge" };
  if (cfg.kind === "driveSlow" && !ctx.inVehicle) return { ok: false, reason: "context" };
  return { ok: true, reason: null };
}

export function activate(sp, id, ctx, C = CONFIG) {
  const r = canActivate(sp, id, ctx, C);
  if (r.ok) { sp.active = true; sp.used = 0; }
  return r;
}

export function deactivate(sp) {
  const was = sp.active;
  sp.active = false;
  return was;
}

/**
 * Fait avancer l'usage de `dt` secondes RÉELLES (le ralenti ne doit pas rallonger la capacité).
 * Renvoie { ended, reason } : reason = "empty" (jauge vide) ou "context" (Franklin a quitté sa voiture).
 */
const STEP_RUNNING = Object.freeze({ ended: false, reason: null }); // résultats partagés : aucune allocation par image
const STEP_EMPTY = Object.freeze({ ended: true, reason: "empty" });
const STEP_CONTEXT = Object.freeze({ ended: true, reason: "context" });
export function stepSpecial(sp, id, dt, ctx, skill, C = CONFIG) {
  const cfg = specialConfig(id, C);
  if (!sp.active) return STEP_RUNNING;
  if (!cfg || !ctx.alive) { sp.active = false; return STEP_CONTEXT; }
  if (!(dt > 0)) return STEP_RUNNING; // dt nul, négatif ou NaN : rien ne s'écoule (la jauge ne devient jamais NaN)
  sp.used += dt;
  sp.gauge = clamp01(sp.gauge - dt / (cfg.duration * skillFactor(skill, C)));
  if (sp.gauge <= 0) { sp.gauge = 0; sp.active = false; return STEP_EMPTY; }
  if (cfg.kind === "driveSlow" && !ctx.inVehicle) { sp.active = false; return STEP_CONTEXT; }
  return STEP_RUNNING;
}

/** Facteur de temps que la capacité demande maintenant (null = aucun ralenti). */
export function timeScaleWanted(sp, id, ctx, C = CONFIG) {
  const cfg = specialConfig(id, C);
  if (!sp.active || !cfg) return null;
  if (cfg.kind === "bulletTime") return ctx.aiming && !ctx.inVehicle ? cfg.timeScale : null;
  if (cfg.kind === "driveSlow") return ctx.inVehicle ? cfg.timeScale : null;
  return null;
}

/** Dégâts reçus × ce facteur (1 hors rage). */
export function damageTakenFactor(sp, id, C = CONFIG) {
  const cfg = specialConfig(id, C);
  return sp.active && cfg && cfg.kind === "rage" ? cfg.damageTaken : 1;
}

/** Dégâts infligés × ce facteur (1 hors rage). */
export function damageDealtFactor(sp, id, C = CONFIG) {
  const cfg = specialConfig(id, C);
  return sp.active && cfg && cfg.kind === "rage" ? cfg.damageDealt : 1;
}
