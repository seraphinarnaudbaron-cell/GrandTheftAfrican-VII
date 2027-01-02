// Toits MESURÉS (#603) : Et, assets/vercors-reference/et/toits.json (LiDAR HD IGN, Licence Ouverte). `id` = rang dans villard-5m.bati.json.
// `faitage_deg` : azimut du faîtage, 0 = nord (−z), 90 = est (+x). Vecteur du jeu (x, z) = (sin a, −cos a) (précisé par Et, #603).
// On n'utilise que les formes sûres : deux_pans, plat, quatre_pans à confiance >= 0,8 (Et : « à traiter avec prudence »).
// Le reste (incertain, complexe, un_pan, sans_donnee) garde le toit par défaut. La table est rangée par OBJET emprise : tout appelant
// d'`ajouterBatiment` (dont le repeintre d'Ev) obtient la même géométrie une fois les mesures chargées.
const table = new WeakMap();

export function definirMesures(emprises, mesures) {
  let n = 0;
  for (const m of mesures ?? []) {
    const b = emprises?.[m.id]; if (!b) continue;
    const pente = Math.min(50, Math.max(10, m.pente_deg || 30));
    if (m.forme === "plat") table.set(b, { forme: "plat", pente: 0 });
    else if (m.forme === "deux_pans" && m.faitage_deg != null) table.set(b, { forme: "pignon", pente, azimut: m.faitage_deg });
    else if (m.forme === "quatre_pans" && m.faitage_deg != null && +m.confiance >= 0.8) table.set(b, { forme: "croupe", pente, azimut: m.faitage_deg });
    else continue;
    n++;
  }
  return n;
}
export const mesureDe = (b) => table.get(b);

/** Rectangle englobant de l'emprise aligné sur un azimut (axe e = faîtage). Même format que `rectangleOriente`. */
export function rectangleSelonAzimut(pts, deg) {
  const a = (deg * Math.PI) / 180, ux = Math.sin(a), uz = -Math.cos(a);
  let e0 = Infinity, e1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, z] of pts) { const e = x * ux + z * uz, v = -x * uz + z * ux; e0 = Math.min(e0, e); e1 = Math.max(e1, e); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const ce = (e0 + e1) / 2, cv = (v0 + v1) / 2;
  return { cx: ce * ux - cv * uz, cz: ce * uz + cv * ux, ux, uz, hl: (e1 - e0) / 2, hw: (v1 - v0) / 2, aire: (e1 - e0) * (v1 - v0) };
}
