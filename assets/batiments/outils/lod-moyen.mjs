// Alain : fabrique le niveau de détail MOYEN (Boris : <= 800 triangles, de 150 à 500 m) d'un .glb de bâtiment.
//   node lod-moyen.mjs <entree.glb> <sortie.glb> [triangles-cibles=800]
// Soude les sommets, simplifie (meshoptimizer, erreur libre, bords non verrouillés), réduit les textures à 256 px (WebP) et écrit un .glb.
// Dépendances (hors dépôt) : npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp ;
// copier ce fichier à côté de node_modules et l'y lancer.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { weld, simplify, prune, textureCompress } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";

const [src, out, cible = "800"] = process.argv.slice(2);
if (!src || !out) { console.error("usage : node lod-moyen.mjs <entree.glb> <sortie.glb> [cible]"); process.exit(2); }
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const compte = () => { let t = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const i = p.getIndices(); t += (i ? i.getCount() : p.getAttribute("POSITION").getCount()) / 3; } return Math.round(t); };
const avant = compte();
await MeshoptSimplifier.ready;
if (avant > +cible) {
  // Sans normales les sommets se soudent sur la seule position (GLTFLoader passe alors en ombrage plat, ce qui convient à de l'architecture) :
  // c'est ce qui permet de descendre sous 800 sur des façades à arêtes vives.
  if (process.env.SANS_NORMALES) for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const n = p.getAttribute("NORMAL"); if (n) { p.setAttribute("NORMAL", null); } }
  await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: +cible / avant, error: +(process.env.ERR ?? 0.2), lockBorder: false }));
}
await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: "webp", resize: [256, 256] }));
await io.write(out, doc);
console.log(JSON.stringify({ out, avant, apres: compte() }));
