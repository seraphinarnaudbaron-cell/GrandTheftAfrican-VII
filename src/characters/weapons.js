// Armes en main (Paco) : volumes procéduraux simples, aucun asset. Une arme = 1 à 3 maillages, géométries et
// matériaux partagés. Repère de la main (handR) : le canon est le long de −Y local (la direction des doigts :
// bras tendu vers l'avant, il pointe vers l'avant), le dessus de l'arme est +Z local, le côté est X.
// Le point de prise est l'origine.

import { createWeaponModel as createEvaModel, CLES as EVA_KEYS } from "../../assets/armes/eva/modeles.js";

const KEYS = ["pistol", "smg", "rifle", "sniper", "shotgun", "heavy", "thrown", "knife", "bat"];

// Clé de modèle selon l'arme de Iris (slot de `src/combat/data/weapons.js`) ; mêlée : couteau ou batte.
export function weaponKey(weaponId, slot) {
  if (weaponId === "knife") return "knife";
  if (slot === "melee") return "bat";
  return KEYS.includes(slot) ? slot : null;
}

// Les armes qui se tiennent à deux mains (la main gauche va vers l'avant de l'arme).
export const TWO_HANDED = new Set(["rifle", "sniper", "shotgun", "heavy"]);

// Point d'appui de la main gauche sous le garde-main (repère de l'arme : −Y = vers le canon, −Z = dessous), pour les
// armes à deux mains. Distance depuis la poignée.
export const GRIP_FRONT = { rifle: [0, -0.38, -0.045], sniper: [0, -0.38, -0.04], shotgun: [0, -0.38, -0.045], heavy: [0, -0.40, -0.07] };

const cache = new WeakMap(); // THREE -> { geos, mats }

function assets(THREE) {
  let a = cache.get(THREE);
  if (a) return a;
  const box = (x, y, z, cx, cy, cz) => new THREE.BoxGeometry(x, y, z).translate(cx, cy, cz);
  const geos = {
    pistolBody: box(0.035, 0.20, 0.045, 0, -0.10, 0.025), pistolGrip: box(0.03, 0.04, 0.095, 0, -0.01, -0.035),
    smgBody: box(0.04, 0.34, 0.07, 0, -0.17, 0.02), smgMag: box(0.03, 0.04, 0.13, 0, -0.15, -0.085),
    rifleBody: box(0.05, 0.62, 0.07, 0, -0.22, 0.02), rifleStock: box(0.045, 0.21, 0.10, 0, 0.19, -0.01), rifleMag: box(0.035, 0.05, 0.13, 0, -0.18, -0.10),
    sniperBody: box(0.04, 0.95, 0.06, 0, -0.30, 0.02), sniperScope: box(0.04, 0.22, 0.05, 0, -0.22, 0.075), sniperStock: box(0.04, 0.24, 0.09, 0, 0.21, -0.01),
    shotBody: box(0.05, 0.80, 0.06, 0, -0.27, 0.02), shotPump: box(0.065, 0.22, 0.065, 0, -0.38, 0.02), shotStock: box(0.045, 0.22, 0.10, 0, 0.2, -0.01),
    rpgTube: new THREE.CylinderGeometry(0.05, 0.05, 1.0, 10).translate(0, -0.15, 0.04), rpgHead: new THREE.CylinderGeometry(0.075, 0.04, 0.22, 10).translate(0, -0.72, 0.04),
    grenade: new THREE.SphereGeometry(0.045, 8, 6).translate(0, -0.04, 0),
    knifeBlade: box(0.012, 0.19, 0.035, 0, -0.17, 0.0), knifeHandle: box(0.03, 0.11, 0.03, 0, -0.01, 0),
    bat: new THREE.CylinderGeometry(0.04, 0.025, 0.85, 8).translate(0, -0.30, 0),
  };
  const m = (color, rough = 0.6, metal = 0.3) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const mats = { dark: m(0x25252a), grey: m(0x4a4a52), wood: m(0x6b4a2b, 0.85, 0), olive: m(0x4b5a3a, 0.8, 0.1), steel: m(0xb9bcc2, 0.35, 0.8) };
  a = { geos, mats };
  cache.set(THREE, a);
  return a;
}

// [géométrie, matériau] par modèle
const PARTS = {
  pistol: [["pistolBody", "dark"], ["pistolGrip", "grey"]],
  smg: [["smgBody", "dark"], ["smgMag", "grey"]],
  rifle: [["rifleBody", "dark"], ["rifleStock", "grey"], ["rifleMag", "grey"]],
  sniper: [["sniperBody", "dark"], ["sniperScope", "grey"], ["sniperStock", "wood"]],
  shotgun: [["shotBody", "dark"], ["shotPump", "wood"], ["shotStock", "wood"]],
  heavy: [["rpgTube", "olive"], ["rpgHead", "dark"]],
  thrown: [["grenade", "olive"]],
  knife: [["knifeBlade", "steel"], ["knifeHandle", "dark"]],
  bat: [["bat", "wood"]],
};

/** Crée le groupe d'une arme (null si clé inconnue). */
export function createWeaponModel(THREE, key, { castShadow = true } = {}) {
  // #418 / #537 : modèles d'Eva (profils extrudés, même repère) en premier ; l'ancienne forme en volumes simples sert de repli (null ou clé absente)
  if (EVA_KEYS.includes(key)) { const e = createEvaModel(THREE, key, { castShadow }); if (e) { if (!e.name) e.name = `weapon-${key}`; return e; } }
  const parts = PARTS[key];
  if (!parts) return null;
  const { geos, mats } = assets(THREE);
  const g = new THREE.Group();
  g.name = `weapon-${key}`;
  for (const [gn, mn] of parts) {
    const mesh = new THREE.Mesh(geos[gn], mats[mn]);
    mesh.castShadow = castShadow;
    g.add(mesh);
  }
  return g;
}

export const WEAPON_KEYS = KEYS;
