// Intérieur type « boutique » (épicerie de village), Zoé, #447. Original : aucune ressource extérieure, aucun élément de GTA V.
// Repère local en mètres : origine au centre du sol, x = largeur, z = profondeur (la porte est côté z+), y = hauteur.
// Données pures (boîtes [nom, x, y du BAS, z, largeur, hauteur, profondeur, couleur]) + construction en UN InstancedMesh.
export const PIECE = { largeur: 8, profondeur: 6, hauteur: 3 };
export const PORTE = { x: 2.2, largeur: 1.2, hauteur: 2.2 };
const MUR = 0xe8dcc4, BOIS = 0x8a5a34, CLAIR = 0xc79a63, SOL = 0x9a6a50, METAL = 0x4a5058;
const B = [];
const b = (nom, x, y, z, l, h, p, c) => B.push({ nom, x, y, z, l, h, p, c });
b('sol', 0, -0.1, 0, 8, 0.1, 6, SOL);
b('mur-fond', 0, 0, -3.1, 8.4, 3, 0.2, MUR);
b('mur-gauche', -4.1, 0, 0, 0.2, 3, 6, MUR);
b('mur-droit', 4.1, 0, 0, 0.2, 3, 6, MUR);
// façade : allège et linteau autour d'une vitrine, puis la porte
b('allege', -1.3, 0, 3.1, 5.4, 0.8, 0.2, MUR);
b('linteau', 0, 2.3, 3.1, 8.4, 0.7, 0.2, MUR);
b('trumeau', 1.5, 0.8, 3.1, 0.2, 1.5, 0.2, BOIS);
b('jambage', 3.5, 0, 3.1, 1.4, 2.3, 0.2, MUR);
b('meneau', -1.3, 0.8, 3.1, 0.08, 1.5, 0.1, BOIS);
// comptoir, caisse et vitrine réfrigérée (à droite, au fond)
b('comptoir', 2.3, 0, -1.3, 2.4, 0.95, 0.7, BOIS);
b('plateau', 2.3, 0.95, -1.3, 2.5, 0.05, 0.8, CLAIR);
b('caisse', 3.0, 1.0, -1.3, 0.4, 0.25, 0.35, METAL);
b('frigo', -3.6, 0, 1.4, 0.7, 2.0, 1.6, 0xdfe6ea);
b('frigo-porte', -3.23, 0.15, 1.4, 0.03, 1.7, 1.45, 0x7fa6b8);
// étagères du fond et gondole centrale, avec des produits
const COULEURS = [0xc0392b, 0x2e7d55, 0xe0a526, 0x2f6da3, 0xd9d2c3, 0x8e4585];
const rayon = (nom, x, z, long, prof, niveaux) => {
  for (const c of [-1, 1]) b(`${nom}-montant`, x + c * (long / 2), 0, z, 0.06, niveaux[niveaux.length - 1] + 0.45, prof, METAL);
  niveaux.forEach((y, n) => {
    b(`${nom}-tablette`, x, y, z, long, 0.04, prof, CLAIR);
    for (let i = 0, px = x - long / 2 + 0.2; px < x + long / 2 - 0.1; i++, px += 0.26) b(`${nom}-produit`, px, y + 0.04, z, 0.18, 0.2 + ((i + n) % 3) * 0.06, prof * 0.6, COULEURS[(i * 5 + n * 2) % COULEURS.length]);
  });
};
rayon('fond-g', -2.4, -2.75, 2.6, 0.4, [0.25, 0.75, 1.25, 1.75]);
rayon('fond-d', 0.4, -2.75, 2.6, 0.4, [0.25, 0.75, 1.25, 1.75]);
rayon('gondole', -1.2, 0, 2.4, 0.6, [0.2, 0.65, 1.1]);
// cageots de fruits près de la vitrine
[[-2.8, 0xe07b24], [-2.0, 0xc0392b], [-1.2, 0x8bb33a]].forEach(([x, c]) => { b('cageot', x, 0, 2.55, 0.65, 0.45, 0.5, BOIS); b('fruits', x, 0.45, 2.55, 0.55, 0.1, 0.4, c); });
b('plafonnier-g', -2, 2.92, -0.3, 1.2, 0.05, 0.25, 0xfff3d0);
b('plafonnier-d', 2, 2.92, -0.3, 1.2, 0.05, 0.25, 0xfff3d0);
export const BOITES = B;

/** Construit le groupe three.js (THREE fourni par l'appelant : src/render/three.js). Sans plafond, pour pouvoir regarder dedans. */
export function construire(THREE) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), BOITES.length);
  const m = new THREE.Matrix4(), col = new THREE.Color();
  BOITES.forEach((q, i) => { m.makeScale(q.l, q.h, q.p).setPosition(q.x, q.y + q.h / 2, q.z); mesh.setMatrixAt(i, m); mesh.setColorAt(i, col.setHex(q.c)); });
  const g = new THREE.Group(); g.name = 'interieur-boutique'; g.add(mesh); return g;
}
