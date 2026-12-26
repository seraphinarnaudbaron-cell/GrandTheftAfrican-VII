// Chargeur commun des façades du Vercors (Ev). Lit les `../<nom>/facades.json` et repeint les maillages de Gaspard (couleurs de sommets),
// sans modifier son code : mêmes lots, mêmes appels de dessin. Format : claude/batiments-vercors.md. `materiau` est lu mais pas encore rendu.
// Pour ajouter une livraison : mettre le nom du dossier dans `livraisons.json` (les lettres ge…gu, bâtiments reconnaissables, passent en dernier).
import { ajouterBatiment } from "../../buildings/vercors/roofs.js";
import { LOTS } from "../../buildings/vercors/index.js";
import { hex } from "../../buildings/vercors/codes.js";

export const PRIORITAIRES = ["ge", "gi", "go", "gu"];
const HEX = /^#[0-9a-fA-F]{6}$/;
const CHEMINEE = hex(0x807268); // même valeur que COULEUR_CHEMINEE (roofs.js, non exportée)

/** Fusionne [{nom, data}] : les bâtiments reconnaissables l'emportent sur les secteurs. Couleurs invalides ignorées. */
export function fusionner(livraisons) {
  const out = new Map(), rang = (n) => (PRIORITAIRES.includes(n) ? 1 : 0);
  for (const { nom, data } of [...livraisons].sort((a, b) => rang(a.nom) - rang(b.nom))) {
    for (const [k, v] of Object.entries(data?.batiments ?? {})) {
      const mur = HEX.test(v?.mur) ? v.mur : null, toit = HEX.test(v?.toit) ? v.toit : null;
      if (/^\d+$/.test(k) && (mur || toit)) out.set(Number(k), { ...out.get(Number(k)), ...(mur && { mur }), ...(toit && { toit }) });
    }
  }
  return out;
}

/** Repeint un lot. Retourne le nombre de bâtiments repeints, ou -1 si la géométrie ne correspond plus au découpage attendu. */
export function repeindre(mesh, terrain, emprises, debut, choix) {
  const g = mesh.geometry, pos = g.getAttribute("position"), col = g.getAttribute("color"), nor = g.getAttribute("normal");
  const plages = []; let n = 0;
  emprises.forEach((b, i) => { const T = { pos: [], col: [] }; ajouterBatiment(T, terrain, b); const c = T.pos.length / 3; if (choix.has(debut + i)) plages.push([n, c, choix.get(debut + i)]); n += c; });
  if (n !== pos.count) return -1;
  for (const [a, c, f] of plages) {
    const mur = f.mur && hex(f.mur), toit = f.toit && hex(f.toit);
    let bas = Infinity; for (let i = a; i < a + c; i++) bas = Math.min(bas, pos.getY(i));
    for (let i = a; i < a + c; i++) {
      if (Math.abs(col.getX(i) - CHEMINEE[0]) < 1e-5 && Math.abs(col.getY(i) - CHEMINEE[1]) < 1e-5 && Math.abs(col.getZ(i) - CHEMINEE[2]) < 1e-5) continue;
      const ny = nor.getY(i), rgb = Math.abs(ny) < 0.01 ? mur : toit;
      if (!rgb) continue;
      const k = Math.abs(ny) < 0.01 ? (pos.getY(i) - bas < 1e-3 ? 0.88 : 1) : (ny < 0 ? 0.6 : 1); // pied de mur et sous-face assombris, comme Gaspard
      col.setXYZ(i, rgb[0] * k, rgb[1] * k, rgb[2] * k);
    }
  }
  col.needsUpdate = true;
  return plages.length;
}

const lire = async (chemin) => { try { const r = await fetch(new URL(chemin, import.meta.url)); return r.ok ? await r.json() : null; } catch { return null; } };
let game = null, choix = null, lot = 0, stats = null;

export async function init(g) {
  game = g; choix = null; lot = 0; stats = { demandes: 0, repeints: 0, lotsFaits: 0, erreurs: 0 };
  if (!g.terrain?.real?.batiments?.length) return; // hors ?carte=vercors
  g.vercorsFacades = { getStats: () => stats };
  lire("./livraisons.json").then(async (noms) => {
    const l = await Promise.all((noms ?? []).map(async (nom) => ({ nom, data: await lire(`../${nom}/facades.json`) })));
    if (game !== g) return;
    stats.erreurs += l.filter((x) => !x.data).length + (noms ? 0 : 1);
    choix = fusionner(l); stats.demandes = choix.size;
  });
}

/** Un lot par image, dès que Gaspard l'a construit. */
export function update() {
  if (!choix?.size || lot >= LOTS) return;
  const mesh = game.vercorsBatiments?.getGroup()?.children[lot];
  if (!mesh) return;
  const liste = game.terrain.real.batiments, a = Math.floor((lot * liste.length) / LOTS), b = Math.floor(((lot + 1) * liste.length) / LOTS);
  const n = repeindre(mesh, game.terrain, liste.slice(a, b), a, choix);
  if (n < 0) stats.erreurs++; else stats.repeints += n;
  lot++; stats.lotsFaits = lot;
}

export function dispose() { if (game?.vercorsFacades) delete game.vercorsFacades; game = null; choix = null; }
export default { init, update, dispose };
