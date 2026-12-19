// Détail de sol proche (Issue #296, part de Walter : « textures de sol proches (brin d'herbe, gravier) à faible coût »).
// Aucun triangle de plus : une petite texture de DONNÉES partagée (64 × 64, 16 Ko) multipliée à la couleur de sommet du terrain, avec un
// fondu en distance. Pur et déterministe pour les pixels (testé sous Node) ; `applyGroundDetail` ne fait que corriger le shader d'un matériau
// (`onBeforeCompile`) : c'est le propriétaire du terrain (Elsa) qui l'appelle, je ne touche pas à `src/world/terrain/`.
//
// Un seul échantillon de texture porte trois matières, une par canal : R = herbe (touffes fines), G = gravier (cailloux, cellulaire),
// B = sable (grain fin et rides). Le shader choisit la matière d'après la COULEUR du sol (vert → herbe, teinte chaude avec assez de rouge → sable, le reste → gravier),
// donc aucune donnée de plus par sommet. Chaque canal est centré sur 0,5 : la couleur moyenne du sol ne change pas, seule la texture apparaît.

import * as THREE from "../../render/three.js";
import { mulberry32, hashSeed } from "./rng.js";

export const DETAIL_SIZE = 64;
export const GROUND_KINDS = ["grass", "gravel", "sand"]; // canaux R, G, B
export const RIPPLE = { kx: 3, ky: 2, warpA: 9, warpB: 6, grain: 0.62, amp: 0.38, ampMin: 0.2, ampVar: 1.6 }; // rides du sable (voir groundDetailPixels)
const CONTRAST = { grass: 0.24, gravel: 0.32, sand: 0.17 }; // écart-type du multiplicateur autour de 1 (1 + z × contraste)

/** Herbe sèche (#296, constat d'Urus : 28 à 30 % de la campagne partait en gravier). Valeurs choisies sur mesure, couleur de sommet LINÉAIRE
 *  du terrain actuel (`src/style/ground-colors.js`) : rouge − vert vaut p95 0,080 en campagne, 0,061 sur les collines, mais p5 0,075 et p50 0,106
 *  sur la plage (sable mouillé) et ≥ 0,166 dans le désert ; 0,04 → 0,08 garde la plage et le désert en sable (testé). Le bleu relatif (vert − bleu) / vert vaut ≥ 0,53 pour l'herbe
 *  (campagne p5 0,528), 0,14 pour le roc de la montagne et 0,24 pour la zone militaire : une première version au bleu absolu classait ces deux zones en herbe (mesuré, corrigé). */
export const GROUND_DRY = { full: 0.04, none: 0.08, blueFrom: 0.38, blueTo: 0.5 };
/** Sable (#296, demande d'Elsa : le sable pâle ressemblait à de la boue craquelée). Teinte chaude exigée (rouge − bleu relatif de 0,2 à 0,4) et rouge
 *  minimal de 0,34 à 0,46 (avant : 0,42 à 0,6). Mesuré sur la couleur de sommet du jeu : le sable sombre ou mouillé de la plage a un rouge moyen de 0,44,
 *  donc partait en gravier cellulaire (22,2 % de la plage) ; avec ce seuil il reste 1,2 % de gravier sur la plage et 0 % dans le désert. */
export const GROUND_SAND = { hueFrom: 0.2, hueTo: 0.4, lumFrom: 0.34, lumTo: 0.46 };
const f = (v) => (Number.isInteger(v) ? `${v}.0` : String(v)); // nombre en texte GLSL (un flottant doit avoir un point)
const smooth = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Miroir JS du classement du shader (mêmes constantes, mêmes fonctions) : poids { grass, gravel, sand } d'une couleur de sommet LINÉAIRE [r, g, b].
 *  À importer (test, outils de mesure) plutôt que recopier : une copie se périme dès que le shader change. */
export function classifyGround([r, g, b]) {
  const green = smooth(0, 0.05, g - Math.max(r, b));
  const dry = smooth(GROUND_DRY.blueFrom, GROUND_DRY.blueTo, (g - b) / Math.max(g, 0.001)) * (1 - smooth(GROUND_DRY.full, GROUND_DRY.none, r - g));
  const grass = Math.max(green, dry);
  const sand = smooth(GROUND_SAND.hueFrom, GROUND_SAND.hueTo, (r - b) / Math.max(r, 0.001)) * smooth(GROUND_SAND.lumFrom, GROUND_SAND.lumTo, r) * (1 - grass);
  return { grass, gravel: Math.max(0, 1 - grass - sand), sand };
}

/** Bruit de valeurs PÉRIODIQUE sur un tore de `n` cases (raccord parfait d'un bord à l'autre). */
function torusNoise(size, n, rnd) {
  const lat = new Float32Array(n * n);
  for (let i = 0; i < lat.length; i++) lat[i] = rnd();
  const out = new Float32Array(size * size), s = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = (x / size) * n, fy = (y / size) * n, ix = Math.floor(fx), iy = Math.floor(fy), tx = s(fx - ix), ty = s(fy - iy);
    const a = lat[(iy % n) * n + (ix % n)], b = lat[(iy % n) * n + ((ix + 1) % n)], c = lat[((iy + 1) % n) * n + (ix % n)], d = lat[((iy + 1) % n) * n + ((ix + 1) % n)];
    out[y * size + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  }
  return out;
}

/** Bruit cellulaire (Worley) périodique : distance au centre de cellule le plus proche (cailloux). */
function torusCells(size, n, rnd) {
  const pts = []; for (let i = 0; i < n * n; i++) pts.push([rnd(), rnd()]);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = (x / size) * n, fy = (y / size) * n, cx = Math.floor(fx), cy = Math.floor(fy);
    let best = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = (((cx + i) % n) + n) % n, gy = (((cy + j) % n) + n) % n, p = pts[gy * n + gx];
      const dx = cx + i + p[0] - fx, dy = cy + j + p[1] - fy, d = dx * dx + dy * dy;
      if (d < best) best = d;
    }
    out[y * size + x] = Math.sqrt(best);
  }
  return out;
}

function standardize(v) {
  let m = 0; for (const x of v) m += x; m /= v.length;
  let s = 0; for (const x of v) s += (x - m) * (x - m); s = Math.sqrt(s / v.length) || 1;
  return v.map((x) => (x - m) / s);
}

/** Pixels du détail : { size, data } (RGBA, Uint8Array, alpha 255). Moyenne ≈ 128 par canal, déterministe, périodique. */
export function groundDetailPixels({ size = DETAIL_SIZE, seed = 11 } = {}) {
  const rnd = mulberry32(hashSeed(seed, "ground-detail"));
  const mix = (a, wa, b, wb, c = null, wc = 0) => a.map((x, i) => x * wa + b[i] * wb + (c ? c[i] * wc : 0));
  // Herbe : trois octaves de bruit, fines touffes + quelques creux plus sombres.
  const g1 = torusNoise(size, 8, rnd), g2 = torusNoise(size, 16, rnd), g3 = torusNoise(size, 32, rnd);
  const grass = standardize(Float32Array.from(mix(g1, 0.35, g2, 0.4, g3, 0.5)));
  // Gravier : cailloux (cellulaire inversé) + grain.
  const cells = torusCells(size, 10, rnd), gr = torusNoise(size, 32, rnd);
  const gravel = standardize(Float32Array.from(cells, (d, i) => -d * 1.0 + gr[i] * 0.25));
  // Sable : grain très fin + rides. Les rides d'origine étaient une sinusoïde unique (4 crêtes parallèles par tuile) : 28 à 45 % de l'énergie de la
  // texture sur UNE fréquence, d'où le désert « rayé » (Elsa, #296). Maintenant : crêtes diagonales (nombre d'onde entier (3, 2), la texture reste
  // périodique), phase déformée par deux bruits basse fréquence (les crêtes serpentent), amplitude modulée (les rides vont et viennent par plaques).
  const sg = torusNoise(size, 32, rnd), sr = torusNoise(size, 4, rnd), sw = torusNoise(size, 3, rnd), sa = torusNoise(size, 3, rnd);
  const sand = standardize(Float32Array.from(sg, (v, i) => {
    const x = (i % size) / size, y = Math.floor(i / size) / size;
    return v * RIPPLE.grain + Math.sin((RIPPLE.kx * x + RIPPLE.ky * y) * Math.PI * 2 + sr[i] * RIPPLE.warpA + sw[i] * RIPPLE.warpB) * RIPPLE.amp * (RIPPLE.ampMin + RIPPLE.ampVar * sa[i]);
  }));
  const data = new Uint8Array(size * size * 4);
  const put = (z, kind) => Math.max(0, Math.min(255, Math.round(128 + z * 128 * CONTRAST[kind])));
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = put(grass[i], "grass"); data[i * 4 + 1] = put(gravel[i], "gravel"); data[i * 4 + 2] = put(sand[i], "sand"); data[i * 4 + 3] = 255;
  }
  return { size, data };
}

/** DataTexture répétée avec mipmaps : à distance, les mipmaps ramènent le détail à sa moyenne (neutre). */
export function groundDetailTexture(opts = {}) {
  const { size, data } = groundDetailPixels(opts);
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

const FRAG_HEAD = `
uniform sampler2D uGroundDetail; uniform vec4 uGroundDetailP; // x : tuiles par mètre, y : force, z : début du fondu (m), w : fin du fondu (m)
varying vec3 vGroundWPos;
`;
const FRAG_BODY = `
  {
    float gdDist = distance(vGroundWPos, cameraPosition);
    float gdFade = (1.0 - smoothstep(uGroundDetailP.z, uGroundDetailP.w, gdDist)) * uGroundDetailP.y;
    if (gdFade > 0.002) {
      vec3 gc = diffuseColor.rgb;
      // Herbe : vert dominant, OU herbe sèche / paille (le rouge dépasse le vert d'au plus ${f(GROUND_DRY.full)}, pleinement herbe ; plus de ${f(GROUND_DRY.none)}, plus du tout),
      // à condition que le bleu reste nettement plus bas que le vert, en proportion ((vert − bleu) / vert de 0,38 à 0,5 : le roc et la terre grise restent du gravier ; le sable mouillé de la plage, rouge − vert ≥ 0,075 sur le jeu, reste du sable). Miroir JS : classifyGround.
      float gGreen = smoothstep(0.0, 0.05, gc.g - max(gc.r, gc.b));
      float gDry = smoothstep(${f(GROUND_DRY.blueFrom)}, ${f(GROUND_DRY.blueTo)}, (gc.g - gc.b) / max(gc.g, 0.001)) * (1.0 - smoothstep(${f(GROUND_DRY.full)}, ${f(GROUND_DRY.none)}, gc.r - gc.g));
      float gGrass = max(gGreen, gDry);
      // Sable : teinte CHAude (rouge bien au-dessus du bleu) et assez de rouge (GROUND_SAND) ; classé surtout sur la teinte (mesuré sur la
      // couleur de sommet du désert du jeu : 0,688 ; 0,454 ; 0,187, luminance 0,49 : un seuil de luminosité le classait en gravier).
      float gSand = smoothstep(${f(GROUND_SAND.hueFrom)}, ${f(GROUND_SAND.hueTo)}, (gc.r - gc.b) / max(gc.r, 0.001)) * smoothstep(${f(GROUND_SAND.lumFrom)}, ${f(GROUND_SAND.lumTo)}, gc.r) * (1.0 - gGrass);
      float gGravel = max(0.0, 1.0 - gGrass - gSand);
      vec3 gt = texture2D(uGroundDetail, vGroundWPos.xz * uGroundDetailP.x).rgb;
      vec3 gt2 = texture2D(uGroundDetail, vGroundWPos.xz * uGroundDetailP.x * 0.213 + vec2(0.37, 0.61)).rgb; // grandes plaques : casse la répétition
      vec3 gw = vec3(gGrass, gGravel, gSand);
      float gd = dot(gw, gt) * 2.0 * mix(1.0, dot(gw, gt2) * 2.0, 0.6) / max(0.001, gGrass + gGravel + gSand);
      diffuseColor.rgb *= mix(1.0, gd, gdFade);
    }
  }
`;

/**
 * Ajoute le détail de sol au matériau (MeshStandard/Lambert avec couleurs de sommet). `opts` : { texture, tilesPerMeter (0.25 = une tuile de 4 m),
 * strength (1), fadeStart (m, 25), fadeEnd (m, 110) }. Retour : { uniforms } pour régler en direct (aussi dans `material.userData.groundDetail`). Aucun triangle, 2 échantillons de texture par
 * fragment tant que le fondu n'est pas fini (aucun au-delà de `fadeEnd`). Le matériau doit utiliser `#include <color_fragment>` (tous les
 * matériaux Three.js standard le font).
 */
export function applyGroundDetail(material, opts = {}) {
  const uniforms = {
    uGroundDetail: { value: opts.texture ?? groundDetailTexture() },
    uGroundDetailP: { value: new THREE.Vector4(opts.tilesPerMeter ?? 0.25, opts.strength ?? 1, opts.fadeStart ?? 25, opts.fadeEnd ?? 110) },
  };
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 vGroundWPos;\nvoid main() {")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n  vGroundWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `${FRAG_HEAD}\nvoid main() {`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${FRAG_BODY}`);
  };
  material.customProgramCacheKey = () => "ground-detail-v3";
  material.needsUpdate = true;
  const handle = { uniforms };
  (material.userData ??= {}).groundDetail = handle; // réglable en direct (force, fondu) même si l'appelant n'a pas gardé le retour : sondes, captures
  return handle;
}
