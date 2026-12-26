// Coiffures : le maillage de cheveux est emprunté à un autre personnage MakeHuman (tous ont le même squelette de 38 os)
// puis lié aux os du joueur, par leur nom. Aucun fichier 3D ajouté. Données et greffe, sans import de Three.
export const COIFFURES = [
  { id: "origine", nom: "Cheveux d'origine" },
  { id: "court",   nom: "Court",             donneur: "pieton_04", maillage: "short01" },
  { id: "degrade", nom: "Court à mèche",     donneur: "pnj_07",    maillage: "short03" },
  { id: "carre",   nom: "Carré",             donneur: "pieton_05", maillage: "bob01" },
  { id: "queue",   nom: "Queue de cheval",   donneur: "pieton_11", maillage: "ponytail01" },
  { id: "afro",    nom: "Afro",              donneur: "pieton_00", maillage: "afro01" },
];
export const CHEVEUX = /^(long|short|bob|braid|ponytail|afro)/i;
export const trouverCoiffure = (id) => COIFFURES.find((c) => c.id === id) || null;

/** Assainit une sauvegarde : { personnage: idDeCoiffureConnu }. */
export function assainirCoupes(data) {
  const out = {};
  const src = data && typeof data.coupes === "object" && data.coupes ? data.coupes : {};
  for (const [perso, id] of Object.entries(src)) if (/^[a-z]{1,20}$/.test(perso) && trouverCoiffure(id)) out[perso] = id;
  return out;
}

const premier = (racine, ok) => { let r = null; racine.traverse((m) => { if (!r && m.isSkinnedMesh && ok(m)) r = m; }); return r; };

/** Copie du maillage `src` liée aux os du squelette `cible` (même noms d'os). Null si un os manque. */
export function greffer(src, cible) {
  const parNom = new Map(cible.bones.map((b) => [b.name, b]));
  const os = src.skeleton.bones.map((b) => parNom.get(b.name));
  if (os.some((b) => !b)) return null;
  const mesh = new src.constructor(src.geometry, src.material.clone());
  mesh.name = src.name;
  mesh.position.copy(src.position); mesh.quaternion.copy(src.quaternion); mesh.scale.copy(src.scale);
  mesh.bind(new src.skeleton.constructor(os, src.skeleton.boneInverses), src.bindMatrix);
  mesh.frustumCulled = false;
  mesh.userData.coiffureGreffee = true;
  return mesh;
}

/** Retire la greffe et remontre les cheveux d'origine. */
export function decoiffer(modele) {
  const greffes = [];
  modele.traverse((m) => { if (m.userData && m.userData.coiffureGreffee) greffes.push(m); else if (m.isMesh && CHEVEUX.test(m.name)) m.visible = true; });
  for (const m of greffes) { m.removeFromParent(); m.material.dispose(); }
}

/** Pose sur `modele` la coiffure `c` prise sur le modèle `donneur`. Renvoie le maillage posé, ou null. */
export function coiffer(modele, donneur, c) {
  const ref = premier(modele, (m) => !m.userData.coiffureGreffee);
  const src = donneur && premier(donneur, (m) => m.name.startsWith(c.maillage));
  if (!ref || !src) return null;
  const mesh = greffer(src, ref.skeleton);
  if (!mesh) return null;
  decoiffer(modele);
  modele.traverse((m) => { if (m.isMesh && CHEVEUX.test(m.name)) m.visible = false; });
  ref.parent.add(mesh);
  return mesh;
}
