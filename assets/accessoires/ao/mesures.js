// Mesures d'un personnage à peau, en POSE DE LIAISON (indépendantes de l'animation en cours). Résultat en mètres dans le repère
// personnage (Y haut depuis les pieds, +Z devant, +X gauche). `vers` convertit ce repère vers l'espace de liaison du squelette.
const CHEVEUX = /^(long|short|bob|afro|ponytail|braid)|hair|cheveu/i;
const YEUX = /low.?poly|eye|yeux/i;
const cache = new WeakMap();

export function maillages(objet) {
  const bones = objet && objet.userData && objet.userData.bonesThree, out = [];
  if (bones && bones.head) objet.traverse((o) => { if (o.isSkinnedMesh && o.skeleton && o.skeleton.bones.includes(bones.head)) out.push(o); });
  return out;
}

/** Certains fichiers (pnj_15 à 18, pnj_ki_*) ont un squelette couché : tourné de 90° autour de X par rapport au maillage, qui
 *  reste debout. Rend une fonction `nom → articulation` remise debout autour de `root` (identité pour les autres modèles). */
export function redresser(THREE, brut) {
  const racine = brut("root"), axe = brut("head").sub(racine).normalize();
  if (!(axe.z < -0.7)) return brut;
  return (n) => brut(n).sub(racine).applyAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2).add(racine);
}

export function mesurer(THREE, objet) {
  const liste = maillages(objet);
  if (!liste.length) return null;
  const cle = liste.reduce((a, b) => (b.geometry.getAttribute("position").count > a.geometry.getAttribute("position").count ? b : a)).geometry;
  if (cache.has(cle)) return cache.get(cle);
  const sk = liste[0].skeleton, index = new Map(sk.bones.map((b, i) => [b.name, i]));
  for (const n of ["root", "head", "upperarm01L", "upperarm01R", "wristL", "wristR", "lowerarm01L", "lowerarm01R"]) if (!index.has(n)) return null;
  const brut = (n) => new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[index.get(n)].clone().invert());
  const joint = redresser(THREE, brut);
  const Y = joint("head").sub(joint("root")).normalize();
  const X = joint("upperarm01L").sub(joint("upperarm01R")); X.addScaledVector(Y, -X.dot(Y)).normalize();
  const Z = new THREE.Vector3().crossVectors(X, Y);
  // sommets en espace de liaison, projetés sur les axes, avec leur os dominant
  const pts = [], v = new THREE.Vector3();
  let ymin = Infinity, ymax = -Infinity;
  for (const m of liste) {
    const g = m.geometry, P = g.getAttribute("position"), I = g.getAttribute("skinIndex"), W = g.getAttribute("skinWeight");
    const genre = YEUX.test(m.name) ? "yeux" : CHEVEUX.test(m.name) ? "cheveux" : "corps";
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m.bindMatrix);
      const is = [I.getX(i), I.getY(i), I.getZ(i), I.getW(i)], ws = [W.getX(i), W.getY(i), W.getZ(i), W.getW(i)];
      const os = m.skeleton.bones[is[ws.indexOf(Math.max(...ws))]].name;
      const p = { x: v.dot(X), y: v.dot(Y), z: v.dot(Z), os, genre };
      pts.push(p); if (p.y < ymin) ymin = p.y; if (p.y > ymax) ymax = p.y;
    }
  }
  const taille = (objet.userData.size && objet.userData.size.h) || 1.75, k = taille / (ymax - ymin);
  const h = joint("head"), x0 = h.dot(X), z0 = h.dot(Z);
  for (const p of pts) { p.x = (p.x - x0) * k; p.y = (p.y - ymin) * k; p.z = (p.z - z0) * k; }
  const boite = (f) => {
    const b = { n: 0, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
    for (const p of pts) if (f(p)) { b.n++; b.x0 = Math.min(b.x0, p.x); b.x1 = Math.max(b.x1, p.x); b.y0 = Math.min(b.y0, p.y); b.y1 = Math.max(b.y1, p.y); b.z0 = Math.min(b.z0, p.z); b.z1 = Math.max(b.z1, p.z); }
    return b;
  };
  const visage = boite((p) => p.os === "head" && p.genre === "corps");
  if (!visage.n) return null;
  const yeux = boite((p) => p.genre === "yeux" && p.os === "head");
  const hv = visage.y1 - visage.y0;
  const oeil = yeux.n ? { y: (yeux.y0 + yeux.y1) / 2, z: yeux.z1, ecart: Math.max(0.05, Math.min(0.075, (yeux.x1 - yeux.x0) * 0.68)) }
    : { y: visage.y0 + hv * 0.52, z: visage.z1 - 0.02, ecart: 0.063 };
  const front = Math.min(oeil.y + 0.045, visage.y1 - 0.05);
  const crane = boite((p) => p.os === "head" && p.genre !== "yeux" && p.y >= front);
  const buste = boite((p) => p.genre === "corps" && /^spine0[1-3]$/.test(p.os) && Math.abs(p.x) < 0.12);
  const epaule = (joint("upperarm01L").dot(Y) - ymin) * k;
  // surface du torse (vêtements compris) : point le plus en avant (sens +1) ou en arrière (sens -1) autour de (x, y)
  const torse = pts.filter((p) => p.genre === "corps" && /spine|breast|clavicle|shoulder|pelvis|root|neck/.test(p.os));
  const surface = (x, y, sens) => {
    for (const r of [0.035, 0.06, 0.1]) {
      let z = -Infinity;
      for (const p of torse) if (Math.abs(p.x - x) < r && Math.abs(p.y - y) < r) z = Math.max(z, p.z * sens);
      if (z > -Infinity) return z * sens;
    }
    return sens > 0 ? buste.z1 : buste.z0;
  };
  const rep = (n) => { const q = joint(n); return new THREE.Vector3((q.dot(X) - x0) * k, (q.dot(Y) - ymin) * k, (q.dot(Z) - z0) * k); };
  const vers = new THREE.Matrix4().makeBasis(X, Y, Z).scale(new THREE.Vector3(1 / k, 1 / k, 1 / k));
  vers.setPosition(new THREE.Vector3().addScaledVector(X, x0).addScaledVector(Y, ymin).addScaledVector(Z, z0));
  const m = {
    taille, vers,
    tete: { largeur: crane.x1 - crane.x0, profondeur: crane.z1 - crane.z0, z: (crane.z0 + crane.z1) / 2, sommet: crane.y1, front },
    yeux: oeil,
    dos: { z: buste.z0, poitrine: buste.z1, centre: (buste.z0 + buste.z1) / 2, largeur: buste.x1 - buste.x0, haut: epaule + 0.03, bas: buste.y0, surface },
    mains: { L: { poignet: rep("wristL"), coude: rep("lowerarm01L") }, R: { poignet: rep("wristR"), coude: rep("lowerarm01R") } },
  };
  cache.set(cle, m);
  return m;
}
