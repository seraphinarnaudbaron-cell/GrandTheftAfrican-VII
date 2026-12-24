// Outils communs aux intérieurs de Zoé. Repère local en mètres : origine au centre du sol, porte côté z+.
// Boîte : { nom, x, y (du bas), z, l, h, p, c (couleur) }.
export function atelier() {
  const B = [];
  return { B, b: (nom, x, y, z, l, h, p, c) => B.push({ nom, x, y, z, l, h, p, c }) };
}
/** Sol et quatre murs (0,2 m, à l'extérieur de la pièce), porte d'entrée dans le mur z+ et fenêtres sombres posées sur les murs. */
export function coque(b, { largeur: L, profondeur: P, hauteur: H }, porte, couleurs, fenetres = []) {
  const { mur, sol } = couleurs;
  b('sol', 0, -0.1, 0, L, 0.1, P, sol);
  b('mur-fond', 0, 0, -P / 2 - 0.1, L + 0.4, H, 0.2, mur);
  b('mur-gauche', -L / 2 - 0.1, 0, 0, 0.2, H, P, mur);
  b('mur-droit', L / 2 + 0.1, 0, 0, 0.2, H, P, mur);
  const g = porte.x - porte.largeur / 2, d = porte.x + porte.largeur / 2;
  b('mur-avant', (-L / 2 - 0.2 + g) / 2, 0, P / 2 + 0.1, g + L / 2 + 0.2, H, 0.2, mur);
  b('mur-avant', (L / 2 + 0.2 + d) / 2, 0, P / 2 + 0.1, L / 2 + 0.2 - d, H, 0.2, mur);
  b('mur-linteau', porte.x, porte.hauteur, P / 2 + 0.1, porte.largeur, H - porte.hauteur, 0.2, mur);
  for (const f of fenetres) b('fenetre', f.x, 1, f.z, f.l, 1.2, f.p, 0x7fa6b8);
}
/** Un seul InstancedMesh (un appel de dessin). THREE est fourni par l'appelant (src/render/three.js). */
export function construire(THREE, boites, nom) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), boites.length);
  const m = new THREE.Matrix4(), col = new THREE.Color();
  boites.forEach((q, i) => { m.makeScale(q.l, q.h, q.p).setPosition(q.x, q.y + q.h / 2, q.z); mesh.setMatrixAt(i, m); mesh.setColorAt(i, col.setHex(q.c)); });
  const g = new THREE.Group(); g.name = nom; g.add(mesh); return g;
}
/** Points atteignables à pied depuis la porte (remplissage sur une grille de 10 cm, personnage de rayon `r`). Rend (x, z) => booléen. */
export function marchable(boites, piece, porte, r = 0.3) {
  const pas = 0.1, L = piece.largeur, P = piece.profondeur;
  const obst = boites.filter((q) => q.nom !== 'sol' && q.y < 1.7 && q.y + q.h > 0.15);
  const libre = (x, z) => Math.abs(x) <= L / 2 - r && Math.abs(z) <= P / 2 - r && !obst.some((q) => Math.abs(x - q.x) < q.l / 2 + r && Math.abs(z - q.z) < q.p / 2 + r);
  const cle = (i, j) => i + ',' + j, vus = new Set(), file = [[Math.round(porte.x / pas), Math.round((P / 2 - r - 0.05) / pas)]];
  while (file.length) {
    const [i, j] = file.pop();
    if (vus.has(cle(i, j)) || !libre(i * pas, j * pas)) continue;
    vus.add(cle(i, j)); file.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return (x, z) => vus.has(cle(Math.round(x / pas), Math.round(z / pas)));
}
