// Wa : pose les clôtures du secteur E6 (objets.json) sur la carte du Vercors seulement, avec le chargeur de secteurs de Derrick (#347)
// auquel on passe les pièces de assets/decor/wa/ (ses PROPS n'ont pas de clôtures). Aucun effet sur Baie-Nova.
import { loadSecteurs, buildSecteurs } from '../loader/secteurs.js';
import { addColliders, boxesAlong } from '../../../city/add-colliders.js';
import { PIECES } from '../../../../../assets/decor/wa/pieces.mjs';

const HAUTEUR = { wa_cloture_bois: 1.05, wa_cloture_lisses: 1.1, wa_grillage: 1.5, wa_muret_pierre: 0.83, wa_pilier_pierre: 1.35, wa_portail_bois: 1.4, wa_portail_metal: 1.7, wa_haie: 1.62, wa_palissade: 2.05 };
const DEMI = { wa_portail_bois: 1.6, wa_portail_metal: 1.6, wa_pilier_pierre: 0.3 };
/** Boîtes de collision d'une pièce (découpées le long de son axe, car les rangées sont obliques). */
export function boites(o, sol) {
  const d = DEMI[o.modele] ?? 1, c = Math.cos(o.rot), s = Math.sin(o.rot), y = sol(o.x, o.z);
  return boxesAlong(o.x - c * d, o.z + s * d, o.x + c * d, o.z - s * d, { y: y - 0.3, h: HAUTEUR[o.modele] + 0.3, t: o.modele === 'wa_haie' ? 0.8 : 0.25, step: 0.5 });
}
let collisions = null, groupe = null, maj = null, game = null, acc = 0;
export function init(g) {
  game = g; if (!g.terrain?.real || !g.render?.addToScene) return;   // `terrain.real` n'existe que sur ?carte=vercors
  (async () => {
    const secteurs = await loadSecteurs({ base: new URL('../', import.meta.url).href, ids: ['E6'] });
    const z = buildSecteurs({ secteurs, terrain: g.terrain, props: PIECES, rendu: { cellule_m: 500, variantes: Object.fromEntries(Object.keys(PIECES).map((k) => [k, 1])) } });   // budget rural : 1 variante, cellules de 500 m (budget-secteurs.md)
    if (game !== g || !z.stats.instances) return;
    z.group.name = 'sector-E6'; g.render.addToScene(z.group, { castShadow: false, receiveShadow: false });
    groupe = z.group; maj = z.update; collisions = addColliders(g, secteurs.E6.objets.flatMap((o) => boites(o, (x, zz) => g.terrain.getHeightAt(x, zz))));
    g.secteurE6 = { stats: z.stats, collisions: collisions.added };
  })().catch((e) => console.warn('[secteur E6] aucune clôture posée :', e.message ?? e));
}
export function update(dt) {
  if (!maj || !game?.render?.camera) return;
  acc += dt; if (acc < 0.1) return; acc = 0; maj(game.render.camera.position);
}
export function dispose() { collisions?.remove(); collisions = null; groupe?.parent?.remove(groupe); groupe?.traverse((o) => o.geometry?.dispose?.()); groupe = maj = game = null; }
