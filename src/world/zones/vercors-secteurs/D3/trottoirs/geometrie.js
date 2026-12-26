// Trottoirs du Vercors (Mia, secteur D3) : calcul pur, sans Three.js, testé sous Node (test/geometrie.test.mjs).
// Une bande de chaque côté des routes goudronnées, avec sa bordure, drapée sur le relief. Elle est interrompue partout où elle
// recouvrirait une autre chaussée (carrefours, ronds-points) ou un bâtiment. Données : IGN BD TOPO (Licence Ouverte 2.0).

export const SECTEURS = { D3: { x0: 0, x1: 400, z0: -400, z1: 0 } };
export const REGLAGES = { largeur: 1.4, jeu: 0.05, dessus: 0.1, pied: 0.04, pas: 1.5 };
const GOUDRON = new Set(['Route à 1 chaussée', 'Route à 2 chaussées']);
// Largeur de chaussée : `largeurJeu`, posée par le terrain d'Elsa (#515, terrain/vercors-profil.js) ; la même que le ruban dessiné.
export const demiLargeur = (r) => (r.largeurJeu ?? (r.largeur > 0 ? Math.min(r.largeur, 20) : 5)) / 2;

const distSeg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz; const t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0; return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); };
export const dansPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const proche = (pts, z, m) => pts.some(([x, y]) => x >= z.x0 - m && x <= z.x1 + m && y >= z.z0 - m && y <= z.z1 + m);
/** Distance au bord de chaussée le plus proche parmi `routes` (négative = sur une chaussée). */
export const ecartRoute = (x, z, routes) => { let m = Infinity; for (const r of routes) for (let i = 0; i + 1 < r.pts.length; i++) m = Math.min(m, distSeg(x, z, r.pts[i], r.pts[i + 1]) - demiLargeur(r)); return m; };

/** Points tous les `pas` mètres le long d'une polyligne, avec la tangente. Les sommets d'origine sont conservés. */
export function echantillonner(pts, pas) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az);
    if (!(l > 0)) continue;
    const n = Math.ceil(l / pas), tx = (bx - ax) / l, tz = (bz - az) / l;
    if (!out.length) out.push({ x: ax, z: az, tx, tz });
    else { const p = out[out.length - 1]; const mx = p.tx + tx, mz = p.tz + tz, m = Math.hypot(mx, mz) || 1; p.tx = mx / m; p.tz = mz / m; }   // bissectrice au sommet
    for (let k = 1; k <= n; k++) out.push({ x: ax + ((bx - ax) * k) / n, z: az + ((bz - az) * k) / n, tx, tz });
  }
  return out;
}

/**
 * Sommets d'une polyligne avec leur normale « en onglet » : `p + n·d` reste à `d` m des deux segments qui s'y joignent.
 * Sans cela, le bord intérieur d'un virage tombait sur la chaussée et les dalles du coude étaient écartées (trou signalé par Ji).
 */
export function onglets(pts) {
  const s = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.01);
  const n = s.slice(1).map((b, i) => { const dx = b[0] - s[i][0], dz = b[1] - s[i][1], l = Math.hypot(dx, dz); return [-dz / l, dx / l]; });
  return s.map((p, i) => {
    const a = n[Math.max(0, i - 1)], b = n[Math.min(n.length - 1, i)];
    const k = Math.max(0.5, 1 + (a?.[0] * b?.[0] + a?.[1] * b?.[1]));   // borné : un angle très aigu n'étire pas la dalle
    return { x: p[0], z: p[1], nx: a ? (a[0] + b[0]) / k : 0, nz: a ? (a[1] + b[1]) / k : 0 };
  });
}

/**
 * @returns {{positions:number[], bandes:Array<Array<[number,number]>>, stats:{rues:number, dalles:number, ecartees:number, longueur_m:number, triangles:number}}}
 * `positions` : triangles non indexés (xyz). `bandes` : les 4 coins au sol de chaque dalle gardée (pour les contrôles).
 */
export function construireTrottoirs({ routes, batiments = [], hauteur, zone = SECTEURS.D3, reglages = REGLAGES }) {
  const R = reglages;
  const voisines = routes.filter((r) => proche(r.pts, zone, 30));
  const bati = batiments.filter((b) => proche(b.pts, zone, 30));
  const rues = voisines.filter((r) => GOUDRON.has(r.nature) && !r.pont && r.urbain !== 0);   // pas de trottoir hors agglomération
  const positions = [], bandes = []; let ecartees = 0, longueur = 0;
  const dedans = ([x, z]) => x >= zone.x0 && x <= zone.x1 && z >= zone.z0 && z <= zone.z1;
  const libre = ([x, z]) => ecartRoute(x, z, voisines) >= R.jeu - 0.02 && !bati.some((b) => dansPoly(x, z, b.pts));
  const tri = (a, b, c) => positions.push(...a, ...b, ...c);
  const haut = (a, b, c) => ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])) >= 0 ? tri(a, b, c) : tri(a, c, b);   // face vers le ciel
  for (const r of rues) {
    const s = onglets(r.pts), d0 = demiLargeur(r) + R.jeu, d1 = d0 + R.largeur;
    for (const cote of [1, -1]) {
      const bord = (p, d) => [p.x + p.nx * d * cote, p.z + p.nz * d * cote];
      for (let j = 0; j + 1 < s.length; j++) {
        const A = s[j], B = s[j + 1], n = Math.ceil(Math.hypot(B.x - A.x, B.z - A.z) / R.pas);
        const [a0, a1, b0, b1] = [bord(A, d0), bord(A, d1), bord(B, d0), bord(B, d1)];
        // segment plus court que le recouvrement d'un virage serré : la bande se retournerait
        if ((b0[0] - a0[0]) * (B.x - A.x) + (b0[1] - a0[1]) * (B.z - A.z) <= 0) continue;
        const entre = (u, v, t) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
        for (let i = 0; i < n; i++) {
          const i0 = entre(a0, b0, i / n), i1 = entre(a0, b0, (i + 1) / n), e0 = entre(a1, b1, i / n), e1 = entre(a1, b1, (i + 1) / n);
        const coins = [i0, i1, e1, e0];
        if (!coins.every(dedans)) continue;
        const milieux = coins.map((p, k) => [(p[0] + coins[(k + 1) % 4][0]) / 2, (p[1] + coins[(k + 1) % 4][1]) / 2]);
        if (![...coins, ...milieux].every(libre)) { ecartees++; continue; }
        const v = ([x, z], lift) => [x, hauteur(x, z) + lift, z];
        const a = v(i0, R.dessus), b = v(i1, R.dessus), c = v(e1, R.dessus), d = v(e0, R.dessus);
        haut(a, b, c); haut(a, c, d);
        // bordure : face verticale côté chaussée, tournée vers la route
        const pa = v(i0, R.pied), pb = v(i1, R.pied);
        if (cote === 1) { tri(pa, a, b); tri(pa, b, pb); } else { tri(pa, b, a); tri(pa, pb, b); }
        bandes.push(coins);
        longueur += Math.hypot(i1[0] - i0[0], i1[1] - i0[1]);
        }
      }
    }
  }
  return { positions, bandes, stats: { rues: rues.length, dalles: bandes.length, ecartees, longueur_m: Math.round(longueur), triangles: positions.length / 9 } };
}
