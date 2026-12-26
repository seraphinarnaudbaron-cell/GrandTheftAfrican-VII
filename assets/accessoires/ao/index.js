// Module « accessoires-tenus » (Ao, d5-art) : accessoires et objets tenus fixés sur les OS des personnages MakeHuman (joueur et PNJ).
// Objets rigides, aucune déformation : l'os anime l'objet (par image, seule la visibilité des objets en main est mise à jour). Ne modifie aucun module d'un autre propriétaire ;
// écoute `player:model` (src/characters) et `ped:model` / `ped:model:drop` (src/ai/pedestrians).
// API `game.accessoiresTenus` : liste, attacher(objet, id, teinte), retirer(objet, id?), equiperJoueur(ids), joueur, nombre.
// Le joueur porte le sac à dos par défaut. Adresse : ?tenus=casquette,sac_a_dos choisit sa tenue (vide = rien) ; ?tenus=non coupe le module.
import * as THREE from "../../../src/render/three.js";
import { ACCESSOIRES, construire } from "./formes.js";
import { mesurer, maillages } from "./mesures.js";

let materiau = null;
const portes = new Map();    // objet -> Map(id -> Mesh)
const geometries = new Map(); // géométrie partagée par (modèle, accessoire, teinte)
const pietons = new Map();   // objet -> id du piéton (pour connaître son état)
let suivre = null;
export function update() { suivre?.(); }

/** Fixe l'accessoire `id` sur `objet` (personnage à peau). Renvoie le maillage, ou null si le squelette n'est pas reconnu. */
export function attacher(objet, id, teinte = 0) {
  const def = ACCESSOIRES[id];
  if (!def) return null;
  const m = mesurer(THREE, objet);
  if (!m) return null;
  let deja = portes.get(objet);
  if (deja && deja.has(id)) return deja.get(id);
  const peau = maillages(objet)[0], os = objet.userData.bonesThree[def.os], i = peau.skeleton.bones.indexOf(os);
  if (i < 0) return null;
  const cle = `${objet.userData.id}|${id}|${teinte}`;
  let geo = geometries.get(cle);
  if (!geo) { geo = construire(THREE, id, m, teinte); geometries.set(cle, geo); }
  materiau = materiau || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.05, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, materiau);
  mesh.name = `accessoire:${id}`;
  mesh.castShadow = false;
  // place dans le repère personnage, puis conversion vers le repère local de l'os (pose de liaison)
  const local = new THREE.Matrix4();
  if (def.type === "main") {
    const c = m.mains[def.os.endsWith("L") ? "L" : "R"], dir = c.poignet.clone().sub(c.coude).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    local.compose(c.poignet.clone().addScaledVector(dir, 0.06), q, new THREE.Vector3(1, 1, 1));
  }
  mesh.matrixAutoUpdate = false;
  mesh.matrix.copy(peau.skeleton.boneInverses[i]).multiply(m.vers).multiply(local);
  os.add(mesh);
  if (!deja) portes.set(objet, (deja = new Map()));
  deja.set(id, mesh);
  return mesh;
}

/** Retire un accessoire (ou tous) d'un personnage. */
export function retirer(objet, id = null) {
  const deja = portes.get(objet);
  if (!deja) return;
  for (const [k, mesh] of deja) if (!id || k === id) { mesh.removeFromParent(); deja.delete(k); }
  if (!deja.size) portes.delete(objet);
}

// États où les mains sont prises (objet tenu de D5) ou occupées (nage, guidon) : les accessoires en main sont alors masqués.
const MAINS_PRISES = new Set(["phone", "smoke", "tablet", "eat", "drink", "photo", "swim", "swimidle", "dive", "diveidle", "ride", "pillion", "cycle"]);
/** Montre ou masque les accessoires en main de `objet` selon son état et son arme. */
export function mains(objet, etat, arme = null) {
  const libres = !MAINS_PRISES.has(etat) && !arme;
  for (const [id, mesh] of portes.get(objet) ?? []) if (ACCESSOIRES[id].type === "main") mesh.visible = libres;
}

// Modèles qui portent déjà un casque (pompiers de Ki) : pas de couvre-chef par-dessus.
const CASQUES = new Set(["pnj_ki_01", "pnj_ki_02"]), COUVRE_CHEFS = new Set(["casquette", "bonnet", "chapeau"]);

/** Tenue d'un piéton, déterministe d'après son identifiant : au plus un objet de tête ou de visage, parfois un sac. Rien dans les mains
 *  (les objets tenus au repos sont ceux de `src/art/characters/props.js`, D5). */
export function tenuePieton(id) {
  let h = 2166136261;
  for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const tete = ["casquette", "bonnet", "chapeau", "lunettes_soleil", "lunettes_vue"], dos = ["sac_a_dos", "sac_bandouliere"];
  const out = [];
  if (h % 100 < 35) out.push(tete[(h >>> 8) % tete.length]);
  if ((h >>> 16) % 100 < 20) out.push(dos[(h >>> 24) % dos.length]);
  return { ids: out, teinte: (h >>> 4) % 8 };
}

export function init(game) {
  portes.clear(); geometries.clear();
  const param = typeof location !== "undefined" ? new URLSearchParams(location.search).get("tenus") : null;
  suivre = null;
  if (param === "non") return;
  let joueur = null, voulu = (param === null ? "sac_a_dos" : param).split(",").filter((x) => ACCESSOIRES[x]);   // par défaut : le sac à dos ; ?tenus= (vide) : rien
  const habiller = () => { if (!joueur) return; retirer(joueur); for (const id of voulu) attacher(joueur, id); };
  const api = {
    liste: Object.keys(ACCESSOIRES), attacher, retirer,
    equiperJoueur(ids) { voulu = (ids || []).filter((x) => ACCESSOIRES[x]); habiller(); return voulu.slice(); },
    get joueur() { return joueur; },
    get nombre() { let n = 0; for (const p of portes.values()) n += p.size; return n; },
  };
  game.accessoiresTenus = api;
  pietons.clear();
  suivre = () => {
    const p = game.characters?.player;
    if (joueur && p) mains(joueur, p.state, p.weapon);
    for (const [objet, id] of pietons) { const ped = portes.has(objet) && game.pedestrians?.get?.(id); if (ped) mains(objet, ped.state === "idle" ? ped.idleKind || "idle" : ped.state); }
  };
  game.on("ped:model:drop", (d) => { for (const [objet, id] of pietons) if (id === d?.id) pietons.delete(objet); });
  game.on("player:model", (d) => {
    const scene = game.render && game.render.scene;
    joueur = (scene && d && scene.children.find((o) => o.userData && o.userData.kind === "personnage" && o.userData.id === d.id && o.userData.external)) || null;
    habiller();
  });
  game.on("ped:model", (d) => {
    if (!d || !d.object) return;
    retirer(d.object);                       // objet réutilisé par le module des piétons : on repart à nu
    const t = tenuePieton(d.id);
    const casque = CASQUES.has(d.object.userData?.id);
    for (const id of t.ids) if (!casque || !COUVRE_CHEFS.has(id)) attacher(d.object, id, t.teinte);
    pietons.set(d.object, d.id);
  });
}
