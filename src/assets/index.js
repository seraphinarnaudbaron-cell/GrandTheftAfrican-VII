// Module assets (Sacha) : chargeur d'assets, textures procédurales, registre des licences.
// Expose game.assets (voir claude/sacha.md, « Infos pour les autres »). Non pausable : le chargement continue en pause.
//
// Les modèles 3D ne sont pas gérés : aucun format décidé (Paco/Boris) ; voir la fiche.

import { createLoader } from "./loader.js";
import { generatePixels, toDataTexture, canvasTexture, TEXTURE_KINDS } from "./textures.js";
import { LICENSES, validateLicenses } from "./licenses.js";

export { createLoader, generatePixels, toDataTexture, canvasTexture, TEXTURE_KINDS, LICENSES, validateLicenses };

// Estimation de la mémoire d'une texture RGBA 8 bits avec mipmaps (x 4/3). Un ordre de grandeur, pas une mesure.
export const estimateBytes = (w, h) => Math.round(w * h * 4 * (4 / 3));

const MIN_MS_LEFT = 2; // on ne lance un travail progressif que s'il reste au moins 2 ms dans la frame

// Fabrique l'API ; `game` et `THREE` sont injectables pour les tests.
export function createAssets(game, THREE = null) {
  const loader = createLoader({ emit: (name, data) => game && game.emit && game.emit(name, data) });
  const textures = new Map();   // clé -> texture (ou pixels si THREE est absent)
  const jobs = [];              // travaux progressifs : { key, kind, size, seed, opts }
  const custom = new Map();     // générateurs enregistrés par d'autres modules : nom -> (size, seed, opts) => { width, height, data }
  const canvasStats = { count: 0, bytes: 0 }; // textures canvas créées via canvasTexture (non retenues : pas de fuite)

  const emit = (name, data) => game && game.emit && game.emit(name, data);

  const knownKind = (kind) => TEXTURE_KINDS.includes(kind) || custom.has(kind);

  // Un autre module (ex. D5 dans src/style/) enregistre son générateur : il devient un `kind` comme les autres.
  // Contrat : fonction pure et déterministe (size, seed, opts) => { width, height, data } ; data = RGBA 8 bits
  // (Uint8Array ou Uint8ClampedArray) de width*height*4 octets ; size = puissance de deux.
  function registerTextureKind(name, fn) {
    if (typeof name !== "string" || !name) throw new Error("registerTextureKind : nom invalide");
    if (typeof fn !== "function") throw new Error(`registerTextureKind("${name}") : générateur manquant`);
    if (TEXTURE_KINDS.includes(name)) throw new Error(`registerTextureKind("${name}") : nom réservé (type intégré)`);
    if (custom.has(name)) throw new Error(`registerTextureKind("${name}") : déjà enregistré`);
    custom.set(name, fn);
  }

  function customPixels(kind, size, seed, opts) {
    if (!Number.isInteger(size) || size < 2 || size > 2048 || (size & (size - 1)) !== 0) throw new Error(`taille invalide : ${size} (puissance de deux, 2..2048)`);
    const px = custom.get(kind)(size, seed, opts);
    if (!px || !Number.isInteger(px.width) || !Number.isInteger(px.height) || !px.data || px.data.length !== px.width * px.height * 4) {
      throw new Error(`le générateur « ${kind} » doit renvoyer { width, height, data } avec data de width*height*4 octets`);
    }
    return px;
  }

  function build(kind, size, seed, opts) {
    const pixels = custom.has(kind) ? customPixels(kind, size, seed, opts) : generatePixels(kind, size, seed, opts);
    return THREE ? toDataTexture(THREE, pixels, { repeat: opts && opts.repeat ? opts.repeat : 1 }) : pixels;
  }

  // Texture procédurale, générée tout de suite et mise en cache par clé (petites tailles).
  function texture(key, { kind = "noise", size = 128, seed = 1, ...opts } = {}) {
    if (!textures.has(key)) textures.set(key, build(kind, size, seed, opts));
    return textures.get(key);
  }

  // Version progressive : mise en file, traitée dans update() selon game.budget.msLeft().
  function queueTexture(key, { kind = "noise", size = 128, seed = 1, ...opts } = {}) {
    if (textures.has(key) || jobs.some((j) => j.key === key)) return;
    if (!knownKind(kind)) throw new Error(`texture inconnue : ${kind}`);
    jobs.push({ key, kind, size, seed, opts });
  }

  // Fabrique une CanvasTexture et la compte (nombre et mémoire estimée), sans la garder.
  function makeCanvasTexture(w, h, draw, opts) {
    const tex = canvasTexture(THREE, w, h, draw, opts);
    canvasStats.count++;
    canvasStats.bytes += estimateBytes(w, h);
    return tex;
  }

  // Inventaire pour comparer au budget (décision 0007) : textures procédurales en cache + textures canvas créées.
  function stats() {
    let cachedBytes = 0;
    for (const t of textures.values()) {
      const img = t && (t.image || t); // DataTexture : t.image = {width, height} ; sans THREE : {width, height, data}
      if (img && img.width && img.height) cachedBytes += estimateBytes(img.width, img.height);
    }
    return {
      cached: textures.size, queued: jobs.length,
      canvas: canvasStats.count,
      textures: textures.size + canvasStats.count,
      bytes: cachedBytes + canvasStats.bytes, // RGBA 8 bits + mipmaps (x4/3), estimation, pas une mesure GPU
    };
  }

  // Libère une texture procédurale du cache (dispose GPU) ; stats() la décompte aussitôt. Faux si elle n'existe pas.
  function releaseTexture(key) {
    const t = textures.get(key);
    if (!t) return false;
    if (typeof t.dispose === "function") t.dispose();
    textures.delete(key);
    return true;
  }

  function update() {
    if (!jobs.length) return;
    let first = true; // au moins un travail par frame : la file avance même si le budget est épuisé
    while (jobs.length && (first || !game || !game.budget || game.budget.msLeft() > MIN_MS_LEFT)) {
      first = false;
      const j = jobs.shift();
      try { textures.set(j.key, build(j.kind, j.size, j.seed, j.opts)); emit("assets:texture-ready", { key: j.key }); }
      catch (e) { emit("assets:error", { key: j.key, message: e.message }); }
    }
  }

  return {
    // Chargement de fichiers
    define: loader.define, load: loader.load, preload: loader.preload,
    has: loader.has, get: loader.get, keys: loader.keys, unload: loader.unload,
    progress: loader.progress, errors: loader.errors,
    // Textures
    texture, queueTexture, canvasTexture: makeCanvasTexture,
    hasTexture: (key) => textures.has(key),
    pendingJobs: () => jobs.length,
    registerTextureKind,
    textureKinds: () => [...TEXTURE_KINDS, ...custom.keys()],
    stats, releaseTexture,
    // Licences
    getLicenses: () => LICENSES.map((e) => ({ ...e })),
    update,
  };
}

let api = null;

export async function init(game) {
  let THREE = null;
  try { THREE = await import("../render/three.js"); } catch { THREE = null; }
  api = createAssets(game, THREE);
  game.assets = api;
}

export function update(dt) { if (api) api.update(dt); }
