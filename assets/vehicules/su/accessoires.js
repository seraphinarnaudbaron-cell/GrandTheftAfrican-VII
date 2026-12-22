// Cinq accessoires de véhicules, formes simples originales (aucun asset externe). THREE est passé en paramètre (testable sous Node).
// Accessoire porté : origine = celle du véhicule (au sol, au centre). Tracté : origine = point d'attelage au sol, la caisse s'étend vers -z.
export const TYPES = ['attelage', 'porte-velos', 'galerie', 'remorque', 'caravane'];
export const TRACTES = { remorque: 1.8, caravane: 2.8 };   // distance attelage -> essieu (m)

export function creer(type, THREE, { w, h, l }) {
  if (!TYPES.includes(type)) throw new Error('accessoire inconnu : ' + type);
  const g = new THREE.Group(); g.name = 'accessoire-' + type;
  const mat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.2 });
  const metal = mat(0x50555c), noir = mat(0x15171a);
  const boite = (sx, sy, sz, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); g.add(o); return o; };
  const roue = (x, y, z, r, ep) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, ep, 12), noir); o.rotation.z = Math.PI / 2; o.position.set(x, y, z); g.add(o); };
  const boule = (z) => { boite(0.08, 0.08, 0.25, metal, 0, 0.45, z); boite(0.1, 0.1, 0.1, noir, 0, 0.53, z - 0.12); };
  if (type === 'attelage') boule(-l / 2 - 0.08);
  if (type === 'porte-velos') {
    const z = -l / 2 - 0.28; boule(-l / 2 - 0.08); boite(w * 0.7, 0.06, 0.4, metal, 0, 0.6, z); boite(0.06, 0.6, 0.06, metal, 0, 0.9, z + 0.16);
    for (const dz of [-0.1, 0.1]) { for (const x of [-0.45, 0.45]) roue(0 + x, 0.93, z + dz, 0.3, 0.04); g.children.slice(-2).forEach((o) => { o.rotation.z = 0; o.rotation.x = Math.PI / 2; }); boite(0.9, 0.05, 0.05, mat(dz < 0 ? 0xc0392b : 0x2d7dd2), 0, 1.15, z + dz); }
  }
  if (type === 'galerie') {
    const y = h + 0.08;
    for (const x of [-w * 0.36, w * 0.36]) boite(0.05, 0.05, l * 0.42, metal, x, y, -l * 0.06);
    for (const z of [-l * 0.22, -l * 0.06, l * 0.1]) boite(w * 0.76, 0.04, 0.06, metal, 0, y + 0.04, z);
    boite(w * 0.55, 0.28, l * 0.26, mat(0x2b2f36), 0, y + 0.2, -l * 0.08);   // coffre de toit
  }
  if (TRACTES[type]) {
    const d = TRACTES[type], car = type === 'caravane';
    boite(0.08, 0.08, d * 0.55, metal, 0, 0.48, -d * 0.27);                       // flèche
    if (car) { boite(2.0, 1.75, 3.2, mat(0xeae6da), 0, 1.45, -d); boite(2.02, 0.45, 1.9, mat(0x35586e), 0, 1.75, -d); boite(2.03, 0.14, 3.21, mat(0xc0392b), 0, 1.15, -d); }
    else {
      const bois = mat(0x8a6f4d);
      boite(1.35, 0.08, 1.8, bois, 0, 0.55, -d);
      for (const x of [-0.65, 0.65]) boite(0.05, 0.35, 1.8, bois, x, 0.75, -d);
      for (const z of [-d + 0.88, -d - 0.88]) boite(1.35, 0.35, 0.05, bois, 0, 0.75, z);
    }
    const demi = car ? 1.05 : 0.8;
    for (const x of [-demi, demi]) roue(x, 0.32, -d, 0.32, 0.2);
  }
  return g;
}
export function liberer(g) { g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); if (g.parent) g.parent.remove(g); }
