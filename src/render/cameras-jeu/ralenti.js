// Effet d'écran du ralenti (logique pure) : couleurs atténuées et bords assombris quand une capacité spéciale ralentit le jeu.
// Passe par render.setScreenEffects (effet instantané). Les réglages d'origine sont lus puis remis.

export const SLOWMO_FX = { saturation: 0.6, vignette: 0.65 };

/** `read()` rend { saturation, vignette } courants (ou null sans post-traitement) ; `write(fx)` les applique. */
export function createSlowmo(read, write) {
  let active = false, slow = false, wet = false, applied = false, base = null;
  const sync = () => {
    const want = active && slow;
    if (wet || want === applied) return;   // sous l'eau, le rendu a la main sur ces réglages
    if (want) { const now = read(); if (!now) return; base = now; write(SLOWMO_FX); }
    else write(base);
    applied = want;
  };
  return {
    special(on) { active = !!on; sync(); },
    scale(target) { slow = target < 1; sync(); },
    underwater(on) {
      wet = !!on;
      if (wet) return;
      // En sortant, le rendu a remis les réglages d'avant la plongée, qui pouvaient être ceux du ralenti : on rétablit.
      if (base) { applied = active && slow; write(applied ? SLOWMO_FX : base); }
      sync();
    },
    dispose() { active = false; wet = false; sync(); },
  };
}
