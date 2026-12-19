// Aspect de l'eau (Elsa ; défauts 3, 6 et 7 de l'audit de Ben, Issue #228) : la mer, le lac et les ruisseaux étaient des aplats lisses.
// Sans triangle de plus : une petite texture de PROFONDEUR (384 × 384 sur toute la carte, 6 m par pixel, 1 octet utile) lue par le matériau de l'eau.
//   - eau peu profonde plus claire et plus transparente (on devine le fond), bleu franc au large ;
//   - écume mobile au bord (rivage, rives du lac et du ruisseau) ;
//   - ondulations de couleur et de normale (reflets du soleil), animées par le temps.
// Pur pour les données (`fillWaterDepth`, testé sous Node) ; `createWaterLook` ne fait que corriger le shader des matériaux (`onBeforeCompile`).

import * as THREE from "../../render/three.js";

export const DEPTH_SIZE = 384;
const D_MIN = -2, D_MAX = 6; // profondeur codée dans 0..255 : de -2 m (2 m au-dessus de l'eau) à +6 m
/** Octet pour « loin de toute eau » et pour « grand fond » (au large : bleu franc, pas d'écume). */
export const BYTE_LAND = 0, BYTE_DEEP = 255;
const toByte = (d) => Math.max(0, Math.min(255, Math.round(((d - D_MIN) / (D_MAX - D_MIN)) * 255)));
/** Profondeur en mètres d'un octet (réciproque de l'encodage). */
export const depthOfByte = (v) => D_MIN + (v / 255) * (D_MAX - D_MIN);

/** Niveau de l'eau la plus proche en (x, z), même hors de l'eau : ruisseau (à 40 m), lac (à 40 m de sa rive), sinon la mer. */
function nearLevel(t, x, z) {
  const f = t._field, rv = f.riverNearest(x, z);
  if (rv && rv.d < rv.radius + 40) return rv.level;
  if (f.lakeDistance(x, z) < t.lake.radius + 40) return t.lake.level;
  return t.map.seaLevel;
}

/**
 * Masque des cases (de `size` × `size`) à moins de 40 m d'un ruisseau ou du lac, calculé une fois par terrain et par taille : il évite de chercher
 * le ruisseau le plus proche pour chaque case (c'était le coût dominant du relevé). On marque autour des points du tracé, sur chaque segment.
 */
const masks = new WeakMap();
function inlandMask(t, size) {
  let m = masks.get(t);
  if (m && m.size === size) return m.mask;
  const half = t.map.half, cell = t.map.size / size, mask = new Uint8Array(size * size), reach = t.river.radius + 40, rc = Math.ceil(reach / cell);
  const mark = (x, z) => {
    const ci = Math.floor((x + half) / cell), cj = Math.floor((z + half) / cell);
    for (let j = Math.max(0, cj - rc); j <= Math.min(size - 1, cj + rc); j++) for (let i = Math.max(0, ci - rc); i <= Math.min(size - 1, ci + rc); i++) {
      const dx = -half + (i + 0.5) * cell - x, dz = -half + (j + 0.5) * cell - z;
      if (dx * dx + dz * dz < (reach + cell * 0.71) ** 2) mask[j * size + i] = 1;
    }
  };
  for (const rv of t.rivers) for (let k = 0; k < rv.points.length; k++) {
    const p = rv.points[k], q = rv.points[Math.min(k + 1, rv.points.length - 1)], n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / (cell * 0.5)));
    for (let u = 0; u < n; u++) mark(p.x + ((q.x - p.x) * u) / n, p.z + ((q.z - p.z) * u) / n);
  }
  const lr = t.lake.radius + 40;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const dx = -half + (i + 0.5) * cell - t.lake.x, dz = -half + (j + 0.5) * cell - t.lake.z;
    if (dx * dx + dz * dz < (lr + cell * 0.71) ** 2) mask[j * size + i] = 1;
  }
  masks.set(t, { size, mask });
  return mask;
}

/**
 * Remplit les lignes [row0, row1[ de `data` (RGBA, `size` × `size`, ligne j = z, colonne i = x) : R = profondeur signée de l'eau au-dessus du
 * sol nu (positive sous l'eau, négative sur la berge : le zéro est le rivage). Le large et l'intérieur des terres sont codés sans appeler la hauteur (voir les raccourcis) : c'est
 * ce qui rend le relevé bon marché, réparti en tâches de 4 lignes.
 */
export function fillWaterDepth(t, data, size, row0, row1) {
  const half = t.map.half, S = t.map.size, near = inlandMask(t, size);
  for (let j = row0; j < row1; j++) {
    const z = -half + ((j + 0.5) * S) / size;
    for (let i = 0; i < size; i++) {
      const x = -half + ((i + 0.5) * S) / size, k = (j * size + i) * 4;
      let v = BYTE_LAND;
      // Raccourcis mesurés (distance à la côte c, > 0 vers les terres) : au-delà de 110 m au large le fond est à plus de 5 m (grand fond) ;
      // au-delà de 130 m dans les terres le sol est à plus de 2,9 m au-dessus de la mer (donc codé « terre »). Reste : la bande côtière et les eaux intérieures.
      const c = t._field.coastDistance(x, z), inland = near[j * size + i] === 1;
      if (c < -110 && !inland) v = BYTE_DEEP;
      else if (c > 130 && !inland) v = BYTE_LAND;
      else { const h = t.bare.getHeightAt(x, z), lvl = t.getWaterLevelAt(x, z); v = toByte((lvl ?? (inland ? nearLevel(t, x, z) : t.map.seaLevel)) - h); }
      data[k] = v; data[k + 1] = 0; data[k + 2] = 0; data[k + 3] = 255;
    }
  }
}

const HEAD_V = "varying vec3 vWaterW;\nvoid main() {";
const FRAG_HEAD = `
uniform sampler2D uWaterDepth; uniform vec4 uWaterP; uniform vec3 uWaterShallow; uniform vec3 uWaterFoam;
varying vec3 vWaterW;
`;
// uWaterP : xy = coin (x, z) de la carte, z = 1 / taille de la carte, w = temps (s).
const FRAG_COLOR = `
  {
    vec3 w = vWaterW; float tm = uWaterP.w;
    float wd = texture2D(uWaterDepth, (w.xz - uWaterP.xy) * uWaterP.z).r * ${(D_MAX - D_MIN).toFixed(1)} + ${D_MIN.toFixed(1)};
    float sh = 1.0 - smoothstep(0.0, 3.2, wd);
    float rip = sin(w.x * 0.35 + tm * 0.9) + sin(w.z * 0.43 - tm * 0.7) + 0.5 * sin((w.x + w.z) * 0.8 + tm * 1.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, uWaterShallow, sh * 0.6);
    diffuseColor.rgb *= 1.0 + rip * 0.022;
    float edge = wd + 0.12 * sin(w.x * 0.6 + tm * 1.2) + 0.12 * sin(w.z * 0.5 - tm * 0.9);
    float foam = (1.0 - smoothstep(0.04, 0.34 + 0.12 * sin(tm * 0.8 + w.x * 0.1 + w.z * 0.13), edge)) * smoothstep(-0.6, -0.05, wd);
    diffuseColor.rgb = mix(diffuseColor.rgb, uWaterFoam, foam * 0.85);
    diffuseColor.a = max(diffuseColor.a * mix(1.0, 0.62, sh), foam * 0.95);
  }
`;
const FRAG_NORMAL = `
  {
    vec3 w = vWaterW; float tm = uWaterP.w;
    float dx = 0.35 * cos(w.x * 0.35 + tm * 0.9) + 0.4 * cos((w.x + w.z) * 0.8 + tm * 1.6);
    float dz = 0.43 * cos(w.z * 0.43 - tm * 0.7) + 0.4 * cos((w.x + w.z) * 0.8 + tm * 1.6);
    normal = normalize((viewMatrix * vec4(normalize(vec3(-dx * 0.05, 1.0, -dz * 0.05)), 0.0)).xyz);
  }
`;

/**
 * Crée la texture de profondeur (vide : « grand fond » partout) et branche le shader sur `materials`.
 * Retour : { texture, size, fill(t, row0, row1), tick(seconds), uniforms, dispose }. `fill` marque la texture à renvoyer au GPU.
 */
export function createWaterLook(t, materials, { size = DEPTH_SIZE } = {}) {
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let i = 0; i < size * size; i++) { data[i * 4 + 1] = 0; data[i * 4 + 2] = 0; }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false; texture.needsUpdate = true;
  const uniforms = {
    uWaterDepth: { value: texture },
    uWaterP: { value: new THREE.Vector4(-t.map.half, -t.map.half, 1 / t.map.size, 0) },
    uWaterShallow: { value: new THREE.Color(0x6cc3b8) },
    uWaterFoam: { value: new THREE.Color(0xeef6f4) },
  };
  for (const m of materials) {
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("void main() {", HEAD_V)
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n  vWaterW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", `${FRAG_HEAD}\nvoid main() {`)
        .replace("#include <color_fragment>", `#include <color_fragment>\n${FRAG_COLOR}`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${FRAG_NORMAL}`);
    };
    m.customProgramCacheKey = () => "terrain-water-v1";
    m.needsUpdate = true;
  }
  return {
    texture, size, uniforms,
    fill(terrain, row0, row1) { fillWaterDepth(terrain, data, size, row0, Math.min(size, row1)); texture.needsUpdate = true; },
    tick(seconds) { uniforms.uWaterP.value.w = seconds % 3600; },
    dispose() { texture.dispose(); },
  };
}
