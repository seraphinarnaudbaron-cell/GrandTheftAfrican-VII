// Vêtements d'une autre coupe : même greffe que les coiffures (coiffures.js). Le corps des protagonistes est
// complet sous l'habit. Seuls les deux donneurs ci-dessous (tenues.js) tombent proprement à l'arrêt et en courant ;
// les autres essayés laissent percer la peau ou se déforment (claude/reports/do/2026-12-26-garde-robe-habits.md).
import { greffer } from "./coiffures.js";

const HABIT = /suit/i;
const premier = (racine, ok) => { let r = null; racine.traverse((m) => { if (!r && m.isSkinnedMesh && ok(m)) r = m; }); return r; };
export const habitDOrigine = (modele) => premier(modele, (m) => HABIT.test(m.name) && !m.userData.habitGreffe);
/** Les habits proposés sont taillés pour un corps masculin. */
export const taillePour = (modele) => { const h = modele && habitDOrigine(modele); return !!h && /^male_/i.test(h.name); };

/**
 * Copie de la géométrie écartée du corps le long des normales (0,6 % de la hauteur de l'habit, environ 8 mm) :
 * sans cela la peau perce par endroits, les deux personnages n'ayant pas tout à fait la même carrure.
 */
export function gonfler(geo, part = 0.006) {
  const pos = geo.attributes?.position, nor = geo.attributes?.normal;
  if (!pos || !nor || !geo.index) return geo;
  let bas = Infinity, haut = -Infinity;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y < bas) bas = y; if (y > haut) haut = y; }
  const d = (haut - bas) * part, a = new Float32Array(pos.count * 3);
  // Aux coutures, plusieurs points se superposent avec des normales différentes : on les déplace ensemble
  // (moyenne des normales), sinon le maillage s'ouvre.
  const cle = (i) => `${pos.getX(i).toFixed(5)},${pos.getY(i).toFixed(5)},${pos.getZ(i).toFixed(5)}`;
  const somme = new Map();
  for (let i = 0; i < pos.count; i++) {
    const k = cle(i), n = somme.get(k) || [0, 0, 0];
    n[0] += nor.getX(i); n[1] += nor.getY(i); n[2] += nor.getZ(i);
    somme.set(k, n);
  }
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = somme.get(cle(i)), k = d / (Math.hypot(x, y, z) || 1);
    a.set([pos.getX(i) + x * k, pos.getY(i) + y * k, pos.getZ(i) + z * k], i * 3);
  }
  const out = geo.clone();
  out.setAttribute("position", new geo.index.constructor(a, 3));   // constructeur BufferAttribute, sans importer Three
  return out;
}

export function deshabiller(modele) {
  const greffes = [];
  modele.traverse((m) => { if (m.userData?.habitGreffe) greffes.push(m); });
  for (const m of greffes) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
  const h = habitDOrigine(modele);
  if (h) h.visible = true;
}

/** Remplace l'habit par celui du modèle `donneur`. Renvoie le maillage posé, ou null (rien n'est alors changé). */
export function habiller(modele, donneur, habit) {
  const ref = habitDOrigine(modele);
  const src = donneur && premier(donneur, (m) => m.name.startsWith(habit.maillage));
  const mesh = ref && src && greffer(src, ref.skeleton);
  if (!mesh) return null;
  delete mesh.userData.coiffureGreffee;
  mesh.userData.habitGreffe = true;
  mesh.geometry = gonfler(mesh.geometry);
  deshabiller(modele);
  ref.visible = false;
  ref.parent.add(mesh);
  return mesh;
}
