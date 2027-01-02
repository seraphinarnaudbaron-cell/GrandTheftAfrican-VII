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
        if (id === "buisson" || id === "haie" || modeles[id].sansTronc) continue;
        for (let k = 0; k < l.length; k += 4) {
          const h = modeles[id].hauteur * l[k + 3];
          if (Math.hypot(l[k] - x, l[k + 1] - z) <= r) sortie.push({ x: l[k], z: l[k + 1], h, rayon: h * 0.02 });
        }
      }
    }
  }
  return sortie;
}

/**
 * Règle anti-doublon (demande de Ed) : retire des arbres simulés ceux à moins de max(rayon, 2 m) d'un arbre réel.
 * Les objets qui ne sont pas de type "arbre" ou "arbuste" sont gardés tels quels.
 */
export function sansDoublons(reels, simules) {
  const C = 8, grille = new Map();
  let portee = 2;
  for (const a of reels) {
    const k = `${Math.floor(a.x / C)}:${Math.floor(a.z / C)}`;
    let l = grille.get(k);
    if (!l) grille.set(k, (l = []));
    l.push(a);
    portee = Math.max(portee, a.rayon || 0);
  }
  const n = Math.ceil(portee / C);
  return simules.filter((o) => {
    if (o?.type !== "arbre" && o?.type !== "arbuste") return true;
    const ci = Math.floor(o.x / C), cj = Math.floor(o.z / C);
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
      for (const a of grille.get(`${i}:${j}`) ?? []) {
        const r = Math.max(a.rayon || 0, 2);
        if ((a.x - o.x) ** 2 + (a.z - o.z) ** 2 < r * r) return false;
      }
    }
    return true;
  });
}

// Objets OpenStreetMap (calques de El, sans `modele`) -> modèle de Eo, seulement quand la nature est certaine.
const PAR_SOUS_TYPE = {
  banc: "banc_bois", "amenity=waste_basket": "poubelle_ville", "barrier=bollard": "borne", "power=pole": "poteau_bois",
  "barrier=gate": "barriere_ville", "barrier=lift_gate": "barriere_ville",
};

/** Donne un modèle aux points OSM reconnus ; les lignes, surfaces et natures inconnues sont écartées et comptées. */
export function mobilierOSM(objets, correspondance = {}) {
  const table = { ...PAR_SOUS_TYPE, ...correspondance };
  const sortie = [], ecartes = {};
  for (const o of objets) {
    const modele = table[o.sous_type] ?? table[o.type];
    if (modele && !o.forme) sortie.push({ ...o, modele });
    else { const k = o.sous_type ?? o.type; ecartes[k] = (ecartes[k] || 0) + 1; }
  }
  return { objets: sortie, ecartes };
}

/** Vrai si (x, z) est dans le polygone [[x, z], ...] (règle pair/impair). */
export function dansPolygone(x, z, pts) {
  let dedans = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[j];
    if (az > z !== bz > z && x < ax + (bx - ax) * (z - az) / (bz - az)) dedans = !dedans;
  }
  return dedans;
}

/** Retire les objets situés dans une des emprises { pts } (#707 : pas de végétation simulée sur les parkings). */
export function horsEmprises(objets, emprises = []) {
  const zones = emprises.filter((e) => e?.pts?.length >= 3).map((e) => {
    const xs = e.pts.map((p) => p[0]), zs = e.pts.map((p) => p[1]);
    return { pts: e.pts, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  });
  return objets.filter((o) => !zones.some((e) => o.x >= e.x0 && o.x <= e.x1 && o.z >= e.z0 && o.z <= e.z1 && dansPolygone(o.x, o.z, e.pts)));
}
