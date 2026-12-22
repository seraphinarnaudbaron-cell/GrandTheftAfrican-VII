// Alain : fait d'un .glb de Forma un modèle à UN SEUL matériau et UN SEUL maillage : la couleur de chaque matériau passe dans l'attribut COULEUR_0
// (couleurs de sommets), tous les maillages sont soudés en un. Un bâtiment coûte alors 1 appel de dessin au lieu de 5 à 8 (plafond collectif de Boris :
// 60 appels pour tous les bâtiments importés du champ). Les vitres deviennent opaques (sombres) : pas de transparence, donc aucun tri ni appel en plus.
//   node fusion-couleurs.mjs <entree.glb> <sortie.glb>
// Dépendances (hors dépôt) : @gltf-transform/core, extensions, functions ; copier ce fichier à côté de node_modules (voir forma-build.sh).
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { flatten, join, prune } from "@gltf-transform/functions";
const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error("usage : node fusion-couleurs.mjs <entree.glb> <sortie.glb>"); process.exit(2); }
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const lin2srgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
// recentre.mjs a posé le décalage du pied sur un nœud « pied » ; flatten() va le cuire dans les sommets : on le note dans les extras de la scène
// (`decalage_pied`) pour que ajoute-forma.mjs retrouve les coordonnées des entrées.
const pied = doc.getRoot().listNodes().find((n) => n.getName() === "pied"); const decalage = pied ? pied.getTranslation() : [0, 0, 0];
const unique = doc.createMaterial("batiment").setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(0.9).setMetallicFactor(0);
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
  const mat = p.getMaterial(); const f = mat ? mat.getBaseColorFactor() : [0.7, 0.7, 0.7, 1];
  const pos = p.getAttribute("POSITION"); const n = pos.getCount();
  const sombre = mat && mat.getAlphaMode() === "BLEND";                       // vitre : opaque, un peu sombre
  const c = sombre ? [f[0] * 0.8, f[1] * 0.8, f[2] * 0.8] : [f[0], f[1], f[2]];
  const arr = new Float32Array(n * 4); for (let i = 0; i < n; i++) { arr[i * 4] = c[0]; arr[i * 4 + 1] = c[1]; arr[i * 4 + 2] = c[2]; arr[i * 4 + 3] = 1; }
  p.setAttribute("COLOR_0", doc.createAccessor().setType("VEC4").setArray(arr));  // COLOR_0 est lu en linéaire par glTF : les facteurs de matériau le sont déjà
  p.setMaterial(unique);
}
await doc.transform(prune(), flatten(), join({ keepNamed: false }), prune());
doc.getRoot().getDefaultScene().setExtras({ decalage_pied: decalage.map((v) => +v.toFixed(4)) });
await io.write(out, doc);
const t = doc.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives().length, 0);
console.log(JSON.stringify({ out, maillages: doc.getRoot().listMeshes().length, primitives: t, materiaux: doc.getRoot().listMaterials().length }));
