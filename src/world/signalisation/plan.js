// Plan de signalisation (Ty) : calcul pur, sans Three.js ni navigateur. Lit le graphe routier (Elsa), ne le modifie jamais.
// Repère : (ux, uz) = direction depuis le carrefour le long de la branche ; la voiture qui ARRIVE roule dans le sens -u,
// sa droite est (uz, -ux) (même convention que les feux de src/render/world.js).

/** Carte entière du Vercors. */
export const CARTE = { minX: -1200, maxX: 1200.01, minZ: -1200, maxZ: 1200.01 };

/** Secteur D2 du Vercors (claude/vercors-secteurs.md). */
export const SECTEUR_D2 = { minX: 0, maxX: 400, minZ: -800, maxZ: -400 };

const dedans = (p, b) => p.x >= b.minX && p.x < b.maxX && p.z >= b.minZ && p.z < b.maxZ;
/** Poids d'une branche pour la priorité : importance BD TOPO (1 = la plus forte) puis largeur. */
const rang = (e) => ((e.type === "street" ? 1 : 2) * 1000) - (Number(e.bd?.importance) || 6) * 100 + e.width;

function branches(graph, node) {
  return node.edges.map((id) => {
    const edge = graph.edges[id], autre = graph.nodes[edge.a === node.id ? edge.b : edge.a];
    const dx = autre.x - node.x, dz = autre.z - node.z, l = Math.hypot(dx, dz) || 1;
    // sortante = on peut quitter le carrefour par cette branche ; entrante = on peut y arriver par elle
    const depuisIci = edge.a === node.id ? 1 : -1;
    return { edge, ux: dx / l, uz: dz / l, len: l, entrante: !edge.oneway || edge.oneway === -depuisIci, sortante: !edge.oneway || edge.oneway === depuisIci };
  });
}

/** Un point est libre s'il n'est sur aucune chaussée (nearestEdge ne rend que la plus proche en axe : suffisant ici). */
function horsChaussee(graph, x, z) {
  const n = graph.nearestEdge?.(x, z);
  return !n || n.distance >= n.edge.width / 2 + 0.2;
}

/**
 * @param graph getRoadGraph() : { nodes, edges, nearestEdge? }
 * @returns {{ panneaux: Array<{type:"stop"|"cedez"|"interdit"|"sensunique", x:number, z:number, angle:number, noeud:number}>,
 *             passages: Array<{x:number, z:number, ux:number, uz:number, largeur:number, longueur:number, noeud:number}>, carrefours: number }}
 */
// Lieux vus sur des photos (images/travail_indien/) : ni passage piéton, ni stop, ni marquage sur l'impasse de Meillarot.
export const SANS_SIGNALISATION = [{ x: 193.9, z: -413.1, r: 32 }, { x: 214, z: -448, r: 34 }];
const vuSansRien = (p) => SANS_SIGNALISATION.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < c.r);

export function planSignalisation(graph, zone = SECTEUR_D2, batiments = []) {
  const panneaux = [], passages = [], lignes = [];
  let carrefours = 0;
  for (const node of graph.nodes) {
    if (node.edges.length < 3 || !dedans(node, zone)) continue;
    carrefours++;
    const br = branches(graph, node);
    const demi = Math.max(...br.map((b) => b.edge.width)) / 2;
    const fort = Math.max(...br.map((b) => rang(b.edge)));
    // Route prioritaire : les deux branches les plus fortes (à rang égal, la paire la plus alignée).
    let paire = null, score = -Infinity;
    for (let i = 0; i < br.length; i++) for (let j = i + 1; j < br.length; j++) {
      const s = rang(br[i].edge) + rang(br[j].edge) - (br[i].ux * br[j].ux + br[i].uz * br[j].uz) * 50;
      if (s > score) { score = s; paire = [br[i], br[j]]; }
    }
    const poser = (type, b, d, cote = 1) => {
      const k = cote * (b.edge.width / 2 + 0.8);
      const x = node.x + b.ux * d + b.uz * k, z = node.z + b.uz * d - b.ux * k;
      if (horsChaussee(graph, x, z)) panneaux.push({ type, x, z, angle: Math.atan2(b.ux, b.uz), noeud: node.id });
    };
    for (const b of br) {
      const d = demi + 3;
      if (b.entrante && !paire.includes(b) && !node.signal) {
        const type = rang(b.edge) < fort - 150 ? "stop" : "cedez";
        poser(type, b, Math.min(demi + 5, b.len * 0.8));
        // Ligne en travers de la voie d'arrivée (toute la chaussée en sens unique), juste avant le passage.
        const d0 = demi + 5;
        if (b.len >= d0 + 1) {
          const moitie = b.edge.width / 2 - 0.15, o = b.edge.oneway ? -moitie : 0.1;
          lignes.push(...trait(node, b, d0, o, moitie, type === "stop" ? [0.5, 0] : [0.5, 0.5]));
        }
      }
      // Vus par la voiture qui s'engage depuis le carrefour (elle roule vers +u, sa droite est de l'autre côté).
      if (b.edge.oneway && !b.sortante) poser("interdit", b, Math.min(d + 3, b.len * 0.8), -1);
      if (b.edge.oneway && !b.entrante) poser("sensunique", b, Math.min(d + 3, b.len * 0.8), -1);
      if (b.edge.type === "street" && b.len >= demi + 7) {
        const px = node.x + b.ux * d, pz = node.z + b.uz * d;
        // Carrefours proches ou branches serrées : pas deux passages l'un sur l'autre.
        if (!passages.some((q) => Math.hypot(q.x - px, q.z - pz) < 4)) passages.push({ x: px, z: pz, ux: b.ux, uz: b.uz, largeur: b.edge.width, longueur: 3, noeud: node.id });
      }
    }
  }
  // Ces deux panneaux regardent le carrefour, pas la voiture qui arrive par la branche : on les retourne.
  for (const p of panneaux) if (p.type === "interdit" || p.type === "sensunique") p.angle += Math.PI;
  // Ligne centrale pointillée (3 m peints, 4 m vides) sur les chaussées à double sens assez larges, hors abords des carrefours.
  for (const e of graph.edges) {
    const a = graph.nodes[e.a], c = graph.nodes[e.b];
    if (e.oneway || e.width < 5 || e.bd?.voies === 1 || (e.bd?.voies !== 2 && e.width < 6) || !(dedans(a, zone) || dedans(c, zone))) continue;
    const l = Math.hypot(c.x - a.x, c.z - a.z), ux = (c.x - a.x) / l, uz = (c.z - a.z) / l;
    const marge = (n) => (n.edges.length >= 3 ? Math.max(...n.edges.map((i) => graph.edges[i].width)) / 2 + 6 : 0);
    for (let d = marge(a) + 1; d + 3 <= l - marge(c); d += 7) lignes.push(rectangle(a.x, a.z, ux, uz, d, d + 3, -0.07, 0.07));
  }
  // Limitation : à la sortie de chaque nœud où se rencontrent rues et routes. Valeur = vitesse de la circulation DU JEU, arrondie à 10 km/h.
  for (const node of graph.nodes) {
    if (node.edges.length < 2 || !dedans(node, zone)) continue;
    const br = branches(graph, node);
    if (new Set(br.map((b) => b.edge.type)).size < 2) continue;
    const demi = node.edges.length >= 3 ? Math.max(...br.map((b) => b.edge.width)) / 2 : 0;
    for (const b of br) {
      // Pas de limitation sur un chemin empierré (relecture de le).
      if (!b.sortante || !(b.edge.speed > 0) || /empierr/i.test(b.edge.bd?.nature ?? "")) continue;
      const d = Math.min(demi ? demi + 10 : 3, b.len * 0.9), k = -(b.edge.width / 2 + 0.8);
      const x = node.x + b.ux * d + b.uz * k, z = node.z + b.uz * d - b.ux * k;
      if (horsChaussee(graph, x, z)) panneaux.push({ type: "vitesse", valeur: Math.round((b.edge.speed * 3.6) / 10) * 10, x, z, angle: Math.atan2(b.ux, b.uz) + Math.PI, noeud: node.id });
    }
  }
  // Aucun mât dans un bâtiment (emprises BD TOPO : { pts: [[x, z], …] }).
  const libres = panneaux.filter((p) => !batiments.some((b) => dansPolygone(p.x, p.z, b.pts)));
  // Pas de passage piéton en pleine campagne : un bâtiment à 30 m au plus (quand les bâtiments sont connus).
  const centres = batiments.map((b) => [b.pts.reduce((t, p) => t + p[0], 0) / b.pts.length, b.pts.reduce((t, p) => t + p[1], 0) / b.pts.length]);
  const habite = (q) => !centres.length || centres.some(([x, z]) => Math.hypot(x - q.x, z - q.z) <= 30);
  return { panneaux: libres.filter((p) => !vuSansRien(p)), passages: passages.filter((p) => !vuSansRien(p) && habite(p)), lignes: lignes.filter((l) => !vuSansRien(l[0])), carrefours };
}

function dansPolygone(x, z, pts) {
  let dedansPoly = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) dedansPoly = !dedansPoly;
  }
  return dedansPoly;
}

/** Rectangle au sol le long de (ux, uz), de d0 à d1, entre les décalages latéraux o0 et o1 (positifs = vers (uz, -ux)). */
function rectangle(x, z, ux, uz, d0, d1, o0, o1) {
  const c = (d, o) => ({ x: x + ux * d + uz * o, z: z + uz * d - ux * o });
  return [c(d0, o0), c(d0, o1), c(d1, o1), c(d1, o0)];
}
/** Ligne transversale de 0,3 m, continue (stop) ou en tirets [plein, vide] (cédez). */
function trait(node, b, d, o0, o1, [plein, vide]) {
  const r = [], pas = vide ? plein + vide : o1 - o0;
  for (let o = o0; o < o1 - 0.05; o += pas) r.push(rectangle(node.x, node.z, b.ux, b.uz, d, d + 0.3, o, Math.min(o1, o + (vide ? plein : pas))));
  return r;
}

/** Bandes blanches d'un passage : rectangles [4 coins {x,z}] de 0,5 m de large, parallèles à la route. */
export function bandesPassage(p) {
  const wx = p.uz, wz = -p.ux, n = Math.max(1, Math.floor((p.largeur - 0.5) / 1)), debut = -(n - 1) / 2;
  return Array.from({ length: n }, (_, k) => {
    const o = debut + k, coin = (s, t) => ({ x: p.x + p.ux * s * p.longueur / 2 + wx * (o + t * 0.25), z: p.z + p.uz * s * p.longueur / 2 + wz * (o + t * 0.25) });
    return [coin(-1, -1), coin(-1, 1), coin(1, 1), coin(1, -1)];
  });
}
