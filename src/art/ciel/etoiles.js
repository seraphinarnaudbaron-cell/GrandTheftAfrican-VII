// Données des étoiles : graine fixe (même ciel à chaque lancement). Aucune dépendance, aucune donnée externe.
export function alea(graine) {   // générateur mulberry32 (domaine public)
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function genererEtoiles({ graine = 2026, champ = 1100, voie = 2400, rayon = 1700 } = {}) {
  const r = alea(graine), n = champ + voie;
  const position = new Float32Array(n * 3), taille = new Float32Array(n), eclat = new Float32Array(n),
    phase = new Float32Array(n), teinte = new Float32Array(n * 3);
  const TEINTES = [[0.75, 0.83, 1], [1, 1, 1], [1, 0.93, 0.78], [1, 0.82, 0.65]];
  // Voie lactée : bande autour d'un grand cercle incliné (normale N, base U, V).
  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const N = norm([0.8, 0.45, -0.4]), U = norm([N[1], -N[0], 0]);
  const V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]];
  for (let i = 0; i < n; i++) {
    const bande = i >= champ;
    let d;
    if (bande) {
      const a = r() * Math.PI * 2, e = (r() + r() + r() - 1.5) * 0.17;
      d = norm([0, 1, 2].map((k) => U[k] * Math.cos(a) + V[k] * Math.sin(a) + N[k] * e));
      if (d[1] < 0) d = d.map((x) => -x);   // sous l'horizon : reportée de l'autre côté
    } else {
      const a = r() * Math.PI * 2, y = 0.02 + r() * 0.98, h = Math.sqrt(1 - y * y);
      d = [h * Math.cos(a), y, h * Math.sin(a)];
    }
    position.set(d.map((x) => x * rayon), i * 3);
    const m = r() ** (bande ? 8 : 4);        // beaucoup de faibles, peu de brillantes
    taille[i] = bande ? 1.6 + 1.8 * m : 1.9 + 3 * m;
    eclat[i] = bande ? 0.34 + 0.55 * m : 0.55 + 0.45 * m;
    phase[i] = r() * Math.PI * 2;
    teinte.set(TEINTES[Math.floor(r() * TEINTES.length)], i * 3);
  }
  return { n, position, taille, eclat, phase, teinte };
}
