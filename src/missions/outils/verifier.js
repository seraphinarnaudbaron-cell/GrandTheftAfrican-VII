// Vérification d'une mission écrite en JSON (Da, Issue #423). Pur : ni DOM ni Three.js.
// Les règles du moteur viennent de validateMission (Mona, ../engine.js) ; on ajoute ce que le moteur ignore en silence :
// champs inconnus (fautes de frappe), prérequis inexistants, identifiant déjà pris.
import { validateMission } from '../engine.js';
import { LIEUX } from './lieux.js';

// Clés lues par engine.js (en-tête « Format d'une mission ») et conditions.js.
const MISSION = ['id', 'title', 'trigger', 'requires', 'repeatable', 'timeLimit', 'fail', 'medals', 'reward', 'clearWanted', 'steps', 'category', 'lockCharacterSwitch', 'stats', 'depart', 'carte'];   // « depart » et « carte » sont lus par ce dossier, pas par le moteur
const ETAPE = ['id', 'text', 'objective', 'timeLimit', 'checkpoint', 'fail', 'emit', 'cutscene'];
const OBJECTIF = {
  goto: ['x', 'z', 'radius', 'poi'], wait: ['seconds'], event: ['name', 'match'], inVehicle: ['id'], notInVehicle: [],
  say: ['lines'], kill: ['count', 'victimKind', 'victimId', 'weaponId'], deliver: ['x', 'z', 'radius', 'poi', 'id'],
  wanted: ['goal', 'stars'], all: ['of'], any: ['of'],
};

function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
function inconnus(obj, connus, ou, out) {
  for (const k of Object.keys(obj)) {
    if (connus.includes(k) || k.startsWith('_')) continue;   // « _note » : commentaire libre de l'auteur
    const proche = connus.find((c) => distance(k.toLowerCase(), c.toLowerCase()) <= 2);
    out.push(`${ou} : champ inconnu « ${k} »${proche ? ` (vouliez-vous « ${proche} » ?)` : ''}`);
  }
}
function verifierLieu(poi, ou, out) {
  const l = Object.hasOwn(LIEUX, poi.kind) ? LIEUX[poi.kind] : null; const i = poi.index ?? 0;
  if (!l) out.push(`${ou} : lieu inconnu « ${poi.kind} » (connus : ${Object.keys(LIEUX).join(', ')})`);
  else if (!Number.isInteger(i) || i < 0 || i >= l.n) out.push(`${ou} : ${l.nom} n'existe qu'en ${l.n} exemplaire(s) : numéro de 0 à ${l.n - 1}`);
}
function objectif(o, ou, out) {
  if (!o || typeof o !== 'object' || !OBJECTIF[o.type]) return;   // déjà signalé par le moteur
  inconnus(o, ['type', ...OBJECTIF[o.type]], ou, out);
  if (o.poi) verifierLieu(o.poi, ou, out);
  if (Array.isArray(o.of)) o.of.forEach((c, i) => objectif(c, `${ou} > ${o.type}[${i}]`, out));
}

/** Vrai si la mission désigne un lieu nommé (départ ou objectif) : elle ne peut alors se jouer que sur Baie-Nova. */
export function utiliseUnLieu(def) {
  const dans = (o) => (!o ? false : !!o.poi || (Array.isArray(o.of) && o.of.some(dans)));
  return !!def?.depart?.kind || (Array.isArray(def?.steps) && def.steps.some((s) => dans(s?.objective)));
}

/** Renvoie la liste des problèmes (vide = mission acceptée). `pris` : ids déjà utilisés ; `connus` : ids pouvant servir de prérequis. */
export function verifierMission(def, { pris = [], connus = null } = {}) {
  if (!def || typeof def !== 'object' || Array.isArray(def)) return ['le fichier doit contenir une mission (un objet { … })'];
  let out;
  try { out = validateMission(def); } catch (e) { return [`structure illisible (${e.message})`]; }
  inconnus(def, MISSION, `mission « ${def.id} »`, out);
  if (Array.isArray(def.steps)) def.steps.forEach((s, i) => {
    if (!s || typeof s !== 'object') return;
    inconnus(s, ETAPE, `étape ${i + 1}`, out);
    objectif(s.objective, `étape ${i + 1}, objectif`, out);
  });
  if (def.depart !== undefined) {
    const d = def.depart;
    if (!d || typeof d !== 'object') out.push('depart doit être un objet, ex. { "kind": "barber" }');
    else {
      inconnus(d, ['kind', 'index', 'radius', 'x', 'z'], 'depart', out);
      if (d.kind !== undefined) verifierLieu(d, 'depart', out);
      else if (!(Number.isFinite(d.x) && Number.isFinite(d.z))) out.push('depart : indiquer un lieu (kind) ou un point (x et z)');
      else if (!def.carte) out.push('depart à un point : préciser la carte ("carte": "vercors" ou "baie-nova")');
      if (d.radius !== undefined && !(d.radius > 0)) out.push('depart : radius doit être positif');
    }
    if (def.trigger) out.push('choisir « depart » ou « trigger », pas les deux');
  }
  if (def.carte !== undefined && !['vercors', 'baie-nova'].includes(def.carte)) out.push('carte : « vercors » ou « baie-nova »');
  if (def.carte === 'vercors') {
    if (utiliseUnLieu(def)) out.push('sur le Vercors les lieux nommés n\'existent pas : utiliser un point (x, z)');
  }
  if (pris.includes(def.id)) out.push(`l'identifiant « ${def.id} » est déjà utilisé par une autre mission`);
  if (def.requires !== undefined && !Array.isArray(def.requires)) out.push('requires doit être une liste, ex. ["au-volant"]');
  else if (connus) for (const r of def.requires ?? []) if (!connus.includes(r)) out.push(`prérequis inconnu « ${r} » : la mission ne se débloquerait jamais`);
  return out;
}
