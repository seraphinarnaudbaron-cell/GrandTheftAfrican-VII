// Damiens : fusionne un GLB à plusieurs pièces et matériaux unis (ex. un prop de Forma) en UN maillage et UN matériau
// à couleurs de sommet (COLOR_0), pour l'instanciation : 1 appel de rendu au lieu d'un par matériau ou par pièce (budget `decor
// instancier` de src/import/adapters.js : 300 triangles, 2 appels, 2 textures). La couleur de base de chaque matériau devient la
// couleur des sommets ; le matériau final est mat (rugosité 0,65, non métallique) : les différences métal / bois sont perdues,
// ainsi que les pièces séparables. Ne convient pas aux matériaux texturés (les textures sont ignorées).
//   node fusion-couleurs.mjs <entree.glb> <sortie.glb> [nom=instance]
// Dépendances (hors dépôt) : @gltf-transform/core, extensions, functions (voir arbres-lod.mjs).
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { flatten, join, prune } from "@gltf-transform/functions";
const [src, out, nom = "instance"] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const buffer = doc.getRoot().listBuffers()[0];
const unie = doc.createMaterial(nom).setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0).setRoughnessFactor(0.65);
let textures = 0;
for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
  const m = prim.getMaterial();
  if (m && m.getBaseColorTexture()) textures++;
  const c = m ? m.getBaseColorFactor() : [1, 1, 1, 1];
  const n = prim.getAttribute("POSITION").getCount();
  const arr = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) arr.set(c, i * 4);
  prim.setAttribute("COLOR_0", doc.createAccessor().setType("VEC4").setArray(arr).setBuffer(buffer));
  prim.setMaterial(unie);
}
await doc.transform(flatten(), join(), prune());
for (const n of doc.getRoot().listNodes()) if (n.getMesh()) n.setName(nom);
await io.write(out, doc);
console.log(JSON.stringify({ out, materiaux_texturés_ignorés: textures, maillages: doc.getRoot().listMeshes().length, materiaux: doc.getRoot().listMaterials().length }));
