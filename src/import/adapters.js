// CONTRAT DES ADAPTATEURS (issue #245) : comment les autres comptes branchent bâtiments, décor et personnages importés.
//
//   game.zinedine.assets.registerAdapter(kind, { adapt, budget, fallback })
//     kind      "batiment" | "decor" | "personnage"
//     adapt     (src, spec, entry, ctx) => Object3D | null    SYNCHRONE ; `ctx = { source(id), entry(id) }` donne accès à une autre entrée DE LA MÊME CATÉGORIE
//                 (ex. la version « loin » d'un personnage) : `source` = scène glTF chargée ou null, `entry` = entrée du catalogue ou undefined
//                 src    : scène glTF chargée (Object3D), PARTAGÉE : ne jamais la modifier, la cloner (`src.clone(true)`)
//                 spec   : ce que l'appelant sait de CET exemplaire : { echelle?, seed?, ... } (placements.json : echelle, ry)
//                 entry  : l'entrée du catalogue (assets/<catégorie>/catalogue.json) : id, taille_m, origine, avant, collision, instancier, ...
//                 rend   : un Group en MÈTRES, origine au sol au centre de l'emprise, avant = +Z, avec `userData` :
//                            { kind, id, external: true, size: { w (axe x), h, l (axe z) }, collider, instanceKey }
//                          `collider` : { type: "boite", w, h, l } ou { type: "cylindre", rayon, h }, en mètres, repère local.
//                          `null` (ou une exception) = « je ne peux pas » : le repli est utilisé, jamais d'exception vers l'appelant.
//     budget    { triangles, drawCalls, textures, textureMo } PAR EXEMPLAIRE (objet, ou fonction (entry) => objet) ; dépassé => repli,
//               comptabilisé dans `assets.stats()`. Défauts = plafonds de Boris (rendu), relecture #245 du 2026-12-12 :
//                 batiment 8 000 triangles / 24 appels / 4 textures ; personnage 8 000 / 8 / 8 (textures petites : `textureMo` plafonne) ;
//                 decor `instancier` 300 triangles / 2 appels, decor unique 5 000 / 12 ; mémoire des textures : 12 Mo max par exemplaire.
//     fallback  (spec, entry) => Object3D                    OBLIGATOIRE : rend toujours un objet affichable (maquette de D5, ou à défaut
//                                                            une boîte à la bonne taille). Le jeu démarre et s'affiche sans aucun fichier.
//
//   game.zinedine.assets.addCatalogue(kind, entries)   entrées au format de assets/README.md ({ id, dossier, fichier, taille_m, ... })
//   game.zinedine.assets.preload(kind)                 Promise : charge TOUS les fichiers du catalogue (à attendre avant de composer une zone)
//   game.zinedine.assets.ensure(kind, id)              Promise<boolean> : charge à la demande LA source de cette entrée (dédoublonné) ; `build` rend le repli tant qu'elle manque
//   game.zinedine.assets.build(kind, id, spec)         Object3D, synchrone : exemplaire importé si chargé et dans le budget, sinon repli
//   game.zinedine.assets.stats()                       { construits, replis, horsBudget, erreurs, triangles } (pour que Ben et Aristide plafonnent)
//   game.zinedine.assets.force = "fallback"            QA : force le repli (captures « avant »)
//
// Règles de rendu (Boris, #245) :
//  - `adapt` peut rendre un `THREE.LOD` : le budget compte le niveau 0 seulement.
//  - Ombres : un `batiment` les projette de près seulement (c'est l'appelant qui coupe `castShadow` au loin) ; JAMAIS le décor `instancier`
//    (l'adaptateur de décor met `castShadow = false`) ni les foules.
//  - `instancier: true` : l'objet est livré à l'ÉCHELLE DU CATALOGUE (mètres), sans l'`echelle` du placement ; celle-ci reste dans
//    `userData.echelleDemandee` et va dans les matrices de `makeInstancedGridFromObject(object, transforms)` (rendu, Boris) : un InstancedMesh par
//    maillage, matériaux partagés.
//  - `render.addToScene(obj)` impose `castShadow = true` à TOUS les maillages (src/render/index.js, 155-156) et écrase le réglage de l'adaptateur :
//    appeler `render.addToScene(obj, { castShadow: obj.userData.ombres })` (`userData.ombres` = politique voulue : faux pour le décor `instancier`).
//  - Ne JAMAIS appeler `dispose()` sur un objet rendu par `build()` : il partage géométries et matériaux avec la source chargée.
//
// Budget et instanciation (Boris) : `setExternalPolicy({ max, near, far })` ne régit QUE les véhicules. Pour le décor et les bâtiments, le
// plafond est de l'appelant (Ben, Aristide) : il lit `stats().triangles` ; les objets `instancier: true` gardent géométries et matériaux
// PARTAGÉS entre exemplaires (`userData.instanceKey` identique) pour qu'un InstancedMesh puisse les regrouper plus tard.
import { measure } from "./adapt.js";

export const KINDS = ["batiment", "decor", "personnage"];
export const DEFAULT_BUDGET = {
  batiment:   { triangles: 8000, drawCalls: 24, textures: 4, textureMo: 12 },
  decor:      (e) => (e && e.instancier ? { triangles: 300, drawCalls: 2, textures: 2, textureMo: 12 } : { triangles: 5000, drawCalls: 12, textures: 4, textureMo: 12 }),
  personnage: { triangles: 8000, drawCalls: 8, textures: 8, textureMo: 12 },   // 8 textures : les piétons MakeHuman en ont 6 à 7 mais de 256 px (≈ 2 Mo GPU) ; c'est `textureMo` qui plafonne
};
const budgetOf = (kind, ad, entry) => {
  const def = DEFAULT_BUDGET[kind], base = typeof def === "function" ? def(entry) : def, own = typeof ad.budget === "function" ? ad.budget(entry) : ad.budget;
  return { ...base, ...(own || {}) };
};

/** Fabrique le registre. `load(kind, entry)` rend une Promise de scène glTF (ou null) : injecté, donc testable sous Node. */
export function createAssets({ load }) {
  const inflight = new Map(), adapters = {}, catalogues = { batiment: new Map(), decor: new Map(), personnage: new Map() }, sources = new Map();
  const st = { construits: 0, replis: 0, horsBudget: 0, erreurs: 0, triangles: 0 };
  const api = {
    force: null,
    registerAdapter(kind, ad) {
      if (!KINDS.includes(kind)) throw new Error(`type d'adaptateur inconnu : ${kind}`);
      if (!ad || typeof ad.adapt !== "function") throw new Error("adaptateur : `adapt` obligatoire");
      if (typeof ad.fallback !== "function") throw new Error("adaptateur : `fallback` obligatoire (repli sur D5)");
      adapters[kind] = { adapt: ad.adapt, fallback: ad.fallback, budget: ad.budget };
    },
    addCatalogue(kind, entries) {
      if (!KINDS.includes(kind)) throw new Error(`type inconnu : ${kind}`);
      for (const e of entries || []) if (e && e.id) catalogues[kind].set(e.id, e);
    },
    catalogue: (kind) => [...catalogues[kind].values()],
    /** Charge LA source d'une entrée à la demande (dédoublonné : un seul chargement par entrée). Promise<boolean> : vrai si la source est disponible.
     *  Un bâtiment dont le catalogue déclare `lod.moyen.fichier` charge aussi ce niveau intermédiaire (source `<id>#moyen`). */
    ensure(kind, id) {
      const key = `${kind}:${id}`;
      if (sources.has(key)) return Promise.resolve(!!sources.get(key));
      if (inflight.has(key)) return inflight.get(key);
      const entry = catalogues[kind] && catalogues[kind].get(id);
      if (!entry) return Promise.resolve(false);
      const p = (async () => {
        try { sources.set(key, (await load(kind, entry)) || null); } catch (err) { sources.set(key, null); }
        if (sources.get(key) && entry.lod && entry.lod.moyen && entry.lod.moyen.fichier) {
          try { sources.set(`${key}#moyen`, (await load(kind, entry, "moyen")) || null); } catch (err) { sources.set(`${key}#moyen`, null); }
        }
        inflight.delete(key);
        return !!sources.get(key);
      })();
      inflight.set(key, p);
      return p;
    },
    /** Charge TOUTES les entrées d'une catégorie (au démarrage). Préférer `ensure` pour ce qui n'est utile qu'en cours de partie (piétons). */
    preload(kind) { return Promise.all([...catalogues[kind].keys()].map((id) => api.ensure(kind, id))); },
    build(kind, id, spec = {}) {
      const ad = adapters[kind], entry = catalogues[kind].get(id) || { id };
      if (!ad) return null;                                         // aucun adaptateur : l'appelant garde sa propre maquette
      const src = sources.get(`${kind}:${id}`);
      if (src && api.force !== "fallback") {
        try {
          const obj = ad.adapt(src, spec, entry, { source: (i) => sources.get(`${kind}:${i}`) || null, entry: (i) => catalogues[kind].get(i) });
          if (obj) {
            const m = measure(obj);
            const bu = budgetOf(kind, ad, entry);
            if (m.triangles <= bu.triangles && m.meshes <= bu.drawCalls && m.textures <= bu.textures && m.textureMo <= bu.textureMo) { st.construits++; st.triangles += m.triangles; return obj; }
            st.horsBudget++;
          }
        } catch (err) { st.erreurs++; }
      }
      st.replis++;
      return ad.fallback(spec, entry);
    },
    stats: () => ({ ...st }),
    sources,
    /** Source brute partagée d'une entrée (ou null) : accès stable, sans lire la Map `sources` (demande de ben, #336). */
    source: (kind, id) => sources.get(`${kind}:${id}`) || null,
  };
  return api;
}
