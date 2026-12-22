// Alain : recentre un .glb : origine au CENTRE DU PIED (x, z = centre de la boîte englobante, y = 0 au point le plus bas).
// Ajoute un nœud parent avec la translation voulue (les sommets ne sont pas touchés, donc pas de perte de précision).
//   node recentre.mjs <entree.glb> <sortie.glb>      (sortie = entrée pour écraser)
// Dépendances (hors dépôt) : @gltf-transform/core, extensions, functions ; à copier à côté de node_modules (voir prepare.mjs).
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { getBounds } from "@gltf-transform/functions";

const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error("usage : node recentre.mjs <entree.glb> <sortie.glb>"); process.exit(2); }
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const scene = doc.getRoot().listScenes()[0];
const b = getBounds(scene);
const t = [-(b.min[0] + b.max[0]) / 2, -b.min[1], -(b.min[2] + b.max[2]) / 2];
const wrap = doc.createNode("pied").setTranslation(t);
for (const c of scene.listChildren()) { scene.removeChild(c); wrap.addChild(c); }
scene.addChild(wrap);
await io.write(out, doc);
const a = getBounds(doc.getRoot().listScenes()[0]);
console.log(JSON.stringify({ out, decalage: t.map((v) => +v.toFixed(3)), taille: a.max.map((v, i) => +(v - a.min[i]).toFixed(3)), min: a.min.map((v) => +v.toFixed(3)), max: a.max.map((v) => +v.toFixed(3)) }));
