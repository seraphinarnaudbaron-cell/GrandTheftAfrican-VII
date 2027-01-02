// Apparence de l'eau (Léa, #440) : morceaux de shader purs, testés sous Node. Vaguelettes (normale seulement) et reflet du ciel en vue rasante.
export const VERTEX_DECL = 'varying vec3 vEauP;\n';
export const VERTEX_CODE = 'vEauP = (modelMatrix * vec4(transformed, 1.0)).xyz;';
export const FRAGMENT_DECL = 'varying vec3 vEauP;\nuniform float uEauT;\nuniform vec3 uEauCiel;\nuniform float uEauCaus;\n';
export const FRAGMENT_CODE = `float eauA = vEauP.x * 1.7 + vEauP.z * 0.6 + uEauT * 1.6, eauB = vEauP.z * 2.3 - vEauP.x * 0.9 - uEauT * 2.1, eauC = (vEauP.x + vEauP.z) * 4.1 + uEauT * 3.0;
vec3 eauPente = vec3(0.07 * cos(eauA) - 0.05 * cos(eauB) + 0.03 * cos(eauC), 0.0, 0.03 * cos(eauA) + 0.08 * cos(eauB) + 0.03 * cos(eauC));
normal = normalize(normal + (viewMatrix * vec4(eauPente, 0.0)).xyz);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.022, 0.050, 0.036), 0.75); // fond sombre vert-brun d'un ruisseau de montagne (couleur linéaire), avant le reflet
float eauF = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
diffuseColor.rgb = mix(diffuseColor.rgb, uEauCiel, 0.28 * eauF);
// Caustiques (motif de Léa, aucun code repris) : réseau clair mouvant, effacé en vue rasante et au loin (pas de scintillement).
float eauC1 = sin(vEauP.x * 3.1 + uEauT * 1.3 + 1.5 * sin(vEauP.z * 2.2 - uEauT)), eauC2 = sin(vEauP.z * 3.4 - uEauT * 1.1 + 1.5 * sin(vEauP.x * 2.6 + uEauT * 0.7));
float eauCaus = pow(clamp(1.0 - 0.5 * abs(eauC1 + eauC2), 0.0, 1.0), 6.0) * (1.0 - eauF) * (1.0 - smoothstep(18.0, 55.0, length(vViewPosition)));
diffuseColor.rgb += vec3(0.07, 0.12, 0.09) * eauCaus * uEauCaus;`;

/** Ajoute vaguelettes et reflet à un shader MeshStandardMaterial. Renvoie false (shader intact) si un point d'accroche manque. */
export function patcher(shader, uniforms) {
  const v = shader.vertexShader, f = shader.fragmentShader;
  if (!v.includes('#include <begin_vertex>') || !f.includes('#include <normal_fragment_maps>')) return false;
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = VERTEX_DECL + v.replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX_CODE}`);
  shader.fragmentShader = FRAGMENT_DECL + f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAGMENT_CODE}`);
  return true;
}
