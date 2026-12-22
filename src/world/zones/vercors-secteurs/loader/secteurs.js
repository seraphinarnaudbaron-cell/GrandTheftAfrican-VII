// Chargeur de secteurs du Vercors (Derrick, #347). Lit tous les `src/world/zones/vercors-secteurs/<id>/objets.json`,
// valide chaque objet, l'affecte à son secteur (règle 2 de claude/vercors-secteurs.md : le secteur qui contient son CENTRE),
// instancie par modèle et expose les comptes d'objets par secteur.
//
// Format d'un objet (proposé, à valider par Elsa) : { type, modele, x, z, rot?, echelle? }
//   - repère : mètres locaux, origine au centre de la fenêtre, x vers l'est, z vers le sud ; rot en radians autour de Y
//   - y n'est jamais écrit : il est lu au chargement avec terrain.getHeightAt(x, z)
//   - `modele` : identifiant d'un prop procédural (PROPS de src/art/props/index.js). Les modèles du catalogue d'assets importés
//     ne sont PAS encore branchés ici (API `assets.build` non vérifiée pour ce format) : ils sont comptés dans `inconnus`.
//
// Repli voulu (comme le module « zones » de Ben) : fichier absent = secteur vide (pas une erreur) ; fichier illisible, objet invalide
// ou modèle inconnu = écarté et compté, jamais d'exception.
//
// Contrôle de terrain (règle 3, critère de #347) : `init` branche `creerControleTerrain(terrain)` (loader/controle.js) : tout objet sur une route, dans un
// bâtiment ou dans l'eau est refusé, compté et expliqué. Le crochet `refuse(objet, secteurId) -> motif|null` reste ouvert pour des contrôles en plus (Ba).
// Budget de rendu par secteur (règle 6, Boris) : valeurs par défaut de Ben.
import * as THREE from "../../../../render/three.js";
import { makeInstancedGrid } from "../../../../render/lod.js";
import { PROPS } from "../../../../art/props/index.js";
import { variante, RENDU_DEFAUT } from "../../index.js";
import { creerControleTerrain } from "./controle.js";
export { creerControleTerrain };

const COLONNES = ["A", "B", "C", "D", "E", "F"];   // d'ouest en est
const TAILLE = 400, ORIGINE = -1200, DEMI = 200;    // fenêtre de 2 400 m, secteurs de 400 m, C4 et D4 coupés en 200 m
const COUPES = new Set(["C4", "D4"]);

/** Description de tous les secteurs : { id, x0, x1, z0, z1 } (m locaux). */
function construireSecteurs() {
  const liste = [];
  COLONNES.forEach((col, i) => {
    for (let ligne = 1; ligne <= 6; ligne++) {
      const x0 = ORIGINE + TAILLE * i, z0 = ORIGINE + TAILLE * (ligne - 1), base = `${col}${ligne}`;
      if (COUPES.has(base)) {
        // a = nord-ouest, b = nord-est, c = sud-ouest, d = sud-est
        [["a", 0, 0], ["b", 1, 0], ["c", 0, 1], ["d", 1, 1]].forEach(([s, dx, dz]) =>
          liste.push({ id: base + s, x0: x0 + DEMI * dx, x1: x0 + DEMI * (dx + 1), z0: z0 + DEMI * dz, z1: z0 + DEMI * (dz + 1) }));
      } else liste.push({ id: base, x0, x1: x0 + TAILLE, z0, z1: z0 + TAILLE });
    }
  });
  return liste;
}

/** Les 42 secteurs (6 × 6 moins C4 et D4, plus leurs 8 quarts). */
export const SECTEURS = construireSecteurs();
export const SECTEUR_IDS = SECTEURS.map((s) => s.id);
const PAR_ID = new Map(SECTEURS.map((s) => [s.id, s]));

/** Emprise d'un secteur, ou null si l'identifiant est inconnu. */
export const emprise = (id) => PAR_ID.get(id) ?? null;

/** Vrai si le point est dans l'emprise (intervalle ouvert à l'est et au sud, sauf sur le bord de la fenêtre : un point n'a qu'un propriétaire). */
export function contient(s, x, z) {
  const xFin = s.x1 === ORIGINE + TAILLE * COLONNES.length, zFin = s.z1 === ORIGINE + TAILLE * 6;
  return x >= s.x0 && (x < s.x1 || (xFin && x === s.x1)) && z >= s.z0 && (z < s.z1 || (zFin && z === s.z1));
}

/** Identifiant du secteur qui contient le point (x, z), ou null hors fenêtre. */
export function secteurDe(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  for (const s of SECTEURS) if (contient(s, x, z)) return s.id;
  return null;
}

/**
 * Valide la liste d'un `objets.json`. Ne lève jamais.
 * @returns {{ objets: Array<{type,modele,x,z,rot,echelle}>, problemes: string[] }} objets normalisés (rot = 0 et echelle = 1 par défaut)
 */
export function lireObjets(donnees) {
  const problemes = [], objets = [];
  if (!Array.isArray(donnees)) return { objets, problemes: ["objets.json : une liste est attendue"] };
  donnees.forEach((o, i) => {
    const err = (m) => problemes.push(`objet ${i} : ${m}`);
    if (!o || typeof o !== "object") return err("objet attendu");
    if (typeof o.type !== "string" || !o.type) return err("`type` manquant");
    if (typeof o.modele !== "string" || !o.modele) return err("`modele` manquant");
    if (!Number.isFinite(o.x) || !Number.isFinite(o.z)) return err("`x` et `z` doivent être des nombres");
    if (o.rot !== undefined && !Number.isFinite(o.rot)) return err("`rot` doit être un nombre");
    if (o.echelle !== undefined && !(Number.isFinite(o.echelle) && o.echelle > 0)) return err("`echelle` doit être un nombre > 0");
    objets.push({ type: o.type, modele: o.modele, x: o.x, z: o.z, rot: o.rot ?? 0, echelle: o.echelle ?? 1 });
  });
  return { objets, problemes };
}

/**
 * Lit les `<id>/objets.json` de tous les secteurs (ou de `ids`). Ne lève jamais.
 * @param {object} o { base, readFile?, fetchFn?, ids?, refuse? }
 *   - base : dossier (ou URL) qui contient les dossiers de secteurs, avec le « / » final
 *   - readFile(chemin) -> texte (Node) ; sinon fetchFn / fetch(base + id + "/objets.json") (navigateur). Fichier absent = secteur vide.
 *   - refuse(objet, secteurId) -> motif|null : crochet pour les contrôles de terrain (règle 3)
 * @returns {Promise<Record<string, { id, lu, objets, refusees, problemes }>>}
 */
export async function loadSecteurs({ base = "", readFile, fetchFn, ids = SECTEUR_IDS, refuse = null } = {}) {
  const sortie = {};
  for (const id of ids) {
    const s = PAR_ID.get(id), res = { id, lu: false, objets: [], refusees: 0, problemes: [] };
    sortie[id] = res;
    if (!s) { res.problemes.push(`secteur inconnu : ${id}`); continue; }
    let texte = null;
    try {
      const chemin = `${base}${id}/objets.json`;
      if (readFile) texte = await readFile(chemin);
      else {
        const r = await (fetchFn ?? fetch)(chemin);
        if (r.status === 404) texte = null; else if (!r.ok) throw new Error(`HTTP ${r.status}`); else texte = await r.text();
      }
    } catch (e) {
      if (e && e.code === "ENOENT") texte = null;   // fichier absent : secteur pas encore livré
      else { res.problemes.push(`${id}/objets.json illisible : ${e.message ?? e}`); continue; }
    }
    if (texte == null) continue;
    let donnees;
    try { donnees = JSON.parse(texte); } catch (e) { res.problemes.push(`${id}/objets.json : JSON invalide (${e.message})`); continue; }
    if (!Array.isArray(donnees)) { res.problemes.push(`${id}/objets.json : une liste est attendue`); continue; }   // mauvais format : traité comme illisible
    res.lu = true;
    const lu = lireObjets(donnees);
    res.problemes.push(...lu.problemes);
    for (const o of lu.objets) {
      let motif = contient(s, o.x, o.z) ? null : `hors du secteur ${id} (le centre est dans ${secteurDe(o.x, o.z) ?? "aucun secteur"})`;
      if (!motif && refuse) { try { motif = refuse(o, id); } catch (e) { motif = `contrôle en échec : ${e.message ?? e}`; } }
      if (motif) { res.refusees++; res.problemes.push(`${o.modele} (${o.x}, ${o.z}) : ${motif}`); } else res.objets.push(o);
    }
  }
  return sortie;
}

/** Comptes d'objets par secteur : { [id]: { objets, refusees, lu, parType, parModele } } et un total. */
export function comptes(secteurs) {
  const par = {}, total = { objets: 0, refusees: 0, secteursLus: 0 };
  for (const [id, s] of Object.entries(secteurs)) {
    const parType = {}, parModele = {};
    for (const o of s.objets) { parType[o.type] = (parType[o.type] || 0) + 1; parModele[o.modele] = (parModele[o.modele] || 0) + 1; }
    par[id] = { objets: s.objets.length, refusees: s.refusees, lu: s.lu, parType, parModele };
    total.objets += s.objets.length; total.refusees += s.refusees; if (s.lu) total.secteursLus++;
  }
  return { secteurs: par, total };
}

/**
 * Instancie par modèle (une grille par modèle et par variante, tous secteurs confondus, cellules de Ben/Boris).
 * @param {object} o { secteurs, terrain, props?, makeGrid?, material?, rendu? }
 * @returns {{ group, update(cameraPosition), stats, cellules }} stats.parSecteur : nombre d'objets effectivement posés par secteur
 */
export function buildSecteurs({ secteurs, terrain, props = PROPS, makeGrid = makeInstancedGrid, material: mat, rendu } = {}) {
  const R = { ...RENDU_DEFAUT, ...(rendu || {}) };
  R.variantes = { ...RENDU_DEFAUT.variantes, ...(rendu?.variantes || {}) };
  const m = mat || new THREE.MeshLambertMaterial({ vertexColors: true });
  const nbVariantes = (modele) => R.variantes[modele] ?? (modele.startsWith("rock") ? 1 : 3);
  const groupes = {}, st = { groupes: 0, instances: 0, cellules: 0, inconnus: {}, erreurs: [], parSecteur: {} };
  for (const [id, s] of Object.entries(secteurs)) for (const o of s.objets) {
    const v = variante(o.x, o.z, nbVariantes(o.modele)), k = `${o.modele}#${v}`;
    (groupes[k] = groupes[k] || { modele: o.modele, v, liste: [], ids: [] }).liste.push({
      position: new THREE.Vector3(o.x, terrain.getHeightAt(o.x, o.z), o.z), rotationY: o.rot, scale: o.echelle,
    });
    groupes[k].ids.push(id);
  }
  const g = new THREE.Group(); g.name = "vercors-secteurs"; g.userData.ombres = false;
  const cellules = [];
  for (const { modele, v, liste, ids } of Object.values(groupes)) {
    let r = null;
    try { r = props[modele] ? props[modele](v) : null; } catch (e) { st.erreurs.push(`${modele} : ${e.message ?? e}`); }
    if (!r || !r.geometry) { st.inconnus[modele] = (st.inconnus[modele] || 0) + liste.length; continue; }   // repli : on ne pose rien
    const grille = makeGrid(r.geometry, m, liste, { cell: R.cellule_m, castShadow: R.ombres === true, receiveShadow: false, name: `vercors-${modele}-${v}` });
    for (const c of grille.userData.cells || []) cellules.push(c);
    g.add(grille); st.groupes++; st.instances += liste.length;
    for (const id of ids) st.parSecteur[id] = (st.parSecteur[id] || 0) + 1;
  }
  st.cellules = cellules.length;
  const update = (cam) => { for (const c of cellules) { const bs = c.boundingSphere; if (bs) c.visible = bs.center.distanceTo(cam) - bs.radius <= R.masquage_m; } };
  return { group: g, update, stats: st, cellules, material: mat ? null : m };   // `material` : renvoyé seulement s'il a été créé ici (à libérer par l'appelant)
}

// ---------------------------------------------------------------------------------------------------------------------
// Module de jeu (même convention que le module « zones » de Ben) : init(game), update(dt), dispose(), API publique `game.secteurs`.
// NON enregistré dans src/modules.js : à confirmer avec le chef (règle 5 : tant que le chargeur n'est pas validé, personne ne lance le jeu avec ces fichiers).
// Repli voulu : terrain absent, fichier illisible, rien à poser = le jeu continue, l'erreur est notée dans getStats().erreurs.
let game = null, groupe = null, materiau = null, majCamera = null, chargement = Promise.resolve(), stats = statsVides(), acc = 0, secteursLus = {};
const PERIODE_MASQUAGE = 0.1; // s entre deux mises à jour du masquage, comme le module « zones »
const camPos = new THREE.Vector3();

function statsVides() { return { secteursLus: 0, objets: 0, refusees: 0, groupes: 0, instances: 0, cellules: 0, inconnus: {}, erreurs: [], problemes: [], comptes: {}, parSecteur: {} }; }

/** @param {object} g le noyau du jeu ; @param {object} [opts] { base?, readFile?, fetchFn?, ids?, refuse? } (tests, branchement du contrôle de terrain) */
export function init(g, opts = {}) {
  game = g; acc = 0; stats = statsVides(); groupe = null; materiau = null; majCamera = null;
  g.secteurs = { whenReady: () => chargement, getStats: () => stats, getGroup: () => groupe, getSecteurs: () => secteursLus, comptes: () => comptes(secteursLus), secteurDe, SECTEUR_IDS };
  const base = opts.base ?? new URL("../", import.meta.url).href;   // dossier vercors-secteurs/
  chargement = (async () => {
    const terrain = game.terrain;
    if (!terrain || typeof terrain.getHeightAt !== "function") throw new Error("terrain indisponible : aucun secteur posé");
    const controle = opts.controle === false ? null : creerControleTerrain(terrain, opts.controleOptions), extra = opts.refuse ?? null;
    const refuse = controle || extra ? (o, id) => (controle ? controle(o, id) : null) ?? (extra ? extra(o, id) : null) : null;
    secteursLus = await loadSecteurs({ base, readFile: opts.readFile, fetchFn: opts.fetchFn, ids: opts.ids, refuse });
    const c = comptes(secteursLus), z = buildSecteurs({ secteurs: secteursLus, terrain });
    materiau = z.material;
    stats = { ...stats, secteursLus: c.total.secteursLus, objets: c.total.objets, refusees: c.total.refusees, comptes: c.secteurs, ...z.stats,
      problemes: Object.values(secteursLus).flatMap((s) => s.problemes).slice(0, 20),
      controle: controle ? { couverture: controle.couverture, ...controle.stats } : null };
    if (z.stats.instances > 0 && game.render?.addToScene) { game.render.addToScene(z.group, { castShadow: false, receiveShadow: false }); groupe = z.group; majCamera = z.update; }
    game.emit?.("secteurs:ready", { secteursLus: stats.secteursLus, objets: stats.objets, instances: stats.instances, cellules: stats.cellules });
  })().catch((e) => { stats.erreurs.push(String(e.message ?? e)); if (typeof console !== "undefined") console.warn("[secteurs] repli, aucun secteur posé :", e.message ?? e); });
}

/** Masquage par distance, au plus toutes les 0,1 s. */
export function update(dt) {
  if (!majCamera || !game?.render?.camera) return;
  acc += dt; if (acc < PERIODE_MASQUAGE) return; acc = 0;
  game.render.camera.getWorldPosition(camPos); majCamera(camPos);
}

export function dispose() {
  // Remarque de D1 : les géométries viennent de PROPS (partagées avec les autres modules) et makeInstancedGrid ne les clone pas : on ne les libère PAS.
  // On retire le groupe de la scène et on ne libère que les InstancedMesh (tampons d'instances) et le matériau créés par ce module.
  if (groupe) { groupe.parent?.remove(groupe); groupe.traverse?.((o) => { if (o.isInstancedMesh) o.dispose?.(); }); }
  if (materiau) { materiau.dispose?.(); materiau = null; }
  if (game?.secteurs) delete game.secteurs;
  game = null; groupe = null; majCamera = null; secteursLus = {}; stats = statsVides();
}
