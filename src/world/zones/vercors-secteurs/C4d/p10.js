// Décor de la position photo P10, « 225 av. des Bains » (Zoé, écart 16 de Hi). Caméra (-200,9 ; 401,7), regard vers l'est.
// Côté nord (dans C4d) : bande enherbée le long de l'avenue, parking entre les deux rues, deux camionnettes et des voitures garées, arbustes au fond.
// Le côté sud de la photo (haie, chalet) est hors de C4d. Emplacements estimés à l'œil ; véhicules en boîtes, sans marque ni inscription.
export const EMPRISE = { x0: -199.5, x1: -172.5, z0: 389.8, z1: 398.4 };
export function elements() {
  const boites = [];   // [x, z, y du bas au-dessus du sol, largeur (x), hauteur, profondeur (z), couleur]
  const b = (...q) => boites.push(q);
  for (let x = EMPRISE.x0; x < EMPRISE.x1; x += 0.75) {   // petites dalles épaisses : le maillage du sol peut s'écarter de getHeightAt de quelques cm
    for (const z of [397.35, 398.0]) b(x + 0.375, z, -0.2, 0.77, 0.45, 0.67, 0x5d8c3a);              // bande enherbée
    for (let z = 390.25; z < 397; z += 0.9) b(x + 0.375, z, -0.2, 0.77, 0.38, 0.92, 0x5a5a5e);        // parking
  }
  const roues = (x, z) => { for (const dz of [-1.5, 1.5]) for (const dx of [-0.85, 0.85]) b(x + dx, z + dz, 0.18, 0.24, 0.62, 0.62, 0x17181a); };
  const camionnette = (x, z, c) => { roues(x, z); b(x, z - 0.5, 0.5, 1.9, 1.95, 3.6, c); b(x, z + 1.85, 0.5, 1.9, 1.15, 1.1, c); b(x, z + 1.6, 1.65, 1.8, 0.7, 0.6, 0x34414d); };
  const voiture = (x, z, c) => { roues(x, z); b(x, z, 0.5, 1.78, 0.6, 4.1, c); b(x, z - 0.25, 1.1, 1.65, 0.55, 2.1, 0x34414d); b(x, z - 0.25, 1.65, 1.66, 0.07, 1.7, c); };
  camionnette(-193.5, 393.4, 0xf1f1ee);
  camionnette(-174.6, 393.4, 0xe9e9e6);
  [[-188.6, 0x23262d], [-185.9, 0xd8d9dc], [-183.2, 0xa8322c], [-180.5, 0xf0f0ee]].forEach(([x, c]) => voiture(x, 393.2, c));
  for (let x = -198.6; x < -173; x += 1.6) b(x, 390.3, 0.15, 1.3, 0.75 + (Math.round(x * 7) % 3) * 0.12, 0.8, 0x3f6e33);   // arbustes du fond
  return boites;
}
export function construire(THREE, hauteur) {
  const boites = elements(), M = new THREE.Matrix4(), C = new THREE.Color();
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), boites.length);
  boites.forEach(([x, z, y, l, h, p, c], i) => { M.makeScale(l, h, p).setPosition(x, hauteur(x, z) + y + h / 2, z); m.setMatrixAt(i, M); m.setColorAt(i, C.setHex(c)); });
  const g = new THREE.Group(); g.name = 'c4d-p10'; g.add(m); return g;
}
