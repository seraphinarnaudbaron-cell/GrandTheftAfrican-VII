// Er : logique pure des calques (ni Three.js ni DOM) : validation, découpage en tuiles, niveau de détail.
export const TUILE = 100;                    // côté d'une tuile (m)
export const SEUILS = [80, 250, 700];        // distance maximale (m) des niveaux de détail 0, 1, 2 ; au-delà, rien

// Modèles des données absents du catalogue de En : substitution par le modèle le plus proche.
export const SUBSTITUTS = {
  "pin-sylvestre": "pin", "erable-sycomore": "hetre", "sorbier": "frene", "noisetier": "buisson", "genevrier": "buisson",
};

export function cle(x, z) { return `${Math.floor(x / TUILE)}:${Math.floor(z / TUILE)}`; }

/**
 * Range les objets d'un calque par tuile puis par modèle. Ne lève jamais.
 * @param {Array} objets { modele, x, z, h?, rot? }
 * @param {object} modeles { id: { hauteur } } modèles disponibles
 * @param {(x:number,z:number)=>boolean} refuse vrai si l'objet ne doit pas être posé (route, bâtiment, eau)
 * @returns {{ tuiles: Map, stats }} tuile = { x, z, modeles: Map(id -> [x, z, rot, echelle, ...]) }
 */
export function ranger(objets, modeles, refuse = () => false) {
  const tuiles = new Map();
  const stats = { lus: 0, poses: 0, invalides: 0, refuses: 0, inconnus: {}, substitues: {} };
  for (const o of Array.isArray(objets) ? objets : []) {
    stats.lus++;
    if (!o || typeof o.modele !== "string" || !Number.isFinite(o.x) || !Number.isFinite(o.z)) { stats.invalides++; continue; }
    let id = o.modele;
    if (!Object.hasOwn(modeles, id)) {
      const s = SUBSTITUTS[id];
      if (!s || !Object.hasOwn(modeles, s)) { stats.inconnus[id] = (stats.inconnus[id] || 0) + 1; continue; }
      stats.substitues[id] = (stats.substitues[id] || 0) + 1;
      id = s;
    }
    if (refuse(o.x, o.z)) { stats.refuses++; continue; }
    const k = cle(o.x, o.z);
    let t = tuiles.get(k);
    if (!t) {
      t = { x: (Math.floor(o.x / TUILE) + 0.5) * TUILE, z: (Math.floor(o.z / TUILE) + 0.5) * TUILE, modeles: new Map() };
      tuiles.set(k, t);
    }
    let l = t.modeles.get(id);
    if (!l) t.modeles.set(id, (l = []));
    const echelle = o.h > 0 && modeles[id].hauteur > 0 ? o.h / modeles[id].hauteur : 1;
    l.push(o.x, o.z, Number.isFinite(o.rot) ? o.rot : 0, echelle);
    stats.poses++;
  }
  return { tuiles, stats };
}

/** Niveau de détail d'une tuile vue depuis (x, z), ou -1 si elle est trop loin. Distance au bord de la tuile. */
export function niveau(tuile, x, z, seuils = SEUILS) {
  const d = Math.hypot(Math.max(Math.abs(tuile.x - x) - TUILE / 2, 0), Math.max(Math.abs(tuile.z - z) - TUILE / 2, 0));
  for (let i = 0; i < seuils.length; i++) if (d <= seuils[i]) return i;
  return -1;
}

/**
 * Troncs d'arbres à moins de r mètres de (x, z), pour la physique (Nils). Rayon du tronc ESTIMÉ (2 % de la hauteur) :
 * les données ne le donnent pas. Les arbustes (buisson, haie) n'ont pas de tronc.
 */
export function troncsPres(tuiles, modeles, x, z, r) {
  const sortie = [];
  for (let i = Math.floor((x - r) / TUILE); i <= Math.floor((x + r) / TUILE); i++) {
    for (let j = Math.floor((z - r) / TUILE); j <= Math.floor((z + r) / TUILE); j++) {
      for (const [id, l] of tuiles.get(`${i}:${j}`)?.modeles ?? []) {
        if (id === "buisson" || id === "haie") continue;
        for (let k = 0; k < l.length; k += 4) {
          const h = modeles[id].hauteur * l[k + 3];
          if (Math.hypot(l[k] - x, l[k + 1] - z) <= r) sortie.push({ x: l[k], z: l[k + 1], h, rayon: h * 0.02 });
        }
      }
    }
  }
  return sortie;
}
