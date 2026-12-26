// Ajout de colliders par un secteur (#576, Wa) : clôtures, murets, haies… sur les deux cartes.
// Sur le Vercors, la ville de Baie-Nova ne se construit pas : s'il n'y a pas de `game.city`, une façade minimale est créée
// (`getColliders` / `getCollidersNear` / `addColliders`), au même format que celles des secteurs B2 et F1.
// La physique (Nils) reconstruit son index seule quand le tableau change de longueur ; on le lui signale aussi.
export const ADDED_ID0 = 600000; // loin des bâtiments (indices), de F1 (500 000+) et de la physique (1 000 000+)
let nextId = ADDED_ID0;

const valid = (b) => b && [b.minX, b.maxX, b.minY, b.maxY, b.minZ, b.maxZ].every(Number.isFinite) && b.minX < b.maxX && b.minY < b.maxY && b.minZ < b.maxZ;

/** Façade minimale de `game.city` (carte réelle sans ville). */
export function colliderFacade(game) {
  const all = [];
  const city = {
    facade: true,
    getColliders: () => all,
    getCollidersNear(x, z, r = 0, out = []) {
      out.length = 0;
      for (const c of all) if (x + r >= c.minX && x - r <= c.maxX && z + r >= c.minZ && z - r <= c.maxZ) out.push(c);
      return out;
    },
    addColliders: (boxes) => pushColliders(game, all, boxes),
  };
  return city;
}

/** Ajoute des boîtes valides (copiées) à `target`. `changed` : reconstruction d'index de l'appelant. */
export function pushColliders(game, target, boxes, changed) {
  const added = [];
  for (const b of boxes ?? []) if (valid(b)) added.push({ ...b, id: b.id ?? nextId++, type: b.type ?? "added" });
  for (const c of added) target.push(c);
  const notify = () => { changed?.(); game?.physics?.invalidateColliders?.(); };
  if (added.length) notify();
  return {
    added: added.length, ids: added.map((c) => c.id),
    remove() {
      const gone = new Set(added);
      let n = 0;
      for (let i = target.length - 1; i >= 0; i--) if (gone.has(target[i])) { target.splice(i, 1); n++; }
      if (n) notify();
      return n;
    },
  };
}

/**
 * Point d'entrée des secteurs : `addColliders(game, [{ minX, maxX, minY, maxY, minZ, maxZ }])` → `{ added, ids, remove() }`.
 * Les boîtes invalides (non finies, vides) sont ignorées. Utilise `game.city` s'il existe, sinon crée la façade.
 */
export function addColliders(game, boxes) {
  if (!game.city) game.city = colliderFacade(game);
  return game.city.addColliders ? game.city.addColliders(boxes) : pushColliders(game, game.city.getColliders(), boxes);
}

/**
 * Découpe un segment (clôture, muret) oblique en petites boîtes alignées sur les axes, pour éviter une grande AABB qui bloque dans le vide.
 * (x1, z1) → (x2, z2) au sol `y`, hauteur `h`, épaisseur `t`, morceaux d'au plus `step` m.
 */
export function boxesAlong(x1, z1, x2, z2, { y = 0, h = 1.2, t = 0.2, step = 0.6 } = {}) {
  const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / step)), out = [];
  for (let i = 0; i < n; i++) {
    const ax = x1 + ((x2 - x1) * i) / n, bx = x1 + ((x2 - x1) * (i + 1)) / n;
    const az = z1 + ((z2 - z1) * i) / n, bz = z1 + ((z2 - z1) * (i + 1)) / n;
    out.push({ minX: Math.min(ax, bx) - t / 2, maxX: Math.max(ax, bx) + t / 2, minY: y, maxY: y + h, minZ: Math.min(az, bz) - t / 2, maxZ: Math.max(az, bz) + t / 2 });
  }
  return out;
}
