// Intérieur type « bureau » (Zoé, #447) : quatre postes et un coin réunion. Invention plausible, sans photo de référence.
import { atelier, coque } from './commun.mjs';
export const NOM = 'interieur-bureau';
export const PIECE = { largeur: 10, profondeur: 7, hauteur: 2.8 };
export const PORTE = { x: 0, largeur: 1.2, hauteur: 2.2 };
export const BUTS = { poste1: [-3.6, -0.4], poste2: [-1.8, -0.4], reunion: [1.3, -1.0], armoire: [-3.0, -2.6] };
const { B, b } = atelier();
const BOIS = 0x8a5a34, CLAIR = 0xd2b48c, METAL = 0x4a5058, NOIR = 0x1b1f25, SIEGE = 0x2f4b6e;
coque(b, PIECE, PORTE, { mur: 0xdfe3e2, sol: 0x6f7378 }, [{ x: -4.99, z: -1, l: 0.03, p: 2.2 }, { x: -4.99, z: 2, l: 0.03, p: 1.6 }, { x: 4.99, z: 1.5, l: 0.03, p: 2 }]);
for (const x of [-3.6, -1.8]) for (const z of [-1.7, 1.2]) {
  b('bureau', x, 0.72, z, 1.4, 0.05, 0.7, CLAIR);
  for (const c of [-0.65, 0.65]) b('pied', x + c, 0, z, 0.06, 0.72, 0.6, METAL);
  b('ecran', x, 0.9, z - 0.2, 0.6, 0.38, 0.05, NOIR); b('pied-ecran', x, 0.77, z - 0.22, 0.08, 0.15, 0.08, METAL); b('clavier', x, 0.77, z + 0.1, 0.45, 0.02, 0.15, NOIR);
  b('siege', x, 0.42, z + 0.65, 0.48, 0.08, 0.48, SIEGE); b('dossier', x, 0.5, z + 0.9, 0.46, 0.5, 0.07, SIEGE); b('pied-siege', x, 0, z + 0.65, 0.1, 0.42, 0.1, METAL);
}
b('table-reunion', 3.0, 0.72, -1.0, 1.4, 0.06, 2.8, BOIS); b('pied', 3.0, 0, -1.0, 0.4, 0.72, 1.6, METAL);
for (const z of [-1.9, -1.0, -0.1]) for (const x of [2.0, 4.0]) { b('siege', x, 0.42, z, 0.45, 0.08, 0.45, SIEGE); b('pied-siege', x, 0, z, 0.1, 0.42, 0.1, METAL); }
b('tableau', 3.0, 1.0, -3.47, 2.2, 1.2, 0.05, 0xfafafa);
for (const x of [-4.2, -3.0, -1.8]) b('armoire', x, 0, -3.25, 1.1, 1.9, 0.45, 0x9aa0a6);
b('pot', 4.55, 0, 3.05, 0.4, 0.45, 0.4, 0xa85c3c); b('plante', 4.55, 0.45, 3.05, 0.6, 0.8, 0.6, 0x3f7d4a);
b('fontaine', -4.6, 0, 3.1, 0.4, 1.1, 0.4, 0xeeeeee); b('bonbonne', -4.6, 1.1, 3.1, 0.32, 0.4, 0.32, 0x7fb6d9);
export const BOITES = B;
