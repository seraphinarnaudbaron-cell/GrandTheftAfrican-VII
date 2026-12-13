// Santé et armure du joueur (logique pure). Section 5 et 12 de MECANIQUES.md.
// - l'armure absorbe les dégâts avant la santé et ne se régénère pas ;
// - la santé se régénère seulement jusqu'à 50 % de la jauge après un moment sans dégât ;
// - au-delà, il faut des trousses de soins (heal).

import { CONFIG } from "./config.js";

export function createVitals() {
  const V = CONFIG.vitals;
  return {
    health: V.maxHealth,
    armor: 0,
    sinceDamage: Infinity,
    status: "alive", // alive | dead | arrested
  };
}

/** Applique des dégâts. Renvoie { taken, died }. Invulnérable si le joueur n'est pas vivant. */
export function applyDamage(v, amount) {
  if (v.status !== "alive" || !(amount > 0)) return { taken: 0, died: false };
  const absorbed = Math.min(v.armor, amount);
  v.armor -= absorbed;
  const onHealth = amount - absorbed;
  v.health = Math.max(0, v.health - onHealth);
  v.sinceDamage = 0;
  const died = v.health <= 0;
  if (died) v.status = "dead";
  return { taken: amount, died };
}

/** Soigne (trousse de soins, hôpital) : pas limité par le plafond de régénération. */
export function heal(v, amount) {
  if (v.status !== "alive") return;
  v.health = Math.min(CONFIG.vitals.maxHealth, v.health + amount);
}

export function addArmor(v, amount) {
  if (v.status !== "alive") return;
  v.armor = Math.min(CONFIG.vitals.maxArmor, v.armor + amount);
}

/** Régénération passive : jusqu'à regenCap de la santé max, jamais au-dessus. */
export function tickVitals(v, dt) {
  const V = CONFIG.vitals;
  v.sinceDamage += dt;
  if (v.status !== "alive") return;
  const cap = V.maxHealth * V.regenCap;
  if (v.sinceDamage >= V.regenDelay && v.health < cap) {
    v.health = Math.min(cap, v.health + V.regenRate * dt);
  }
}

export function resetVitals(v) {
  v.health = CONFIG.vitals.maxHealth;
  v.armor = 0;
  v.sinceDamage = Infinity;
  v.status = "alive";
}
