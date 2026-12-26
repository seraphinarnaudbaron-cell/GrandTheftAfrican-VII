// Module « missions-outils » (Da, Issue #423) : charge les missions écrites en JSON (dossier missions/), sans code.
// Ajouter une mission = créer un fichier .json et l'inscrire dans missions/index.json.
import { verifierMission, utiliseUnLieu } from './verifier.js';
import { creerDeparts } from './departs.js';
import { resoudre } from './reperes.js';

const departs = creerDeparts();
const reperes = new Map();   // id -> maillage au sol
let jeu = null;

const DOSSIER = new URL('./missions/', import.meta.url);

async function lireJson(url) {
  if (url.protocol === 'file:') {   // tests sous Node
    const { readFile } = await import('node:fs/promises');
    return JSON.parse(await readFile(url, 'utf8'));
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

/** Lit la liste, vérifie et enregistre chaque mission. Une mission refusée n'empêche pas les autres. */
export async function charger(game, lire = lireJson) {
  const bilan = { chargees: [], refusees: [], ignorees: [] };   // ignorees : missions de l'autre carte
  let fichiers = [];
  try { fichiers = await lire(new URL('index.json', DOSSIER)); } catch (e) { bilan.refusees.push({ fichier: 'index.json', erreurs: [e.message] }); }
  let reperes = {};
  try { reperes = await lire(new URL('reperes.json', DOSSIER)); } catch (e) { console.warn(`[missions-outils] reperes.json illisible : ${e.message}`); }
  for (const fichier of fichiers) {
    try {
      const brut = await lire(new URL(fichier, DOSSIER));
      const { def, erreurs: manquants } = resoudre(brut, reperes);
      const carte = game.city ? 'baie-nova' : 'vercors';   // la ville n'existe que sur Baie-Nova
      const voulue = def?.carte ?? (utiliseUnLieu(def) ? 'baie-nova' : null);
      if (voulue && voulue !== carte) { bilan.ignorees.push(def.id); continue; }
      const pris = game.missions.list().map((m) => m.id);
      const erreurs = manquants.length ? manquants : verifierMission(def, { pris, connus: [...pris, def.id] });
      if (erreurs.length) { bilan.refusees.push({ fichier, erreurs }); continue; }
      game.missions.register(def);
      bilan.chargees.push(def.id);
      if (def.depart) {
        const lieu = def.depart.kind === undefined ? def.depart : game.city?.getPOIs(def.depart.kind)?.[def.depart.index ?? 0];
        if (lieu) departs.ajouter(def.id, lieu.x, lieu.z, def.depart.radius);
        else console.warn(`[missions-outils] ${fichier} : lieu de départ absent de cette carte, pas de repère`);
      }
    } catch (e) { bilan.refusees.push({ fichier, erreurs: [e.message] }); }
  }
  for (const r of bilan.refusees) console.warn(`[missions-outils] ${r.fichier} refusée :\n- ${r.erreurs.join('\n- ')}`);
  return bilan;
}

/** Cercle jaune au sol à chaque départ ; créé seulement dans le navigateur (Three.js). */
async function dessiner(game) {
  if (!game.render?.addToScene || !departs.liste.size) return;
  const THREE = await import('../../render/three.js');
  for (const [id, d] of departs.liste) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(d.radius, d.radius, 0.5, 32, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffd23c, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
    m.name = `mission-depart-${id}`; m.position.set(d.x, 0, d.z); m.visible = false;
    game.render.addToScene(m, { castShadow: false, receiveShadow: false });
    reperes.set(id, m);
  }
}

export function init(game) {
  jeu = game;
  if (!game.missions) { console.warn('[missions-outils] module missions absent : rien à charger'); return undefined; }
  return charger(game).then(async (b) => { game.missionsOutils = { ...b, departs: departs.liste }; await dessiner(game); });
}

export function update() {
  const pos = jeu?.player?.position;
  if (!pos || !departs.liste.size) return;
  const occupe = !!jeu.missions.current();
  const dispo = new Set(jeu.missions.list().filter((m) => m.available).map((m) => m.id));   // available tient compte de repeatable et requires
  for (const [id, m] of reperes) { m.visible = !occupe && dispo.has(id); const d = departs.liste.get(id); m.position.y = (jeu.terrain?.getHeightAt?.(d.x, d.z) ?? pos.y) + 0.25; }
  departs.maj(pos, { occupe, dispo: (id) => dispo.has(id), lancer: (id) => jeu.missions.start(id) });
}
