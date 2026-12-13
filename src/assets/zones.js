// Validateur et chargeur de fichiers de placement de zone (Issue #243, chef 2026-12-10). Logique pure, sans Three.js.
//
// Un fichier de placement (Ben, Aristide) est une liste d'entrées { asset, x, z, ry, echelle, note } ; `y` n'est jamais écrit,
// il se lit sur le terrain (`getHeightAt`). Ce module dit, pour chaque entrée, si on peut la poser et sinon pourquoi.
// Il ne duplique AUCUNE logique de terrain : tout passe par les requêtes que le terrain d'Elsa expose déjà, injectées
// dans `terrain` (le vrai `createTerrain()` ou `src/world/terrain/index.js`, ou un faux en test) :
//   isInsideMap, getZoneAt, getHeightAt, getNormalAt, isWater, isRestricted / restrictedZones, getRoadGraph().
//
// Le schéma et la forme du résultat sont ceux de Fidel (`validateLayout` de la ville, `{ ok, violations, warnings, stats }`),
// pour qu'un même outil lise les deux. Chaque violation : { index, asset, reason, ... } ; `problems` les redit en phrases.
//
//   validateLayout(layout, { catalogue, terrain, ...options }) -> { ok, violations, warnings, problems, accepted, stats }
//   loadZone(path, { catalogue, terrain, fetchFn, readFile, ... }) -> { layout, entries, result }   (async)
//
// Les valeurs par défaut sont les limites de Ben (`claude/reports/ben/candidat-lot-A-B.json`, champ `limites`).

export const DEFAULTS = Object.freeze({
  minNormalY: 0.93,        // pente maximale : composante verticale de la normale (≈ 21°)
  roadMargin: 5,           // m entre l'objet et le bord de la chaussée (0 = on tolère les trottoirs : cas de la ville)
  waterMargin: 12,         // m entre l'objet et l'eau (mer, lac, rivière)
  restrictedMargin: 25,    // m autour d'une zone interdite (base militaire)
  minSpacing: 5,           // m entre deux entrées (centre à centre)
  maxEntries: 3000,        // avertissement : même plafond que Fidel pour la ville
  maxTriangles: 150000,    // avertissement : budget de Boris (catalogue.triangles × exemplaires)
  scaleRange: [0.1, 10],   // plage d'échelle acceptée
  forbiddenZones: ["sea", "lake", "river", "military"], // zones où rien ne se pose
  maxPerZone: {},          // { zone: nombre } : plafond d'entrées par zone du terrain (rien par défaut)
});

/** Noms d'assets de référence (décision D2 du 2026-12-11, ceux du code de Xavier : `PROP_KINDS` de `src/art/props/index.js`). */
export const REFERENCE_ASSETS = Object.freeze(["palm", "bus_shelter", "tree_broadleaf", "tree_conifer", "rock", "rock_granite", "rock_sandstone", "rock_basalt"]);
/** Proposition de Ben (2026-12-12, arbitraire, à contester) ; pas appliquée par défaut : à passer dans `maxPerZone`. */
export const SUGGESTED_MAX_PER_ZONE = Object.freeze({ countryside: 600, hills: 150, mountain: 150, desert: 150, beach: 80 });

const SAMPLES = 8; // directions testées pour les marges d'eau

const isNum = Number.isFinite;

/** Catalogue accepté : tableau d'ids, Set, ou objet { id: { triangles?, r?, zones? } } ; renvoie une Map id -> fiche. */
export function normalizeCatalogue(catalogue) {
  const m = new Map();
  if (!catalogue) return m;
  if (catalogue instanceof Map) { for (const [k, v] of catalogue) m.set(k, v && typeof v === "object" ? v : {}); return m; }
  if (catalogue instanceof Set || Array.isArray(catalogue)) {
    for (const v of catalogue) {
      if (typeof v === "string") m.set(v, {});
      else if (v && typeof v.id === "string") m.set(v.id, v);
    }
    return m;
  }
  if (typeof catalogue === "object") for (const [k, v] of Object.entries(catalogue)) m.set(k, v && typeof v === "object" ? v : {});
  return m;
}

/** Index à cases des arêtes de route : `nearest(x, z, r)` rend la plus petite distance « bord de chaussée » dans le rayon r (ou Infinity). */
function roadIndex(graph, cell = 64) {
  const segs = [];
  for (const e of graph?.edges ?? []) {
    const a = e.ax !== undefined ? { x: e.ax, z: e.az } : graph.nodes?.[e.a];
    const b = e.bx !== undefined ? { x: e.bx, z: e.bz } : graph.nodes?.[e.b];
    if (!a || !b || ![a.x, a.z, b.x, b.z].every(isNum)) continue;
    segs.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, half: (e.width ?? 0) / 2 });
  }
  const grid = new Map();
  const k = (i, j) => `${i},${j}`;
  segs.forEach((s, n) => {
    const pad = s.half;
    for (let i = Math.floor((Math.min(s.ax, s.bx) - pad) / cell); i <= Math.floor((Math.max(s.ax, s.bx) + pad) / cell); i++) {
      for (let j = Math.floor((Math.min(s.az, s.bz) - pad) / cell); j <= Math.floor((Math.max(s.az, s.bz) + pad) / cell); j++) {
        const key = k(i, j);
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(n);
      }
    }
  });
  const distSeg = (s, x, z) => {
    const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / l2));
    return Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t));
  };
  return {
    count: segs.length,
    /** Distance minimale au bord de chaussée (≥ 0) des routes situées à moins de `reach` m ; Infinity si aucune. */
    edgeDistance(x, z, reach) {
      let best = Infinity;
      const seen = new Set();
      for (let i = Math.floor((x - reach) / cell); i <= Math.floor((x + reach) / cell); i++) {
        for (let j = Math.floor((z - reach) / cell); j <= Math.floor((z + reach) / cell); j++) {
          for (const n of grid.get(k(i, j)) ?? []) {
            if (seen.has(n)) continue;
            seen.add(n);
            const d = Math.max(0, distSeg(segs[n], x, z) - segs[n].half);
            if (d < best) best = d;
          }
        }
      }
      return best;
    },
  };
}

function restrictedBoxes(terrain) {
  const zones = Array.isArray(terrain.restrictedZones) ? terrain.restrictedZones : [];
  return zones.filter((r) => [r.minX, r.maxX, r.minZ, r.maxZ].every(isNum));
}

/**
 * Valide un fichier de placement.
 * Options par asset : la fiche du catalogue peut porter `minNormalY`, `minSpacing`, `roadMargin`, `waterMargin` (ils remplacent les
 * valeurs globales pour cet asset ; entre deux assets l'espacement exigé est le plus grand des deux).
 * `isUrban(x, z)` (ex. `(x, z) => game.city.zoneOf(x, z).zone !== "outside"`) : les entrées urbaines ne subissent pas la distance à la route
 * ni la pente ; elles sont listées dans `delegated` (et pas dans `accepted`) pour être confiées à `game.city.validateLayout`.
 * @param {Array|{entrees:Array}|{entries:Array}} layout  liste d'entrées, ou objet qui la contient (`entrees` chez Ben)
 * @param {object} ctx
 * @param {Array|Set|Map|object} ctx.catalogue  ids d'assets connus (voir `normalizeCatalogue`) ; absent = on ne vérifie pas les ids
 * @param {object} ctx.terrain  requêtes du terrain (voir en-tête) ; absent = seul le schéma est vérifié
 * @returns {{ ok: boolean, violations: object[], warnings: object[], problems: string[], accepted: number[], delegated: number[], stats: object }}
 */
export function validateLayout(layout, { catalogue, terrain, ...options } = {}) {
  const o = { ...DEFAULTS, ...options };
  const isUrban = typeof options.isUrban === "function" ? options.isUrban : null;
  const violations = [], warnings = [];
  const entries = Array.isArray(layout) ? layout : Array.isArray(layout?.entrees) ? layout.entrees : Array.isArray(layout?.entries) ? layout.entries : null;
  if (!entries) {
    violations.push({ index: -1, reason: "fichier-invalide", detail: "le fichier doit être une liste d'entrées (ou un objet avec « entrees »)" });
    return finish([], violations, warnings, [], [], {}, 0, 0, o);
  }
  const cat = normalizeCatalogue(catalogue);
  const checkCatalogue = cat.size > 0;
  const maxRoadMargin = Math.max(o.roadMargin, ...[...cat.values()].map((f) => f.roadMargin ?? 0));
  const roads = terrain && typeof terrain.getRoadGraph === "function" && maxRoadMargin > 0 ? roadIndex(terrain.getRoadGraph()) : null;
  const boxes = terrain ? restrictedBoxes(terrain) : [];
  const forbidden = new Set(o.forbiddenZones);

  const byAsset = {}, byZone = {}, accepted = [], delegated = [];
  const cells = new Map(); // espacement : cases de la plus grande distance exigée
  const cs = Math.max(1, o.minSpacing, ...[...cat.values()].map((f) => f.minSpacing ?? 0));
  let tris = 0, unknownTriangles = 0;

  entries.forEach((e, index) => {
    const n0 = violations.length;
    const bad = (reason, extra = {}) => violations.push({ index, asset: e?.asset, reason, ...extra });
    if (!e || typeof e !== "object") return bad("entree-invalide");
    if (typeof e.asset !== "string" || !e.asset) return bad("asset-manquant");
    if (!isNum(e.x) || !isNum(e.z)) return bad("coordonnees-invalides", { x: e.x, z: e.z });
    if (e.ry !== undefined && !isNum(e.ry)) bad("ry-invalide", { ry: e.ry });
    if (e.echelle !== undefined && !(isNum(e.echelle) && e.echelle >= o.scaleRange[0] && e.echelle <= o.scaleRange[1])) bad("echelle-invalide", { echelle: e.echelle });
    if (e.note !== undefined && typeof e.note !== "string") bad("note-invalide");
    if (e.y !== undefined) warnings.push({ index, asset: e.asset, reason: "y-ignore", detail: "y est lu sur le terrain, la valeur du fichier est ignorée" });
    byAsset[e.asset] = (byAsset[e.asset] ?? 0) + 1;
    const fiche = cat.get(e.asset);
    if (checkCatalogue && !fiche) bad("asset-inconnu", { detail: `« ${e.asset} » n'est pas dans le catalogue` });
    if (fiche && Number.isFinite(fiche.triangles)) tris += fiche.triangles; else unknownTriangles++;
    if (violations.length > n0) return; // schéma ou catalogue faux : inutile d'interroger le terrain

    const { x, z } = e;
    const urban = isUrban ? !!isUrban(x, z) : false;
    const spacing = fiche?.minSpacing ?? o.minSpacing, minNy = fiche?.minNormalY ?? o.minNormalY;
    const roadM = fiche?.roadMargin ?? o.roadMargin, waterM = fiche?.waterMargin ?? o.waterMargin;
    // Espacement (aussi entre deux entrées déjà acceptées ou non : un doublon est une faute du fichier).
    const ci = Math.floor(x / cs), cj = Math.floor(z / cs);
    let clash = null;
    const reach = Math.ceil(Math.max(spacing, cs) / cs);
    for (let i = ci - reach; i <= ci + reach && !clash; i++) for (let j = cj - reach; j <= cj + reach && !clash; j++) {
      for (const p of cells.get(`${i},${j}`) ?? []) if (Math.hypot(p.x - x, p.z - z) < Math.max(spacing, p.spacing)) { clash = p; break; }
    }
    if (clash) bad("trop-proche", { with: `entrée ${clash.index}`, x, z });
    const ck = `${ci},${cj}`;
    if (!cells.has(ck)) cells.set(ck, []);
    cells.get(ck).push({ x, z, index, spacing });

    if (terrain) {
      if (typeof terrain.isInsideMap === "function" && !terrain.isInsideMap(x, z)) { bad("hors-carte", { x, z }); return; }
      const zone = typeof terrain.getZoneAt === "function" ? terrain.getZoneAt(x, z) : null;
      if (zone) {
        byZone[zone] = (byZone[zone] ?? 0) + 1;
        if (forbidden.has(zone)) { bad("zone-interdite", { zone, x, z }); return; }
        if (fiche?.zones && !fiche.zones.includes(zone)) bad("zone-non-prevue", { zone, detail: `l'asset n'est prévu que pour ${fiche.zones.join(", ")}` });
      }
      if (typeof terrain.isWater === "function") {
        if (terrain.isWater(x, z)) { bad("eau", { x, z }); return; }
        if (waterM > 0) {
          for (let k = 0; k < SAMPLES; k++) {
            const a = (k / SAMPLES) * Math.PI * 2;
            if (terrain.isWater(x + Math.cos(a) * waterM, z + Math.sin(a) * waterM)) { bad("trop-pres-de-l-eau", { margin: waterM, x, z }); break; }
          }
        }
      }
      for (const r of boxes) {
        const m = o.restrictedMargin;
        if (x >= r.minX - m && x <= r.maxX + m && z >= r.minZ - m && z <= r.maxZ + m) { bad("zone-restreinte", { zone: r.id ?? r.name, x, z }); break; }
      }
      if (!boxes.length && typeof terrain.isRestricted === "function" && terrain.isRestricted(x, z)) bad("zone-restreinte", { x, z });
      if (roads && !urban && roadM > 0) {
        const d = roads.edgeDistance(x, z, roadM + 1);
        if (d < roadM) bad("trop-pres-de-la-route", { distance: Math.round(d * 10) / 10, margin: roadM, x, z });
      }
      if (typeof terrain.getNormalAt === "function" && !urban) {
        const n = terrain.getNormalAt(x, z);
        if (n && isNum(n.y) && n.y < minNy) bad("pente", { normalY: Math.round(n.y * 1000) / 1000, min: minNy, x, z });
      }
    }
    if (violations.length === n0) (urban ? delegated : accepted).push(index);
  });

  for (const [zone, max] of Object.entries(o.maxPerZone)) {
    if ((byZone[zone] ?? 0) > max) violations.push({ index: -1, reason: "densite-zone", zone, detail: `${byZone[zone]} entrées en zone « ${zone} », maximum ${max}` });
  }
  if (entries.length > o.maxEntries) warnings.push({ reason: "budget-instances", detail: `${entries.length} > ${o.maxEntries}` });
  if (tris > o.maxTriangles) warnings.push({ reason: "budget-triangles", detail: `${tris} > ${o.maxTriangles}` });
  return finish(entries, violations, warnings, accepted, delegated, byAsset, tris, unknownTriangles, o, byZone);
}

function describe(v) {
  const where = v.index >= 0 ? `entrée ${v.index}${v.asset ? ` (${v.asset})` : ""}` : "fichier";
  const msg = {
    "fichier-invalide": "le fichier n'est pas une liste d'entrées",
    "entree-invalide": "l'entrée n'est pas un objet",
    "asset-manquant": "champ « asset » manquant",
    "coordonnees-invalides": "x et z doivent être des nombres",
    "ry-invalide": "ry doit être un nombre",
    "echelle-invalide": "echelle hors de la plage acceptée",
    "note-invalide": "note doit être un texte",
    "asset-inconnu": "asset absent du catalogue",
    "trop-proche": "trop proche d'une autre entrée",
    "hors-carte": "hors de la carte",
    "zone-interdite": "zone où rien ne se pose",
    "zone-non-prevue": "zone non prévue pour cet asset",
    "eau": "dans l'eau",
    "trop-pres-de-l-eau": "trop près de l'eau",
    "zone-restreinte": "dans ou trop près d'une zone interdite",
    "trop-pres-de-la-route": "trop près de la route",
    "pente": "pente trop forte",
    "densite-zone": "trop d'entrées dans la zone",
  }[v.reason] ?? v.reason;
  const bits = [];
  if (v.zone) bits.push(`zone ${v.zone}`);
  if (v.with) bits.push(v.with);
  if (v.detail && v.reason !== "asset-inconnu") bits.push(v.detail);
  if (v.x !== undefined && isNum(v.x) && isNum(v.z)) bits.push(`(${v.x}, ${v.z})`);
  return `${where} : ${msg}${bits.length ? ` — ${bits.join(", ")}` : ""}`;
}

function finish(entries, violations, warnings, accepted, delegated, byAsset, triangles, unknownTriangles, o, byZone = {}) {
  return {
    ok: violations.length === 0,
    violations, warnings,
    problems: violations.map(describe),
    accepted, delegated,
    stats: { total: entries.length, accepted: accepted.length, delegated: delegated.length, byAsset, byZone, triangles, unknownTriangles },
  };
}

/**
 * Charge un fichier de zone (JSON) puis le valide. Ne lève jamais pour un fichier absent ou illisible : `layout` vaut null
 * et `result.violations` le dit (repli voulu par Elsa : fichier absent = rien de posé, aucune erreur dans le jeu).
 * `fetchFn` (navigateur, par défaut `fetch`) ou `readFile(path) -> texte` (Node) ; sans `terrain`/`catalogue` seul le schéma est vérifié.
 * @returns {Promise<{ path: string, layout: any, entries: object[], accepted: object[], result: object }>}
 */
export async function loadZone(path, { fetchFn, readFile, catalogue, terrain, ...options } = {}) {
  let text = null, failure = null;
  try {
    if (readFile) text = await readFile(path);
    else {
      const f = fetchFn ?? (typeof fetch === "function" ? fetch : null);
      if (!f) throw new Error("ni fetch ni readFile disponible");
      const res = await f(path);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      text = await res.text();
    }
  } catch (e) { failure = `${path} : ${e.message ?? e}`; }
  let layout = null;
  if (failure === null) {
    try { layout = JSON.parse(text); } catch (e) { failure = `${path} : JSON invalide (${String(e.message).split("\n")[0]})`; }
  }
  if (failure !== null) {
    const result = finish([], [{ index: -1, reason: "fichier-illisible", detail: failure }], [], [], [], {}, 0, 0, DEFAULTS);
    result.problems = [`fichier : ${failure}`];
    return { path, layout: null, entries: [], accepted: [], delegated: [], result };
  }
  const result = validateLayout(layout, { catalogue, terrain, ...options });
  const entries = Array.isArray(layout) ? layout : layout.entrees ?? layout.entries ?? [];
  return { path, layout, entries, accepted: result.accepted.map((i) => entries[i]), delegated: result.delegated.map((i) => entries[i]), result };
}
