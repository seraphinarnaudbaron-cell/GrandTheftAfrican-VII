// Façades des bâtiments du Vercors (#516, part de Walter ; volumes et toits : Gaspard, `src/art/buildings/vercors/`).
// Deux pièces, aucune dépendance au jeu hors Three.js :
//  - `facadeSpec(b)` : fonction PURE, motif de façade (indice 0..8 dans PATTERN_IDS) et hauteur d'étage d'une emprise BD TOPO { usage, murs, etages, h, pts } ;
//  - `createFacadeMaterial()` : UN matériau (MeshStandardMaterial + 2 tableaux de textures, jour et fenêtres allumées) qui garde les couleurs de sommets de Gaspard
//    et y multiplie le motif des murs ; les toits (`facadePat` = -1) restent à couleur unie. Un seul matériau : le nombre d'appels de rendu ne change pas.
// Contrat avec les murs de Gaspard (voir `integration/vercors-facades-gaspard.patch`) : deux attributs par sommet, `facadeUv` (U = distance cumulée le long du périmètre / 32 m,
// V = hauteur au-dessus du sol bas / (8 × hauteur d'étage)) et `facadePat` (indice de motif, -1 pour toits et cheminées). Les 8 colonnes et 8 rangées de chaque motif
// donnent des fenêtres tous les 4 m et à chaque étage ; la texture se répète toute seule (REPEAT par couche).
import * as THREE from "../../render/three.js";
import { PATTERN_IDS, wallPatternPixels, CELL } from "./patterns.js";
import { mulberry32, hashSeed } from "./rng.js";

// --- Nuit : copie pure de `nightFactor` et `lightingFactor` de `src/world/city/layout.js` (Fidel), à la demande de D2 (#516) : le Vercors ne doit pas dépendre de `world/city/`
// (le propriétaire veut supprimer ce qui est propre à Baie-Nova, #486). Mêmes courbes ; l'équivalence est verrouillée par des valeurs relevées dans `test/vercors-facade.test.js`.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
/** Facteur de nuit lissé : 0 en plein jour, 1 en pleine nuit (heures 0..24, tout réel accepté). */
export function nightFactor(hours) {
  const s = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const h = ((hours % 24) + 24) % 24;
  return h < 12 ? 1 - s(5, 7, h) : s(18, 20, h);
}
/** Allumage des fenêtres 0..1 : la nuit OU un ciel très couvert (`overcast` 0..1, comme `weather:update`), jusqu'à 85 % de jour. */
export function lightingFactor(hours, overcast = 0) {
  const gloom = clamp((overcast - 0.5) / 0.35, 0, 1) * 0.85;
  return Math.max(nightFactor(hours), gloom);
}

export const FACADE_METERS = 32;        // largeur d'une répétition en U (8 colonnes de 4 m)
export const FACADE_ROWS = 8;           // rangées par répétition en V
export const FACADE_NO_PATTERN = -1;
const idx = (id) => PATTERN_IDS.indexOf(id);

// Tirage pondéré par `usage` (les emprises de la BD TOPO du Vercors : Résidentiel 1 008, Indifférencié 767, Annexe 124, Commercial et services 98, Sportif 7, Religieux 2, Industriel 1).
// Le code `murs` (Cerema, voir vercors/codes.js : 4 = briques, 6 = bois) force le motif quand il est sans ambiguïté ; le mur lui-même (teinte) reste à Gaspard.
const PAR_USAGE = {
  "Résidentiel": { punched: 5, narrow: 2, mosaic: 1, brick: 1 },
  "Indifférencié": { punched: 5, narrow: 2, mosaic: 1, brick: 1 },
  "Annexe": { punched: 2, brick: 2, ribbon: 1 },
  "Commercial et services": { punched: 3, mosaic: 2, ribbon: 1, loft: 1 },   // Street View : façades claires à fenêtres ; peu de verre bleu continu (constaté sur les premières captures)
  "Industriel": { ribbon: 3, louvre: 2 },
  "Sportif": { ribbon: 2, louvre: 1 },
  "Religieux": { narrow: 1 },
};
const dominantMur = (m) => { const s = String(m ?? "").trim(); return /^\d{1,2}$/.test(s) ? Number(s[0]) : null; };   // « 35 » -> 3, « 4 » -> 4 ; autre -> null (même lecture que `dominant` de vercors/codes.js)

/** Motif et hauteur d'étage d'une emprise : { pat, id, floorH }. Pur et déterministe (graine = premier point de l'emprise). */
export function facadeSpec(b) {
  const pts = b?.pts, seed = pts?.length ? hashSeed(Math.round(pts[0][0] * 10), Math.round(pts[0][1] * 10), "vercors-facade") : 1;
  const rnd = mulberry32(seed);
  const table = PAR_USAGE[b?.usage] ?? PAR_USAGE["Indifférencié"];
  const murs = dominantMur(b?.murs);
  let id;
  if (murs === 4) id = "brick";
  else if (murs === 6) id = "narrow";
  else {
    const entries = Object.entries(table), total = entries.reduce((s, [, w]) => s + w, 0);
    let r = rnd() * total; id = entries[entries.length - 1][0];
    for (const [k, w] of entries) { if ((r -= w) < 0) { id = k; break; } }
  }
  const etages = Number(b?.etages) || 0, h = Number(b?.h) || 0;
  const floorH = etages > 0 && h > 0 ? Math.min(4.2, Math.max(2.6, h / etages)) : 3;
  return { pat: idx(id), id, floorH };
}

let sharedArrays = null;
/** Deux DataArrayTexture (jour, fenêtres allumées), une couche par motif de PATTERN_IDS. Construites une fois (≈ 2,4 Mo chacune). */
export function facadeArrays() {
  if (sharedArrays) return sharedArrays;
  const layers = PATTERN_IDS.map((id) => wallPatternPixels(id)), w = layers[0].width, h = layers[0].height, n = layers.length;
  const cat = (key) => { const a = new Uint8Array(w * h * 4 * n); layers.forEach((l, i) => a.set(l[key], i * w * h * 4)); return a; };
  const make = (data) => {
    const t = new THREE.DataArrayTexture(data, w, h, n);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  };
  sharedArrays = { day: make(cat("day")), night: make(cat("night")), layers: n, size: w, cell: CELL };
  return sharedArrays;
}

/** Libère les textures partagées (à appeler quand plus aucun matériau n'en dépend). */
export function disposeFacadeArrays() { if (sharedArrays) { sharedArrays.day.dispose(); sharedArrays.night.dispose(); sharedArrays = null; } }

/**
 * Matériau des murs et toits du Vercors. `mat.userData.setNight(0..1)` règle l'allumage des fenêtres (0 = jour). Couleurs de sommets conservées ;
 * les sommets à `facadePat` ≥ 0 multiplient leur couleur par le motif et émettent les fenêtres allumées.
 */
export function createFacadeMaterial() {
  const { day, night } = facadeArrays();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const u = { facadeDay: { value: day }, facadeNight: { value: night }, uFacadeNight: { value: 0 } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 facadeUv;\nattribute float facadePat;\nvarying vec2 vFacadeUv;\nvarying float vFacadePat;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFacadeUv = facadeUv; vFacadePat = facadePat;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vFacadeUv;\nvarying float vFacadePat;\nuniform highp sampler2DArray facadeDay;\nuniform highp sampler2DArray facadeNight;\nuniform float uFacadeNight;")
      .replace("#include <color_fragment>", "#include <color_fragment>\nif (vFacadePat > -0.5) diffuseColor.rgb *= texture(facadeDay, vec3(vFacadeUv, floor(vFacadePat + 0.5))).rgb;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nif (vFacadePat > -0.5) totalEmissiveRadiance += texture(facadeNight, vec3(vFacadeUv, floor(vFacadePat + 0.5))).rgb * uFacadeNight;");
  };
  mat.customProgramCacheKey = () => "vercors-facade-v1";
  mat.userData.setNight = (k) => { u.uFacadeNight.value = Math.min(1, Math.max(0, k)); };
  mat.userData.uniforms = u;
  return mat;
}
