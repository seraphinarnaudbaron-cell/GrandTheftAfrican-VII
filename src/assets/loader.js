// Chargeur d'assets (Sacha) : définitions nommées, cache, dédoublonnage des requêtes en cours,
// progression. Aucune dépendance au DOM : `fetch` et la fabrique d'images sont injectables (tests Node).
//
// Types : "json", "text", "binary" (ArrayBuffer : l'audio est décodé par Leo avec son AudioContext),
// "image" (ImageBitmap si disponible, sinon HTMLImageElement). Les modèles 3D ne sont PAS gérés ici :
// aucun format n'est décidé (voir claude/sacha.md).

const TYPES = new Set(["json", "text", "binary", "image"]);

function defaultImageFactory(url) {
  if (typeof createImageBitmap === "function" && typeof fetch === "function") {
    return fetch(url).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.blob();
    }).then((b) => createImageBitmap(b));
  }
  if (typeof Image === "function") {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("image illisible"));
      img.src = url;
    });
  }
  return Promise.reject(new Error("aucun décodeur d'image disponible"));
}

export function createLoader({ fetchFn = globalThis.fetch ? globalThis.fetch.bind(globalThis) : null, imageFactory = defaultImageFactory, emit = () => {} } = {}) {
  const defs = new Map();      // key -> { type, url }
  const cache = new Map();     // key -> valeur chargée
  const inflight = new Map();  // key -> Promise
  const failed = new Map();    // key -> message
  let requested = 0;           // clés dont le chargement a été demandé (pour la progression)
  let done = 0;

  function define(key, spec) {
    if (typeof key !== "string" || !key) throw new Error("assets.define : clé invalide");
    if (!spec || !TYPES.has(spec.type)) throw new Error(`assets.define("${key}") : type inconnu (${spec && spec.type}), attendus : ${[...TYPES].join(", ")}`);
    if (typeof spec.url !== "string" || !spec.url) throw new Error(`assets.define("${key}") : url manquante`);
    const old = defs.get(key);
    if (old && (old.type !== spec.type || old.url !== spec.url)) throw new Error(`assets.define("${key}") : déjà défini avec une autre source`);
    defs.set(key, { type: spec.type, url: spec.url });
  }

  async function fetchValue({ type, url }) {
    if (type === "image") return imageFactory(url);
    if (!fetchFn) throw new Error("fetch indisponible");
    const res = await fetchFn(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (type === "json") return res.json();
    if (type === "text") return res.text();
    return res.arrayBuffer();
  }

  function progress() { return { loaded: done - failed.size, failed: failed.size, total: requested }; }

  function load(key) {
    if (cache.has(key)) return Promise.resolve(cache.get(key));
    if (inflight.has(key)) return inflight.get(key);
    const def = defs.get(key);
    if (!def) return Promise.reject(new Error(`assets.load("${key}") : asset non défini`));
    failed.delete(key);
    requested++;
    const p = fetchValue(def).then((value) => {
      cache.set(key, value);
      done++;
      emit("assets:loaded", { key, type: def.type });
      emit("assets:progress", progress());
      return value;
    }, (err) => {
      const message = `${key} (${def.url}) : ${err && err.message ? err.message : err}`;
      failed.set(key, message);
      done++;
      emit("assets:error", { key, message });
      emit("assets:progress", progress());
      throw new Error(message);
    }).finally(() => inflight.delete(key));
    inflight.set(key, p);
    return p;
  }

  // Charge plusieurs clés ; ne rejette jamais : renvoie { loaded: [clés], failed: [{key, message}] }.
  async function preload(keys) {
    const list = [...new Set(keys)];
    const results = await Promise.allSettled(list.map((k) => load(k)));
    const out = { loaded: [], failed: [] };
    results.forEach((r, i) => (r.status === "fulfilled" ? out.loaded.push(list[i]) : out.failed.push({ key: list[i], message: r.reason.message })));
    if (!out.failed.length) emit("assets:ready", { keys: out.loaded });
    return out;
  }

  return {
    define, load, preload,
    has: (key) => cache.has(key),
    get: (key) => cache.get(key),
    defined: (key) => defs.has(key),
    keys: () => [...defs.keys()],
    unload: (key) => cache.delete(key),
    progress,
    errors: () => Object.fromEntries(failed),
  };
}
