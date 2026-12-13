// Transition détaillé ↔ lointain « en damier » (Issue #165, remarque de la revue d5) : au lieu d'un changement brutal, les deux versions se
// recouvrent et un tramage ordonné 4 × 4 (Bayer) décide, pixel par pixel, laquelle est visible. Même technique que celle décrite en §4 de
// `claude/art/REFERENCES-GTA-V.md` (motif en damier), implémentée ici de zéro. PROTOTYPE : la formule est testée sous Node ; le rendu a été
// regardé dans Chromium en rendu logiciel, jamais sur GPU, et rien n'est branché (c'est à Fidel de décider où l'appliquer).
//
// Usage : const fade = makeDitherFade(); fade.applyDetailed(matDetaillé); fade.applyFar(matLointain); puis fade.set(lodFade(distance, {...})) chaque image.
// Un `makeDitherFade` = un uniforme partagé par les matériaux qui l'ont reçu : un par bloc si les blocs changent à des distances différentes.

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Seuil de tramage 4 × 4 en [0, 1) pour le pixel (x, y) : même formule que le GLSL injecté. */
export function bayer4(x, y) { return (BAYER4[(Math.floor(y) & 3) * 4 + (Math.floor(x) & 3)] + 0.5) / 16; }

/** 0 = détaillé seul, 1 = lointain seul, lissé entre `start` et `end` (mètres). */
export function lodFade(distance, { start, end }) {
  if (!(end > start)) throw new Error("lodFade : end doit dépasser start");
  const t = Math.min(1, Math.max(0, (distance - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

/** Le pixel (x, y) montre-t-il la version détaillée (`true`) ou la lointaine (`false`) pour ce `fade` ? Exactement l'un des deux. */
export function showsDetailed(fade, x, y) { return fade <= bayer4(x, y); }

const GLSL = `
float bayer4w(vec2 p) {
  int i = int(mod(p.x, 4.0)) + 4 * int(mod(p.y, 4.0));
  float v = 0.0;
  if (i == 0) v = 0.0; else if (i == 1) v = 8.0; else if (i == 2) v = 2.0; else if (i == 3) v = 10.0;
  else if (i == 4) v = 12.0; else if (i == 5) v = 4.0; else if (i == 6) v = 14.0; else if (i == 7) v = 6.0;
  else if (i == 8) v = 3.0; else if (i == 9) v = 11.0; else if (i == 10) v = 1.0; else if (i == 11) v = 9.0;
  else if (i == 12) v = 15.0; else if (i == 13) v = 7.0; else if (i == 14) v = 13.0; else v = 5.0;
  return (v + 0.5) / 16.0;
}
`;

export function makeDitherFade() {
  const uniform = { value: 0 };
  const patch = (material, keepDetailed) => {
    const prev = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      prev?.call(material, shader, renderer);
      shader.uniforms.uLodFade = uniform;
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", `uniform float uLodFade;\n${GLSL}\nvoid main() {\n  { float thr = bayer4w(gl_FragCoord.xy); if (${keepDetailed ? "uLodFade > thr" : "uLodFade <= thr"}) discard; }`);
    };
    material.customProgramCacheKey = () => (keepDetailed ? "lodfade-detailed" : "lodfade-far");
    material.needsUpdate = true;
    return material;
  };
  return {
    uniform,
    applyDetailed: (m) => patch(m, true),
    applyFar: (m) => patch(m, false),
    set: (f) => { uniform.value = Math.min(1, Math.max(0, f)); },
  };
}
