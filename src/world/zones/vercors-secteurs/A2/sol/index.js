// Sols du Vercors (Nu, d5-art) : herbe, terre et boue, litière de forêt, roche et neige, fondus entre eux, peints par le shader du sol.
// Aucun asset externe : une texture de BRUIT calculée ici (256 × 256, périodique) est lue à plusieurs échelles, tournées et sans rapport
// entier entre elles, pour que la répétition ne se voie pas. La matière est choisie d'après la COULEUR de sommet du terrain (celle
// d'Elsa, `groundColorAt`), la pente et la hauteur : aucune donnée ni aucun triangle de plus, et aucun fichier d'un autre n'est modifié.
// Ce module ne fait que compléter le matériau partagé des morceaux de sol (`onBeforeCompile`, enchaîné après le détail de Walter).
// Réglages d'URL : ?sol=0 (désactivé : sert aux captures « avant ») ; ?neige=0..1 (0 par défaut). API : game.solNu.setNeige(v), getStats().
import * as THREE from "../../../../../render/three.js";

export const TAILLE = 256;
export const CLE = "sol-nu-v2";
export const VILLE = { demi: 1200, n: 240, plein: 18, fin: 45 }; // carte 2400 m, cases de 10 m ; distances aux bâtiments en mètres

const mod = (a, n) => ((a % n) + n) % n;
function hachage(x, y, sel) {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(sel + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/** Bruit de valeur périodique (période `p` cases), lissé, 0..1. */
export function bruit(x, y, p, sel) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = (i, j) => hachage(mod(i, p), mod(j, p), sel);
  return (h(ix, iy) * (1 - u) + h(ix + 1, iy) * u) * (1 - v) + (h(ix, iy + 1) * (1 - u) + h(ix + 1, iy + 1) * u) * v;
}
/** Pixels RGBA : quatre bruits fractals indépendants (un par canal), chacun périodique sur la texture. */
export function pixelsBruit(n = TAILLE) {
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) {
    let s = 0, a = 0.5, somme = 0;
    for (let per = 8; per <= 64; per *= 2) { s += a * bruit((x / n) * per, (y / n) * per, per, c * 11 + per); somme += a; a *= 0.6; }
    d[(y * n + x) * 4 + c] = Math.max(0, Math.min(255, Math.round((0.5 + (s / somme - 0.5) * 1.9) * 255)));
  }
  return d;
}
let texture = null;
export function textureBruit() {
  if (texture) return texture;
  texture = new THREE.DataTexture(pixelsBruit(), TAILLE, TAILLE, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** Masque « en ville » : 255 à moins de `plein` m d'un sommet de bâtiment, 0 au-delà de `fin` m, fondu entre les deux. Rangées selon z, colonnes selon x. */
export function masqueVille(batiments = []) {
  const { demi, n, plein, fin } = VILLE, pas = (2 * demi) / n, d = new Uint8Array(n * n), r = Math.ceil(fin / pas);
  for (const bat of batiments) for (const [x, z] of bat.pts ?? []) {
    const ci = Math.floor((x + demi) / pas), cj = Math.floor((z + demi) / pas);
    for (let j = Math.max(0, cj - r); j <= Math.min(n - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(n - 1, ci + r); i++) {
      const dist = Math.hypot((i + 0.5) * pas - demi - x, (j + 0.5) * pas - demi - z);
      const v = Math.round(255 * Math.max(0, Math.min(1, (fin - dist) / (fin - plein))));
      if (v > d[j * n + i]) d[j * n + i] = v;
    }
  }
  return d;
}
function textureVille(batiments) {
  const t = new THREE.DataTexture(masqueVille(batiments), VILLE.n, VILLE.n, THREE.RedFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

const TETE = `
uniform sampler2D uSolVille;
uniform sampler2D uSolBruit;
uniform float uSolNeige;
varying vec3 vSolPos;
varying vec3 vSolNor;
vec4 solLire(vec2 p, float metres, float angle) {
  float c = cos(angle), s = sin(angle);
  return texture2D(uSolBruit, mat2(c, -s, s, c) * p / metres + vec2(angle * 0.37, angle * 0.71));
}`;

// Couleurs en LINÉAIRE (comme les couleurs de sommet du terrain).
const CORPS = `
{
  vec2 sp = vSolPos.xz;
  float loin = smoothstep(60.0, 220.0, length(vSolPos - cameraPosition));
  vec4 a = solLire(sp, 3.1, 0.0), b = solLire(sp, 13.7, 0.83), c = solLire(sp, 57.3, -0.41), g = solLire(sp, 5.3, 2.17);
  vec3 base = vColor.rgb;
  float lum = dot(base, vec3(0.2126, 0.7152, 0.0722));
  float mx = max(base.r, max(base.g, base.b)), mn = min(base.r, min(base.g, base.b));
  float eau = smoothstep(0.02, 0.07, base.b - base.r);
  float pente = 1.0 - clamp(normalize(vSolNor).y, 0.0, 1.0);
  float gris = 1.0 - smoothstep(0.18, 0.38, (mx - mn) / max(mx, 0.001));
  float roche = max(gris, smoothstep(0.16, 0.30, pente + (b.g - 0.5) * 0.12)) * (1.0 - eau);
  // seuils mesurés sur le Vercors (luminance linéaire du sol plat) : prairie p2 = 0,196, forêt p90 = 0,180
  float foret = (1.0 - smoothstep(0.172, 0.215, lum)) * (1.0 - roche) * (1.0 - eau);
  float herbe = (1.0 - roche) * (1.0 - foret) * (1.0 - eau);

  // herbe : touffes claires et sombres, plaques sèches
  vec3 cHerbe = base * (1.0 + (a.r - 0.5) * 0.55 + (g.g - 0.5) * 0.45 * (1.0 - loin));
  cHerbe = mix(cHerbe, base * vec3(1.55, 1.18, 0.62), smoothstep(0.54, 0.80, c.r * 0.6 + b.r * 0.4) * 0.75);
  // terre nue et boue, en plaques fondues (plus sombre et plus lisse au cœur)
  float terre = smoothstep(0.68, 0.90, b.a * 0.65 + a.a * 0.35 + (g.r - 0.5) * 0.10);
  float boue = smoothstep(0.86, 0.97, b.a * 0.65 + a.a * 0.35);
  vec3 cTerre = vec3(0.235, 0.170, 0.092) * (1.0 + (g.b - 0.5) * 0.7);
  // entre les bâtiments : pelouse entretenue, donc ni terre ni boue, ni plaques sèches, et un grain léger seulement
  float ville = texture2D(uSolVille, sp / ${(2 * VILLE.demi).toFixed(1)} + 0.5).r;
  terre *= 1.0 - ville;
  cHerbe = mix(cHerbe, base * (1.0 + (a.r - 0.5) * 0.18), ville);
  cHerbe = mix(cHerbe, mix(cTerre, vec3(0.115, 0.080, 0.045), boue), terre * 0.85);
  // forêt : litière d'aiguilles brunes et mousse
  vec3 cForet = base * (1.0 + (a.b - 0.5) * 0.6);
  cForet = mix(cForet, vec3(0.175, 0.112, 0.058) * (1.0 + (g.a - 0.5) * 0.5 + (a.r - 0.5) * 0.3), smoothstep(0.40, 0.74, b.b * 0.7 + a.g * 0.3) * 0.85);
  // roche calcaire : bancs, grain et fissures
  float banc = solLire(vec2(vSolPos.y * 3.0, sp.x * 0.25 + sp.y * 0.25), 11.0, 0.0).g;
  vec3 cRoche = mix(base, vec3(dot(base, vec3(0.333))) * 1.35 + 0.03, 0.5) * (1.0 + (banc - 0.5) * 0.5 + (g.r - 0.5) * 0.4 * (1.0 - loin) + (a.g - 0.5) * 0.3);
  cRoche *= 1.0 - 0.45 * (1.0 - smoothstep(0.015, 0.06, abs(a.b - 0.5))) * (1.0 - loin);

  vec3 matiere = cHerbe * herbe + cForet * foret + cRoche * roche + diffuseColor.rgb * eau;
  diffuseColor.rgb = matiere / max(herbe + foret + roche + eau, 0.001);

  // neige : tient sur le plat, moins sous les arbres et sur les pentes ; bord dentelé
  float tient = uSolNeige * 1.9 - pente * 2.6 - foret * 0.35 + (b.r - 0.5) * 0.9 + (a.r - 0.5) * 0.35;
  float neige = smoothstep(0.42, 0.62, tient) * (1.0 - eau) * step(0.001, uSolNeige);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.68, 0.72, 0.80) * (1.0 + (g.g - 0.5) * 0.16 + (b.g - 0.5) * 0.10), neige);
}`;

/** Ajoute les matières au matériau du sol. Idempotent. Le détail 2 m de Walter est mis à force nulle : nos touffes le remplacent. */
export function appliquer(material, { neige = 0, batiments = [] } = {}) {
  if (material.userData.solNu) return material.userData.solNu;
  const uniforms = { uSolBruit: { value: textureBruit() }, uSolNeige: { value: neige }, uSolVille: { value: textureVille(batiments) } };
  const avant = material.onBeforeCompile, cle = material.customProgramCacheKey;
  const cleAvant = cle ? cle.call(material) : "";
  material.onBeforeCompile = (shader, renderer) => {
    avant?.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 vSolPos;\nvarying vec3 vSolNor;\nvoid main() {")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n  vSolPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vSolNor = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `${TETE}\nvoid main() {`)
      .replace("#include <roughnessmap_fragment>", `${CORPS}\n#include <roughnessmap_fragment>`);
  };
  material.customProgramCacheKey = () => `${cleAvant}|${CLE}`;
  const detail = material.userData.groundDetail?.uniforms?.uGroundDetailP?.value;
  if (detail) detail.y = 0;
  material.needsUpdate = true;
  return (material.userData.solNu = { uniforms });
}

// --- module de jeu ---------------------------------------------------------------------------------------------------
let game = null, poignee = null, attente = 0, etat = { actif: false, neige: 0, raison: "en attente du sol" };
const borne = (v) => Math.max(0, Math.min(1, Number(v) || 0));

export function init(g) {
  game = g; poignee = null; attente = 0;
  const p = typeof location !== "undefined" ? new URLSearchParams(location.search) : new URLSearchParams();
  etat = { actif: false, neige: borne(p.get("neige")), raison: "en attente du sol" };
  if (p.get("sol") === "0") etat.raison = "désactivé (?sol=0)";
  else if (!g.terrain?.real) etat.raison = "carte sans relief IGN : rien à faire"; // Baie-Nova inchangée
  g.solNu = { getStats: () => ({ ...etat }), setNeige: (v) => { etat.neige = borne(v); if (poignee) poignee.uniforms.uSolNeige.value = etat.neige; } };
}

export function update(dt) {
  if (!game || poignee || etat.raison !== "en attente du sol") return;
  attente -= dt; if (attente > 0) return; attente = 0.25; // les morceaux de sol apparaissent au fil de la construction
  let sol = null;
  game.render?.scene?.traverse((o) => { if (!sol && o.isMesh && o.name.startsWith("terrain-chunk-")) sol = o; });
  if (!sol) return;
  poignee = appliquer(sol.material, { neige: etat.neige, batiments: game.terrain.real.batiments });
  etat.actif = true; etat.raison = "appliqué";
}

export function dispose() { if (game?.solNu) delete game.solNu; game = null; poignee = null; }
