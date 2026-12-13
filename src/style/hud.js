// Jetons de lisibilité du HUD (D5, Urus), à l'attention de Kira : PROPOSITIONS, rien n'est branché dans `src/ui/hud.js`.
// Un texte posé sur un voile translucide se lit sur le pire fond du jeu : on mesure donc le contraste WCAG contre les
// fonds de référence ci-dessous (ciel clair, route, trottoir, nuit, ciel de fin de journée), voile appliqué.
// Limite : l'ombre portée (text-shadow) de Kira aide en vrai mais n'est pas modélisée ; ce sont des minimums sans elle.

import { contrastRatio, mix } from "./color.js";
import { GROUND } from "./palettes.js";

/** Fonds de référence derrière le HUD (0xRRGGBB) : les extrêmes de valeur de la ville. */
export const HUD_BACKDROPS = [0xc6d9ea, GROUND.asphalt, GROUND.sidewalk, 0x14203f, 0xe3cfae];

/** Seuils WCAG : texte courant 4,5 ; grand texte (≥ 24 px, ou ≥ 19 px gras) 3. */
export const HUD_MIN = { text: 4.5, large: 3 };

/** Contraste le plus faible d'un texte `fg` posé sur un voile { veil, alpha } au-dessus des fonds de référence. */
export function worstCaseContrast(fg, veil, alpha) {
  return Math.min(...HUD_BACKDROPS.map((bg) => contrastRatio(fg, mix(bg, veil, alpha))));
}

// Couples proposés. `size` = "large" (titres plein écran) ou "text". `now` = valeur actuelle de `hud.js` (pour comparer).
export const HUD_PAIRS = {
  wasted: { fg: 0xe0645a, veil: 0x140000, alpha: 0.85, size: "large", now: { alpha: 0.7 } },
  busted: { fg: 0x7fb0f0, veil: 0x000a1e, alpha: 0.7, size: "large", now: { alpha: 0.7 } },
  missionFailed: { fg: 0xef6a5c, veil: 0x190000, alpha: 0.8, size: "large", now: { fg: 0xd03a2f, alpha: 0.6 } },
  missionPassed: { fg: 0xe0b232, veil: 0x000000, alpha: 0.7, size: "large", now: { alpha: 0.35 } },
  subtitle: { fg: 0xffffff, veil: 0x000000, alpha: 0.75, size: "text", now: { alpha: 0.75 } },
};
