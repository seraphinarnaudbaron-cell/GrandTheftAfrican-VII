// Emprises d'E5 qui mordaient sur la chaussée (#673, #776) : déplacements [dx, dz] en mètres, par indice dans villard-5m.bati.json.
// Source : li, branche villard-li, claude/reports/li/e5-corrections.json. Appliqués au RENDU et aux collisions, pas aux données.
// Translation après génération : mêmes sommets, mêmes tirages (forme, couleur, cheminée), le repeintre d'Ev garde ses repères.
export const DECALAGES = { 1220: [-0.16, -0.63], 1699: [-1.18, -0.23], 1705: [-0.02, 1.02], 1716: [-0.35, 0.02], 1768: [1.82, -0.53], 1770: [0.5, -0.26], 1800: [0.41, -0.08] };

/** Map emprise -> [dx, dz] pour les emprises réelles du terrain (vide hors Vercors). */
export function decalagesDe(t) {
  const liste = t?.real?.batiments, m = new Map();
  if (liste) for (const [i, d] of Object.entries(DECALAGES)) if (liste[i]) m.set(liste[i], d);
  return m;
}
