// Damiens : convertit un GLB au format « spéculaire-glossiness » (KHR_materials_pbrSpecularGlossiness, fréquent sur Sketchfab) vers le
// format standard métal-rugosité. Le chargeur du dépôt (src/import/vendor/GLTFLoader.js) ne gère pas l'ancienne extension : sans cette
// conversion l'objet perd ses textures de couleur. Textures recompressées en WebP 512 px. Vérifie que chaque matériau garde une texture de couleur.
//   node convertir-metal-rugosite.mjs <entree.glb> <sortie.glb>
// Dépendances (hors dépôt) : @gltf-transform/core, extensions, functions, sharp (voir arbres-lod.mjs).
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { metalRough, prune, dedup, textureCompress } from "@gltf-transform/functions";
import sharp from "sharp";
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
await doc.transform(metalRough(), prune(), dedup(), textureCompress({ encoder: sharp, targetFormat: "webp", resize: [512, 512], quality: 80 }));
// vérification : chaque matériau a une texture de couleur de base ?
const mats = doc.getRoot().listMaterials();
const avec = mats.filter((m) => m.getBaseColorTexture()).length;
await io.write(process.argv[3], doc);
console.log(JSON.stringify({ materiaux: mats.length, avec_texture_couleur: avec, extensions: doc.getRoot().listExtensionsUsed().map((e) => e.extensionName), textures: doc.getRoot().listTextures().length }));
