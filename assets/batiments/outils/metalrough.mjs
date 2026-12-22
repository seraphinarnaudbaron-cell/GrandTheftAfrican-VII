// Alain : convertit les matériaux « spéculaire-glossy » (KHR_materials_pbrSpecularGlossiness) d'un glTF en métal-rugosité.
// Pourquoi : le chargeur glTF de Three.js r160 du dépôt (src/import/vendor/GLTFLoader.js) ne lit plus cette extension :
// le modèle s'affiche alors SANS sa texture (gris uni). Constaté le 2026-12-11 sur `chicago_buildings`.
//   node metalrough.mjs <dossier-avec-scene.gltf> <dossier-sortie>
// Écrit <sortie>/scene.gltf (+ .bin, textures). Dépendances (hors dépôt) : @gltf-transform/core, extensions, functions
// (à copier à côté de node_modules, voir src/import/tools/prepare.mjs).
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { metalRough } from "@gltf-transform/functions";
import fs from "fs";

const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error("usage : node metalrough.mjs <dossier-source> <dossier-sortie>"); process.exit(2); }
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(`${src}/scene.gltf`);
const avant = doc.getRoot().listExtensionsUsed().map((e) => e.extensionName);
await doc.transform(metalRough());
fs.mkdirSync(out, { recursive: true });
await io.write(`${out}/scene.gltf`, doc);
console.log(JSON.stringify({ out, extensions_avant: avant, extensions_apres: doc.getRoot().listExtensionsUsed().map((e) => e.extensionName), materiaux: doc.getRoot().listMaterials().length }));
