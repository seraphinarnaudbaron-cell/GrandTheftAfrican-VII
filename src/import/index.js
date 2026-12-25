// zinédine : intégration des assets externes (glTF/GLB, CC0) au moteur de rendu.
// Principe : zéro modification chez les autres. On passe par le crochet existant `game.render.useArt()` de Boris ;
// pour un type absent du catalogue ou un fichier manquant/invalide, on rend la main aux modèles procéduraux de D5.
import * as THREE from "../render/three.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";
import { MeshoptDecoder } from "./vendor/meshopt_decoder.module.js";   // #313 (Sacha) : lit les .glb compressés par meshopt (EXT_meshopt_compression) ; sans lui un tel fichier échoue
import { buildVehicleModel as d5Build } from "../art/vehicles/index.js";
import { VEHICLE_MODELS, ENVIRONMENT_FILE, ASSET_CATALOG, SOUS_CATALOGUES } from "./catalog.js";
import { adaptVehicle, isAdapted, measure } from "./adapt.js";
import { loadEnvironment } from "./env.js";
import { createAssets } from "./adapters.js";   // contrat des adaptateurs bâtiment / décor / personnage (#245) : lire l'en-tête de adapters.js
import { adaptDecor, decorFallback } from "./decor.js";
import { adaptBatiment, batimentFallback } from "./batiment.js";
import { adaptPersonnage, personnageFallback } from "./personnage.js";

const BASE = new URL("./files/", import.meta.url).href;

// Niveau de détail : le modèle externe (10 000 à 31 000 triangles) de près, la maquette D5 (≈ 1 700) au-delà de `lod` mètres (25 par défaut).
// Les roues et les lampes restent des enfants directs de la racine (contrat de Boris) : elles continuent d'être animées.
// Décision du propriétaire (2026-12-17) : on ne voit PLUS les anciennes maquettes D5 de loin, toujours les nouveaux modèles. Niveau de détail D5 désactivé par défaut ;
// `game.zinedine.setLodMaquette(true)` le remet (économie de triangles, au prix de l'ancien aspect de loin). Coût de rendu des modèles de loin : NON mesuré (#246).
let LOD_MAQUETTE = false;
function addLod(root, spec, entry) {
  const detail = root.children.find((c) => !c.name && !c.isMesh && c.children.length);   // le pivot du modèle
  if (!LOD_MAQUETTE || !detail || !(entry.lod !== 0)) return;
  const far = d5Build(spec);
  if (!far) return;
  far.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  const lod = new THREE.LOD();
  root.remove(detail);
  lod.addLevel(detail, 0);
  lod.addLevel(far, typeof entry.lod === "number" && entry.lod > 0 ? entry.lod : 25);
  root.add(lod);
  root.userData.lod = lod;
}

export function init(game) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);   // inoffensif pour un .glb non compressé (utilisé seulement si le fichier déclare l'extension)
  const cache = new Map();                 // type -> Group source (ou null si échec)
  const state = { loaded: [], failed: [], budget: {} };   // budget[type] = {triangles, meshes, materials, textures}

  const variants = (type) => [].concat(VEHICLE_MODELS[type] || []);
  // Variantes `lazy` : chargées au premier véhicule du type qui les tire (spec.seed), pas au démarrage (3 à 8 Mo chacune) ; au plus `lazyMax` au total (mémoire).
  const pending = new Set(); let lazyStarted = 0;
  const lazyKeys = () => Object.keys(VEHICLE_MODELS).flatMap((t) => variants(t).map((e, i) => [t, e, i]).filter(([, e]) => e && e.lazy));
  const askLazy = (type, entry, i) => {
    const key = `${type}#${i}`;
    if (cache.has(key) || pending.has(key) || (!entry.horsPlafond && lazyStarted >= game.zinedine.lazyMax)) return;   // `horsPlafond` : modèle de quelques dizaines de ko, ne compte pas dans le plafond mémoire
    pending.add(key); if (!entry.horsPlafond) lazyStarted++; load(type, entry, i).then(() => pending.delete(key));
  };
  const load = (type, entry, i) => new Promise((res) => {
    const key = `${type}#${i}`;
    loader.load(BASE + entry.file, (g) => { cache.set(key, g.scene); state.loaded.push(key); externalTypes.add(type); state.budget[key] = measure(g.scene); res(true); },
      undefined, (e) => { cache.set(key, null); state.failed.push({ type: key, message: String(e && e.message || e) }); res(false); });
  });

  // Types dont AU MOINS un modèle importé est chargé : transmis au rendu par `useArt({ externalTypes })` (ensemble VIVANT, rempli au chargement). Le rendu
  // s'en sert pour promouvoir en modèle importé un véhicule qui passe près de la caméra (#318) ; sans lui, il ne le découvrait qu'en CRÉANT un exemplaire importé.
  const externalTypes = new Set();
  const warned = new Set();
  // Modèle demandé par son `id` (`spec.model`, ex. « jetta ») : `-` et `_` interchangeables, casse ignorée. Rend l'indice dans la liste du type, ou -1.
  const normId = (x) => String(x == null ? "" : x).toLowerCase().replace(/[_\s]+/g, "-");
  const modelIndex = (all, id) => (id == null || id === "" ? -1 : all.findIndex((e) => e && e.id && normId(e.id) === normId(id)));
  /** `{ type, index, id, entry }` du modèle d'identifiant `id` (tous types confondus), ou null : sert à résoudre « /spawn jetta » sans connaître le type. */
  const findModel = (id) => { for (const type of Object.keys(VEHICLE_MODELS)) { const all = variants(type), index = modelIndex(all, id); if (index >= 0) return { type, index, id: all[index].id, entry: all[index] }; } return null; };
  const allModels = () => Object.keys(VEHICLE_MODELS).flatMap((type) => variants(type).filter((e) => e && e.id).map((entry, index) => ({ type, index, id: entry.id, lazy: !!entry.lazy, credit: entry.credit || null })));
  const build = (spec) => {
    const all = variants(spec && spec.type), pm = spec && spec.model != null ? modelIndex(all, spec.model) : -1;   // pm >= 0 : ce modèle précis, pas un tirage
    if (all.some((e) => e && e.lazy)) {   // la variante que ce véhicule tirerait : on la demande en arrière-plan ; en attendant, une variante déjà chargée ou D5
      const sd = spec.seed !== undefined ? spec.seed : (typeof spec.color === "number" ? spec.color : 0), tirables = all.map((e, i) => i).filter((i) => all[i] && !all[i].horsTirage), want = pm >= 0 ? pm : tirables[(Math.imul(sd | 0, 2654435761) >>> 0) % (tirables.length || 1)];
      if (all[want] && all[want].lazy) askLazy(spec.type, all[want], want);
    }
    const list = all.map((entry, i) => ({ entry, src: cache.get(`${spec.type}#${i}`) })).filter((v) => v.src);
    const impose = game.zinedine && game.zinedine.forceVariant && game.zinedine.forceVariant[spec && spec.type];
    const choix = pm >= 0 ? list.filter((v) => v.entry === all[pm]) : impose !== undefined && impose !== null ? list : list.filter((v) => !v.entry.horsTirage);   // modèle demandé et pas encore chargé : maquette D5 en attendant, JAMAIS une autre voiture
    if (choix.length) {
      // Variante : `game.zinedine.forceVariant[type]` (QA) sinon une fonction stable de `spec.seed` ou de la couleur de peinture.
      const seed = spec.seed !== undefined ? spec.seed : (typeof spec.color === "number" ? spec.color : 0);
      const forced = game.zinedine && game.zinedine.forceVariant && game.zinedine.forceVariant[spec.type];
      const idx = pm >= 0 ? 0 : forced !== undefined && forced !== null ? forced : (Math.imul(seed | 0, 2654435761) >>> 0) % list.length;
      const { entry, src } = choix[idx % choix.length];
      try {
        const m = adaptVehicle(src, spec, entry);
        if (isAdapted(m)) { addLod(m, spec, entry); if (entry.id) m.userData.modelId = entry.id; m.userData.paintable = !!m.userData.paint; return m; }   // false : aucun matériau de carrosserie séparé, une peinture serait sans effet (#633)
      } catch (e) {   // repli sur D5, mais JAMAIS en silence (#258/#259 : un ReferenceError avalé a caché l'absence de TOUTES les voitures importées)
        if (!warned.has(spec.type)) { warned.add(spec.type); console.warn(`[zinedine] adaptation impossible pour « ${spec.type} », repli sur D5 :`, e); }
        state.erreurs = (state.erreurs || 0) + 1;
      }
    }
    return d5Build(spec);                  // repli : modèles procéduraux de D5
  };

  // Registre des adaptateurs (#245). Décor, bâtiment et personnage ont un adaptateur ; `build("batiment"|"personnage", ...)` rend null tant qu'aucun
  // n'est enregistré (l'appelant garde sa maquette).
  const REPO_ROOT = new URL("../../", import.meta.url).href, ASSETS_BASE = new URL("../../assets/", import.meta.url).href, DIRS = { batiment: "batiments", decor: "decor", personnage: "personnages" };
  const assets = createAssets({ load: (kind, e, variante) => new Promise((res) => {
    const fichier = variante === "moyen" ? e.lod.moyen.fichier : e.fichier;   // niveau intermédiaire d'un bâtiment (lod.moyen.fichier), même dossier
    const url = e.chemin ? BASE + e.chemin : /^assets\//.test(e.dossier || "") ? `${REPO_ROOT}${e.dossier}/${fichier}` : `${ASSETS_BASE}${DIRS[kind]}/${e.dossier || e.id}/${fichier}`;   // `dossier` d'un catalogue du dépôt = chemin depuis la racine (assets/README.md)
    loader.load(url, (g) => res(g.scene), undefined, () => res(null));
  }) });
  assets.registerAdapter("decor", { adapt: adaptDecor, fallback: decorFallback });
  assets.registerAdapter("batiment", { adapt: adaptBatiment, fallback: batimentFallback });
  // Plafond relevé pour le type « protagoniste » (le joueur : UN exemplaire, 14 439 triangles mesurés) ; piétons et PNJ gardent le plafond par défaut (8 000).
  // Sans cela `build` rendait le repli « bonhomme » et le joueur restait en boîtes (claude en chef, 2026-12-21, à toi de lire, Zinedine).
  assets.registerAdapter("personnage", { adapt: adaptPersonnage, fallback: personnageFallback, budget: (e) => (e && e.type === "protagoniste" ? { triangles: 24000, drawCalls: 12, textureMo: 24 } : undefined) });
  for (const k of Object.keys(ASSET_CATALOG)) assets.addCatalogue(k, ASSET_CATALOG[k]);

  // Catalogues des autres comptes (assets/<catégorie>/catalogue.json, format de assets/README.md) : ajoutés puis préchargés ; absents ou vides : sans effet.
  const repoCatalogues = Promise.all([["decor", "decor"], ["batiment", "batiments"], ["personnage", "personnages"]].map(async ([kind, dir]) => {
    try {
      const lire = async (u) => { const r = await fetch(u); if (!r.ok) return []; const j = await r.json(); return Array.isArray(j) ? j : (j.assets || j.entrees || []); };
      let list = await lire(`${ASSETS_BASE}${dir}/catalogue.json`);
      // Sous-catalogues : une ligne `{ "catalogue": "pnj/yuna/catalogue.json" }` (chemin relatif à assets/<catégorie>/) dans le catalogue principal.
      const sous = list.filter((e) => e && typeof e.catalogue === "string").map((e) => e.catalogue);
      if (list.length) for (const c of (SOUS_CATALOGUES[kind] || [])) if (!sous.includes(c)) sous.push(c);   // catalogue principal vide (version publiée) : aucune requête de plus
      for (const c of sous) list = list.concat(await lire(`${ASSETS_BASE}${dir}/${c}`).catch(() => []));
      // Sans les modèles encore sur une autre branche (assets/README.md) ; pour les personnages, le catalogue mêle aussi armes et fichiers « hors main »
      // (dossier src/…) : on ne charge que les personnages présents dans le dépôt (sinon une requête 404 par entrée).
      const garde = (e) => e && e.id && e.fichier && e.en_depot !== false && !/^origin\//.test(e.dossier || "")
        && (kind !== "personnage" || ((["personnage", "pieton", "pieton_loin", "protagoniste", "pnj"].includes(e.type) || (Number(e.os) > 0 && e.type !== "arme")) && !/^src\//.test(e.dossier || "")));
      assets.addCatalogue(kind, list.filter(garde));
    } catch (e) { /* pas de catalogue : rien à ajouter */ }
  })).then(() => Promise.all([assets.preload("decor"), assets.preload("batiment")]));   // les personnages se chargent À LA DEMANDE (assets.ensure) : 37 modèles, 31 Mo
  const ready = Promise.all([repoCatalogues, ...Object.keys(VEHICLE_MODELS).flatMap((t) => variants(t).map((e, i) => (e && e.lazy ? null : load(t, e, i))).filter(Boolean)), (ENVIRONMENT_FILE ? loadEnvironment(game, BASE + ENVIRONMENT_FILE) : Promise.resolve(false)).then((ok) => { state.env = ok; })]);
  // Brancher dès maintenant : les véhicules créés avant la fin du chargement utilisent D5, les suivants le GLB.
  if (game.render && typeof game.render.useArt === "function") game.render.useArt({ buildVehicleModel: build, externalTypes });
  game.zinedine = { ready, assetsReady: repoCatalogues, state, build, find: findModel, models: allModels, catalog: VEHICLE_MODELS, forceVariant: {}, assets, externalTypes, lazyMax: 24, setLodMaquette: (on) => { LOD_MAQUETTE = !!on; }, pending: (type) => [...pending].some((k) => k.startsWith(`${type}#`)), loadLazy: () => Promise.all(lazyKeys().map(([t, e, i]) => { const k = `${t}#${i}`; return cache.has(k) ? true : (pending.add(k), load(t, e, i).then((ok) => { pending.delete(k); return ok; })); })) };   // loadLazy() : QA et tests (charge TOUTES les variantes à la demande, sans le plafond lazyMax)   // forceVariant : { type: indice } pour la QA
  ready.then(() => { for (const t of Object.keys(VEHICLE_MODELS)) { const l = variants(t); if (l.length && l.every((e) => e && e.lazy)) askLazy(t, l[0], 0); } });   // suv, taxi, deux-roues : aucun modèle immédiat, on charge le premier dès le démarrage
  ready.then(() => { if (typeof game.emit === "function") game.emit("zinedine:ready", { ...state }); });
  // Option de test `?showroom` (ajoutée par le chef le 2026-12-09 à la demande du propriétaire) : une fois la partie lancée,
  // pose les voitures importées (une de chaque variante du catalogue) devant le joueur, pour les voir tout de suite.
  // Aucun effet sans le paramètre ; jamais d'exception (le jeu doit toujours démarrer).
  try {
    const wanted = typeof location !== "undefined" && /[?&]showroom(?:=|&|$)/.test(location.search || "");
    if (wanted) ready.then(() => {
      let tries = 0;
      const timer = setInterval(() => {
        try {
          const P = game.player && game.player.position;
          if (++tries > 600) return clearInterval(timer);                 // abandon après ~5 min
          const st = game.state && typeof game.state.get === "function" ? game.state : null;
          // Attendre le vrai début de partie (mode « playing », hors pause) : poser les modèles pendant l'écran de chargement le ralentit beaucoup.
          if (!P || game.paused || !st || st.get("mode") !== "playing" || st.get("paused") || !game.vehicles || typeof game.vehicles.spawn !== "function") return;
          clearInterval(timer);
          const h = game.player.heading || 0, fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
          const mode = ((location.search || "").match(/[?&]showroom=([\w-]+)/) || [])[1] || "";
          if (mode.startsWith("batiment")) {                 // ?showroom=batiment : le MÊME bâtiment à 25 m (modèle), 90 m (niveau moyen) et 200 m (cube) ; ...-avant : repli
            if (mode.endsWith("-avant")) assets.force = "fallback";
            const cat = assets.catalogue("batiment"), e = cat.find((x) => x.lod && x.lod.moyen && x.lod.moyen.fichier) || cat[0];
            if (e) assets.ensure("batiment", e.id).then(() => {
              [25, 90, 200].forEach((d, i) => {
                const o = assets.build("batiment", e.id); if (!o) return;
                o.position.set(P.x + fx * d + rx * 14, P.y || 0, P.z + fz * d + rz * 14); o.rotation.y = h + Math.PI;
                game.render.addToScene(o, { castShadow: i === 0 && !!o.userData.ombres });
              });
              if (typeof console !== "undefined") console.info(`[zinedine] showroom batiment (${mode}) : ${e.id}, 3 exemplaires à 25 / 90 / 200 m`, assets.stats());
            });
            return;
          }
          const KIND = mode.startsWith("personnage") ? "personnage" : mode.startsWith("decor") ? "decor" : null;
          if (KIND) {                                        // ?showroom=decor | personnage (importé) ; ...-avant (repli, pour la capture « avant »)
            if (mode.endsWith("-avant")) assets.force = "fallback";
            const entries = assets.catalogue(KIND).filter((e) => KIND !== "personnage" || ["pieton", "pnj", "personnage"].includes(e.type)).filter((e, i) => KIND !== "personnage" || i % 4 === 0).slice(0, KIND === "personnage" ? 6 : 99);
            Promise.all(entries.map((e) => assets.ensure(KIND, e.id))).then(() => { entries.forEach((e, k) => { for (let i = 0; i < (KIND === "personnage" ? 1 : 3); i++) {
              const o = assets.build(KIND, e.id); if (!o) continue;
              const side = KIND === "personnage" ? (k - (entries.length - 1) / 2) * 1.6 : (i - 1) * 4.2 + (k - (entries.length - 1) / 2) * 1.5;
              o.position.set(P.x + fx * 7 + rx * side, P.y || 0, P.z + fz * 7 + rz * side); o.rotation.y = h + Math.PI;
              game.render.addToScene(o, { castShadow: !!o.userData.ombres });   // addToScene écrase castShadow : on lui passe la politique de l'adaptateur
            } }); if (typeof console !== "undefined") console.info(`[zinedine] showroom ${KIND} (${mode}) : ${entries.length} modèle(s)`, assets.stats()); });
            return;
          }
          const list = Object.keys(VEHICLE_MODELS).flatMap((t) => variants(t).map((e, i) => ({ t, i })));
          list.forEach(({ t, i }, k) => {
            const side = (k - (list.length - 1) / 2) * 4.6;
            game.vehicles.spawn(t, { x: P.x + fx * 10 + rx * side, z: P.z + fz * 10 + rz * side, heading: h + Math.PI, seed: i });
          });
          if (typeof console !== "undefined") console.info(`[zinedine] showroom : ${list.length} voitures importées posées devant le joueur`);
        } catch (e) { clearInterval(timer); }
      }, 500);
    });
  } catch (e) { /* option de test : sans conséquence */ }
}
