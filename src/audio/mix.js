// Audio (Leo) : logique PURE, sans Web Audio ni DOM. Tourne sous Node (tests).
// Elle transforme l'état du jeu (véhicules, joueur, zone) en paramètres sonores.
// Repère de Dante/Cleo : devant = (sin h, cos h), droite = (-cos h, sin h).

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ---------- Profils de moteur par famille de véhicules (issue #254) ----------
// Tout est de la donnée : un type de Dante (clé de src/vehicles/data/vehicles.js) pointe vers une famille.
//   cylinders, pitch : fréquence de tir = tr/min / 60 x cylindres / 2 x pitch (grave = gros moteur)
//   wave             : forme d'onde de base (sawtooth = riche, square = creux et rauque comme un diesel, triangle = doux)
//   cutoffBase/Span  : brillance du moteur au ralenti / à plein régime (Hz)
//   sub              : poids de la 2e harmonique (corps du son)        level : volume relatif
//   rumble           : creux d'amplitude à la cadence de tir (diesel qui claque, V8 qui galope), fort au ralenti
//   whine            : sifflement de turbo/compresseur (monte avec le régime)     roar : souffle d'admission (bruit filtré)
//   horn             : klaxon {f1, f2, wave, cutoff} propre à la famille
export const ENGINE_PROFILES = {
  citadine: { cylinders: 4, pitch: 1.0,  wave: "sawtooth", cutoffBase: 700, cutoffSpan: 3000, sub: 0.35, level: 1.0,  rumble: 0.08, whine: 0,    roar: 0.04, horn: { f1: 500, f2: 625, wave: "square",   cutoff: 2500 } },
  sportive: { cylinders: 8, pitch: 1.0,  wave: "sawtooth", cutoffBase: 900, cutoffSpan: 4200, sub: 0.30, level: 1.15, rumble: 0.25, whine: 0.04, roar: 0.12, horn: { f1: 435, f2: 540, wave: "sawtooth", cutoff: 3000 } },
  berline:  { cylinders: 6, pitch: 1.0,  wave: "sawtooth", cutoffBase: 450, cutoffSpan: 2000, sub: 0.50, level: 1.0,  rumble: 0.12, whine: 0,    roar: 0.06, horn: { f1: 370, f2: 460, wave: "square",   cutoff: 1800 } },
  luxe:     { cylinders: 12, pitch: 0.8, wave: "sawtooth", cutoffBase: 400, cutoffSpan: 1600, sub: 0.45, level: 0.85, rumble: 0,    whine: 0.02, roar: 0.03, horn: { f1: 340, f2: 430, wave: "square",   cutoff: 1500 } },
  police:   { cylinders: 8, pitch: 0.85, wave: "sawtooth", cutoffBase: 500, cutoffSpan: 2400, sub: 0.50, level: 1.1,  rumble: 0.20, whine: 0,    roar: 0.08, horn: { f1: 400, f2: 500, wave: "square",   cutoff: 2000 } },
  suv:      { cylinders: 6, pitch: 0.85, wave: "sawtooth", cutoffBase: 400, cutoffSpan: 1800, sub: 0.55, level: 1.15, rumble: 0.20, whine: 0,    roar: 0.08, horn: { f1: 330, f2: 415, wave: "square",   cutoff: 1700 } },
  utilitaire: { cylinders: 4, pitch: 0.75, wave: "square", cutoffBase: 500, cutoffSpan: 1500, sub: 0.40, level: 1.1,  rumble: 0.45, whine: 0,    roar: 0.06, horn: { f1: 300, f2: 380, wave: "square",   cutoff: 1500 } },
  camion:   { cylinders: 6, pitch: 0.6,  wave: "square",   cutoffBase: 300, cutoffSpan: 1100, sub: 0.45, level: 1.3,  rumble: 0.50, whine: 0,    roar: 0.10, horn: { f1: 165, f2: 208, wave: "sawtooth", cutoff: 1200 } },
  bus:      { cylinders: 6, pitch: 0.65, wave: "square",   cutoffBase: 280, cutoffSpan: 900,  sub: 0.45, level: 1.25, rumble: 0.55, whine: 0.03, roar: 0.12, horn: { f1: 220, f2: 277, wave: "sawtooth", cutoff: 1100 } },
  blinde:   { cylinders: 8, pitch: 0.55, wave: "sawtooth", cutoffBase: 350, cutoffSpan: 1400, sub: 0.40, level: 1.3,  rumble: 0.35, whine: 0.09, roar: 0.10, horn: { f1: 150, f2: 190, wave: "sawtooth", cutoff: 1000 } },
  moto:     { cylinders: 4, pitch: 1.7,  wave: "sawtooth", cutoffBase: 900, cutoffSpan: 5000, sub: 0.25, level: 0.9,  rumble: 0,    whine: 0,    roar: 0.05, horn: { f1: 700, f2: 880, wave: "square",   cutoff: 3500 } },
};

// Type de Dante -> famille. Un type inconnu retombe sur la citadine (ou la moto si `params.type === "moto"`).
export const TYPE_FAMILY = {
  city_hatch: "citadine", sport_coupe: "sportive", taxi: "berline", police_cruiser: "police", suv: "suv",
  van: "utilitaire", truck: "camion", bus: "bus", armored_truck: "blinde", street_bike: "moto", bicycle: "moto",
};

// `v.model` (Dante) est un identifiant de fichier (`jetta`, `bentley_platinum`, `executive-sedan`…) ou, plus rarement, un nom de famille.
// Seuls les modèles dont le son doit différer de celui de leur type sont listés ; les autres gardent la famille du type.
export const MODEL_FAMILY = {
  bentley_supersports: "luxe", bentley_platinum: "luxe", vintage_limousine: "luxe", executive_sedan: "berline",
  rally_hatchback: "sportive", vintage_roadster: "sportive",
};

// Famille d'un véhicule : le modèle prime sur le type (ex. "luxe" pour une Bentley). Tirets et soulignés sont équivalents.
export function familyOf(v) {
  if (typeof v.model === "string") {
    const id = v.model.toLowerCase().replaceAll("-", "_");
    if (Object.hasOwn(ENGINE_PROFILES, id)) return id;
    if (Object.hasOwn(MODEL_FAMILY, id)) return MODEL_FAMILY[id];
  }
  return TYPE_FAMILY[v.type] || (v.params && v.params.type === "moto" ? "moto" : "citadine");
}
export const engineProfile = (v) => ENGINE_PROFILES[familyOf(v)];
export const engineCharacter = engineProfile; // ancien nom

// Atténuation avec la distance : 1 près de la source, 0 à `max`.
export function distanceGain(d, ref = 6, max = 90) {
  if (d <= ref) return 1;
  if (d >= max) return 0;
  return (ref / d) * (1 - ((d - ref) / (max - ref)) ** 2);
}

// Cap (même convention que le joueur : devant = (sin h, cos h)) d'un vecteur « avant » au sol.
// Renvoie null si le vecteur est absent ou nul, pour que l'appelant choisisse un repli.
export function headingFromForward(f) {
  if (!f || !Number.isFinite(f.x) || !Number.isFinite(f.z) || Math.hypot(f.x, f.z) < 1e-6) return null;
  return Math.atan2(f.x, f.z);
}

// Distance et panoramique (-0.85 gauche … +0.85 droite) d'un point par rapport à l'auditeur.
export function relative(listener, x, z) {
  const dx = x - listener.x, dz = z - listener.z;
  const dist = Math.hypot(dx, dz);
  const h = listener.heading || 0;
  const rx = -Math.cos(h), rz = Math.sin(h);
  const pan = dist < 1e-3 ? 0 : clamp((dx * rx + dz * rz) / dist, -1, 1) * 0.85;
  return { dist, pan };
}

// Un véhicule mérite une voix s'il fait du bruit (moteur, klaxon, sirène) et n'est pas détruit.
export const isAudible = (v) => !!(v && v.state && !v.state.destroyed && (v.state.engineOn || v.state.horn || v.state.siren));

// Choisit au plus `max` véhicules à faire entendre : celui du joueur d'abord, puis les plus proches.
export function selectVoices(list, listener, playerVehicleId, max = 3, maxDist = 80) {
  const cand = [];
  for (const v of list) {
    if (!isAudible(v)) continue;
    const isPlayer = v.id === playerVehicleId;
    const dist = listener ? relative(listener, v.state.x, v.state.z).dist : 0;
    if (isPlayer || dist < maxDist) cand.push({ id: v.id, isPlayer, dist });
  }
  cand.sort((a, b) => (a.isPlayer === b.isPlayer ? a.dist - b.dist : a.isPlayer ? -1 : 1));
  return cand.slice(0, max).map((c) => c.id);
}

// Paramètres du son d'un véhicule, à partir de v.state / v.params (voir claude/dante.md).
export function engineParams(v, listener, { inside = false, rate = 1 } = {}) {
  const s = v.state, p = v.params || {};
  const idle = p.idleRpm || 900, red = p.redlineRpm || 6500;
  const rpm = s.rpm || 0;
  const norm = clamp((rpm - idle) / (red - idle), 0, 1);
  const c = engineProfile(v);
  const rel = listener ? relative(listener, s.x, s.z) : { dist: 0, pan: 0 };
  const dg = distanceGain(rel.dist);
  const running = !!s.engineOn && rpm > 1;
  const speed = Math.abs(s.speed || 0);
  return {
    running,
    freq: Math.max(8, (rpm / 60) * (c.cylinders / 2) * c.pitch * rate), // ralenti : le moteur devient plus grave
    // Vitesse de lecture de la boucle réelle : monte avec le régime, un peu plus grave pour les familles lourdes.
    playback: (0.7 + 1.1 * norm) * (0.6 + 0.4 * c.pitch) * rate,
    hornRate: clamp(c.horn.f1 / 500, 0.5, 1.4) * rate,
    cutoff: (c.cutoffBase + norm * c.cutoffSpan) * (inside ? 0.6 : 1),
    gain: running ? (0.10 + 0.22 * norm) * c.level * dg * (inside ? 0.8 : 1) : 0,
    sub: c.sub + 0.4 * (1 - norm),
    // Timbre propre à la famille : claquement/galop au ralenti, souffle d'admission et sifflement de turbo qui montent avec le régime.
    rumbleDepth: running ? c.rumble * (1 - 0.7 * norm) : 0,
    rumbleHz: clamp((rpm / 60) * (c.cylinders / 2) * c.pitch * rate, 8, 250),
    whine: running ? c.whine * norm * dg * (inside ? 0.6 : 1) : 0,
    whineHz: 1800 + 3500 * norm,
    roar: running ? c.roar * (0.3 + 0.7 * norm) * dg * (inside ? 0.5 : 1) : 0,
    roarHz: 350 + 1600 * norm,
    pan: rel.pan,
    // Dérapage franc, ou léger crissement quand on freine fort à vitesse soutenue (`state.braking`).
    skid: Math.max(
      s.skidding ? clamp(speed / 25, 0.25, 1) * 0.5 * dg : 0,
      s.braking && speed > 6 ? clamp(speed / 30, 0.2, 1) * 0.1 * dg : 0,
    ),
    gear: s.gear,
    horn: s.horn ? 0.18 * dg : 0,
    siren: s.siren ? 0.16 * dg : 0,
    dist: rel.dist,
  };
}

// Pas : distance parcourue entre deux foulées selon l'état de Cleo (`player.state`). null = pas de pas.
const STRIDE = { crouchwalk: 0.55, walk: 0.8, run: 1.15, sprint: 1.45 };
export const strideFor = (state) => STRIDE[state] ?? null;

// Surface selon la zone d'Elsa (`getZoneInfo(x, z).id`).
export function surfaceFor(zoneId) {
  if (zoneId === "beach" || zoneId === "desert") return "sand";
  if (zoneId === "countryside" || zoneId === "hills" || zoneId === "mountain") return "grass";
  return "pavement";
}

// Ambiances : `ZONES.<zone>.ambience` d'Elsa (sea, beach, city, suburb, country, mountain, lake, river, desert).
// Bruit filtré (type, f en Hz, q) ; level = volume ; lfoRate/lfoDepth = houle ou rafales.
export const AMBIENCES = {
  sea:      { type: "lowpass",  f: 500,  q: 0.7, level: 0.50, lfoRate: 0.12, lfoDepth: 0.35 },
  beach:    { type: "lowpass",  f: 800,  q: 0.7, level: 0.40, lfoRate: 0.15, lfoDepth: 0.30 },
  lake:     { type: "lowpass",  f: 350,  q: 0.7, level: 0.15, lfoRate: 0.08, lfoDepth: 0.20 },
  river:    { type: "bandpass", f: 1500, q: 0.7, level: 0.35, lfoRate: 0,    lfoDepth: 0 },
  city:     { type: "lowpass",  f: 260,  q: 0.7, level: 0.28, lfoRate: 0,    lfoDepth: 0 },
  suburb:   { type: "lowpass",  f: 300,  q: 0.7, level: 0.12, lfoRate: 0,    lfoDepth: 0 },
  country:  { type: "bandpass", f: 600,  q: 0.8, level: 0.10, lfoRate: 0.07, lfoDepth: 0.50 },
  mountain: { type: "bandpass", f: 450,  q: 0.9, level: 0.22, lfoRate: 0.05, lfoDepth: 0.60 },
  heights:  { type: "lowpass",  f: 220,  q: 0.7, level: 0.05, lfoRate: 0.06, lfoDepth: 0.50 }, // Les Hauteurs : villas dans leurs jardins, très calme, feuillages
  modest:   { type: "lowpass",  f: 340,  q: 0.7, level: 0.20, lfoRate: 0.10, lfoDepth: 0.15 }, // Basse-Ville : maisons serrées, plus de passage et de voix
  military: { type: "lowpass",  f: 220,  q: 0.7, level: 0.2,  lfoRate: 0.06, lfoDepth: 0.30 }, // grondement sourd d'un camp (Elsa)
  desert:   { type: "bandpass", f: 400,  q: 0.8, level: 0.15, lfoRate: 0.04, lfoDepth: 0.50 },
  // Lieux réels du Vercors (table d'Is, voir lieux.js).
  bourg:    { type: "lowpass",  f: 300,  q: 0.7, level: 0.20, lfoRate: 0.10, lfoDepth: 0.15 },
  hameau:   { type: "lowpass",  f: 260,  q: 0.7, level: 0.07, lfoRate: 0.06, lfoDepth: 0.40 },
  foret:    { type: "bandpass", f: 900,  q: 0.6, level: 0.16, lfoRate: 0.09, lfoDepth: 0.55 },
  riviere:  { type: "bandpass", f: 1500, q: 0.7, level: 0.35, lfoRate: 0,    lfoDepth: 0 },
  campagne: { type: "bandpass", f: 600,  q: 0.8, level: 0.10, lfoRate: 0.07, lfoDepth: 0.50 },
};
export const ambienceSpec = (name) => (name && AMBIENCES[name]) || null;

// Son d'un coup de feu selon l'arme d'Iris (`weaponId`). Inconnue = pistolet.
const WEAPON_SOUND = {
  knife: "meleeSwing", bat: "meleeSwing",
  pistol: "gunPistol", combat_pistol: "gunPistol", micro_smg: "gunSmg", smg: "gunSmg",
  assault_rifle: "gunRifle", sniper: "gunSniper", pump_shotgun: "gunShotgun", rpg: "rpgLaunch", grenade: "meleeSwing",
};
export const weaponSound = (weaponId) => WEAPON_SOUND[weaponId] || "gunPistol";

// Son d'un impact selon `weapon:hit.kind` (ped, vehicle, building, terrain, tree). `player` et inconnus : null.
export const impactSound = (kind) => ({ ped: "impactBody", vehicle: "impactMetal", building: "impactHard", terrain: "impactHard", tree: "impactWood" })[kind] || null;

// Tonnerre : l'éclair est vu tout de suite, le son arrive à ~343 m/s. `strength` va de 0,5 à 1 chez Opale (confirmé :
// plus fort = plus proche, pas de `distance` dans l'événement). On étale 0,5..1 sur 3 800 m..300 m ; `distance` (m)
// reste accepté si quelqu'un la fournit un jour.
export function thunderFor({ strength = 0.75, distance } = {}) {
  const s = clamp((strength - 0.5) / 0.5, 0, 1);
  const d = distance ?? 300 + (1 - s) * 3500;
  return { delay: d / 343, level: clamp(1 - d / 4500, 0.15, 1), distance: d };
}

// ---------- Ambiance selon l'heure (`time:update { hours }` d'Opale) ----------
const smooth = (x) => x * x * (3 - 2 * x);
// Lumière du jour 0..1 : nuit jusqu'à 5 h, jour de 8 h à 17 h 30, nuit à partir de 20 h 30 (transitions douces).
export function daylight(hours) {
  const h = ((hours % 24) + 24) % 24;
  if (h <= 5 || h >= 20.5) return 0;
  if (h < 8) return smooth((h - 5) / 3);
  if (h <= 17.5) return 1;
  return smooth((20.5 - h) / 3);
}

const BIRDS = { country: 0.7, heights: 0.6, modest: 0.12, suburb: 0.35, mountain: 0.2, lake: 0.35, river: 0.35, beach: 0.15,
  bourg: 0.15, hameau: 0.5, foret: 0.9, riviere: 0.35, campagne: 0.7 };  // chants par seconde, plein jour
const CRICKETS = { country: 0.5, heights: 0.35, modest: 0.1, suburb: 0.25, lake: 0.3, river: 0.3, desert: 0.2,
  bourg: 0.1, hameau: 0.35, foret: 0.2, riviere: 0.3, campagne: 0.5 };                   // niveau, pleine nuit

// Petites bêtes selon la zone et l'heure : cadence des oiseaux (jour), niveau des grillons (nuit).
export function critters(ambience, hours) {
  const d = daylight(hours);
  return { birdRate: (BIRDS[ambience] || 0) * d, crickets: (CRICKETS[ambience] || 0) * (1 - d) };
}

// La ville s'apaise la nuit (circulation moindre).
export function ambienceTrim(ambience, hours) {
  const d = daylight(hours);
  if (ambience === "bourg") return 0.6 + 0.4 * d;
  if (ambience === "hameau") return 0.8 + 0.2 * d;
  return ambience === "city" ? 0.55 + 0.45 * d : ambience === "suburb" || ambience === "modest" ? 0.7 + 0.3 * d : 1;
}

// ---------- Ralenti (bullet time) ----------
// `game.clock.timeScale` (Ada) vaut 1 normalement, ~0.3 en ralenti, 0 en pause. Cadence/hauteur du son suivent le ralenti,
// mais pas la pause (le menu garde sa musique) : sous 0.05 on considère que c'est une pause.
export const slowmoRate = (ts) => (ts >= 1 || !(ts >= 0.05) ? 1 : clamp(ts, 0.3, 1));

// Fréquence de coupure du filtre de sortie : sous l'eau très étouffé, au ralenti de plus en plus sourd.
export const outputCutoff = (underwater, rate) => (underwater ? 450 : rate < 1 ? Math.max(2500, 22000 * rate * rate) : 22000);

// ---------- Ambiances de quartier (issue #254) ----------
// Elsa ne distingue que « centre » (ambience city) et « résidentiel » (suburb). Les quartiers d'Elsa/Colin se déduisent de la
// position des blocs de `getBlocks()` : voir quarterOf dans src/world/city/layout.js (bandes nord z <= -250 = Les Hauteurs,
// sud z >= 250 = Basse-Ville, le reste = Faubourgs). Règle reproduite ici pour ne pas dépendre de ce module ; un test
// vérifie qu'elle donne les mêmes résultats que `quarterAt` de layout.js.
export const NORTH_BAND = -250, SOUTH_BAND = 250;
export function quarterOfBlock(b) {
  if (b.area === "military") return "military";
  if (b.area === "village") return "village";
  if (b.district === "downtown") return "downtown";
  if (b.cz <= NORTH_BAND) return "heights";
  if (b.cz >= SOUTH_BAND) return "modest";
  return "suburb";
}
const QUARTER_AMBIENCE = { downtown: "city", heights: "heights", modest: "modest", suburb: "suburb", village: "country", military: "military" };

// Ambiance au point (x, z) : on ne raffine que les zones « city » et « suburb » d'Elsa ; ailleurs (mer, plage, montagne…) on garde la sienne.
// Bloc contenant le point, sinon le plus proche à moins de 40 m (comme quarterAt) ; aucun bloc = ambiance de la zone.
export function quarterAmbience(blocks, x, z, zoneAmbience) {
  if (zoneAmbience !== "city" && zoneAmbience !== "suburb") return zoneAmbience || null;
  let best = null, bd = 40;
  for (const b of blocks || []) {
    const d = Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
    if (d < bd) { bd = d; best = b; }
  }
  return best ? QUARTER_AMBIENCE[quarterOfBlock(best)] : zoneAmbience;
}
