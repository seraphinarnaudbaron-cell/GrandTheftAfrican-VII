// Abribus à panneau publicitaire (marque fictive du registre). `buildBusShelter(seed)` -> { geometry, brand, footprint, height, triangles } :
// fonction pure et déterministe. Origine au sol au centre de l'emprise, +y vers le haut, mètres ; **face ouverte (côté route) vers +z**
// quand heading = 0, comme les bancs de Fidel (`rotation.y = heading`) ; le panneau publicitaire est visible des deux côtés (±z).
// Pensé pour les arrêts de Gaia (`getStops` : x, y, z, heading) : à poser sur le trottoir, à côté de la voie de droite.
import { mulberry32, hashSeed, hashString } from '../vehicles/rng.js';
import { accumulator, triangleCount } from './build.js';
import { pickBrand } from './brands.js';
import { logoGeometry } from './logo.js';

const W = 4.2, D = 1.8, H = 2.6;   // emprise 4,2 x 1,8 m, hauteur 2,6 m

export function buildBusShelter(seed = 0) {
  const rng = mulberry32(hashSeed(seed, hashString('bus_shelter')));
  const rBrand = rng();
  const brand = pickBrand(rBrand);
  const frame = [0.3, 0.32, 0.35], glass = [0.6, 0.74, 0.8], roof = [0.24, 0.29, 0.34], wood = [0.45, 0.3, 0.18];
  const a = accumulator();
  a.box(W, 0.1, D, 0, H - 0.05, 0, roof);                                     // toit, avec débord
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.box(0.08, H - 0.1, 0.08, sx * (W / 2 - 0.1), (H - 0.1) / 2, sz * (D / 2 - 0.1), frame);   // 4 poteaux
  a.box(W - 1.4, 1.9, 0.04, -0.7, 1.35, -(D / 2 - 0.1), glass);               // paroi de fond vitrée
  a.box(0.04, 1.9, D - 0.5, -(W / 2 - 0.1), 1.35, 0, glass);                  // paroi latérale gauche vitrée
  a.box(1.8, 0.06, 0.4, -0.6, 0.5, -(D / 2 - 0.5), wood);                     // banc
  for (const sx of [-1, 1]) a.box(0.06, 0.5, 0.36, -0.6 + sx * 0.8, 0.25, -(D / 2 - 0.5), frame);
  // panneau publicitaire : caisson de 1,2 x 1,8 m, visible des deux côtés, à l'extrémité droite
  const px = W / 2 - 0.75, pw = 1.0, ph = 1.5, py = 1.2;
  a.box(pw + 0.2, ph + 0.3, 0.1, px, py, 0, frame);
  a.geoColored(logoGeometry(brand, pw, ph, 'raw').translate(px, py, 0.058));                       // face route (+z)
  a.geoColored(logoGeometry(brand, pw, ph, 'raw').rotateY(Math.PI).translate(px, py, -0.058));     // face trottoir (-z)
  const geometry = a.build();
  return { geometry, brand, footprint: { w: W, d: D }, height: H, triangles: triangleCount(geometry) };
}
