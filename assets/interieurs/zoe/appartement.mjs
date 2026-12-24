// Intérieur type « appartement » (Zoé, #447) : séjour-cuisine, chambre, salle d'eau. Invention plausible, sans photo de référence.
import { atelier, coque } from './commun.mjs';
export const NOM = 'interieur-appartement';
export const PIECE = { largeur: 9, profondeur: 7, hauteur: 2.6 };
export const PORTE = { x: -0.6, largeur: 1.0, hauteur: 2.1 };
/** Endroits qu'on doit pouvoir atteindre à pied depuis la porte. */
export const BUTS = { canape: [-3.1, 1.6], cuisine: [-2.6, -2.3], lit: [2.2, -1.9], douche: [2.2, 2.2] };
const { B, b } = atelier();
const MUR = 0xeee6d6, BOIS = 0x8a5a34, CLAIR = 0xc79a63, TISSU = 0x4f6d7a, BLANC = 0xf2f2ee, METAL = 0x4a5058;
coque(b, PIECE, PORTE, { mur: MUR, sol: 0xa8825c }, [{ x: -4.49, z: 1.2, l: 0.03, p: 1.6 }, { x: 4.49, z: -1.8, l: 0.03, p: 1.4 }, { x: -2.6, z: -3.49, l: 1.2, p: 0.03 }]);
// cloison entre séjour (gauche) et chambre / salle d'eau (droite), avec deux passages
b('cloison', 0.5, 0, -3.05, 0.12, 2.6, 0.9, MUR); b('cloison', 0.5, 0, -0.35, 0.12, 2.6, 2.5, MUR); b('cloison', 0.5, 0, 2.9, 0.12, 2.6, 1.2, MUR);
b('cloison', 2.5, 0, 0.5, 4.0, 2.6, 0.12, MUR);
// cuisine (fond gauche)
b('plan', -3.3, 0, -3.15, 2.3, 0.9, 0.65, BOIS); b('plateau', -3.3, 0.9, -3.15, 2.35, 0.04, 0.7, BLANC); b('evier', -3.8, 0.94, -3.15, 0.5, 0.03, 0.4, METAL);
b('plaques', -2.8, 0.94, -3.15, 0.55, 0.02, 0.45, 0x22262b); b('frigo', -1.7, 0, -3.15, 0.65, 1.8, 0.65, BLANC); b('haut', -3.3, 1.6, -3.32, 2.3, 0.6, 0.35, CLAIR);
// table et chaises
b('table', -1.6, 0.72, -0.9, 1.3, 0.05, 0.85, CLAIR); b('pied', -1.6, 0, -0.9, 0.12, 0.72, 0.12, METAL);
for (const x of [-2.55, -0.65]) { b('chaise', x, 0, -0.9, 0.45, 0.45, 0.45, BOIS); b('dossier', x + (x < -1.6 ? -0.2 : 0.2), 0.45, -0.9, 0.06, 0.5, 0.45, BOIS); }
// salon
b('tapis', -2.8, 0, 1.7, 2.2, 0.02, 1.8, 0xb0584a); b('canape', -4.0, 0, 1.6, 0.85, 0.42, 2.1, TISSU); b('canape-dos', -4.33, 0.42, 1.6, 0.2, 0.45, 2.1, TISSU);
b('table-basse', -2.45, 0, 1.6, 0.6, 0.4, 1.0, CLAIR); b('meuble-tv', -2.4, 0, 3.25, 1.5, 0.45, 0.4, BOIS); b('ecran', -2.4, 0.5, 3.3, 1.2, 0.7, 0.06, 0x15181d);
// chambre
b('lit', 3.55, 0, -2.0, 1.85, 0.4, 1.5, BOIS); b('matelas', 3.55, 0.4, -2.0, 1.8, 0.18, 1.45, BLANC); b('couette', 3.2, 0.58, -2.0, 1.15, 0.06, 1.48, TISSU); b('oreiller', 4.2, 0.58, -2.0, 0.35, 0.1, 1.1, 0xdcd8cc);
b('chevet', 4.2, 0, -0.95, 0.4, 0.5, 0.4, CLAIR); b('armoire', 1.6, 0, -3.15, 1.6, 2.1, 0.6, BOIS);
// salle d'eau
b('douche', 3.9, 0, 2.9, 1.1, 0.08, 1.1, BLANC); b('paroi', 3.34, 0.08, 3.0, 0.04, 1.9, 0.9, 0x9cc3d0); b('lavabo', 4.2, 0.75, 1.4, 0.5, 0.15, 0.7, BLANC); b('pied', 4.25, 0, 1.4, 0.2, 0.75, 0.2, BLANC);
b('wc', 1.1, 0, 0.95, 0.45, 0.42, 0.6, BLANC);
export const BOITES = B;
