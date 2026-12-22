// Alain : découpe un pack de bâtiments (plusieurs bâtiments dans une scène glTF) en un modèle par bâtiment.
// Chaque bâtiment est recentré : origine au CENTRE DU PIED (x, z = centre de la boîte, y = 0 au point le plus bas).
//   node decoupe-pack.mjs <dossier-avec-scene.gltf> <dossier-sortie> <nom-du-noeud-parent> [regex-des-enfants=.*]
//   SCALE=0.2 : facteur d'échelle appliqué à chaque bâtiment (pour les modèles livrés à une échelle fausse) ; 1 par défaut.
//   exemple (Old Concrete Building Pack) : node decoupe-pack.mjs raw/old-concrete-building-pack sortie RootNode "^building"
// Écrit <sortie>/<enfant>/scene.gltf (+ .bin, textures) ; passer ensuite chaque dossier à src/import/tools/prepare.mjs.
// Dépendances (hors dépôt) : @gltf-transform/core, extensions, functions ; à copier à côté de node_modules (voir prepare.mjs).
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { getBounds, prune, dedup } from "@gltf-transform/functions";
import fs from "fs";

const [src, out, parentName, pattern = ".*"] = process.argv.slice(2);
if (!src || !out || !parentName) { console.error("usage : node decoupe-pack.mjs <dossier-source> <dossier-sortie> <noeud-parent> [regex]"); process.exit(2); }
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const find = (d) => d.getRoot().listNodes().find((n) => n.getName() === parentName);
const names = find(await io.read(`${src}/scene.gltf`))?.listChildren().map((n) => n.getName()).filter((n) => new RegExp(pattern).test(n)) ?? [];
if (!names.length) { console.error("aucun enfant trouvé sous", parentName); process.exit(1); }

for (const name of names) {
  const doc = await io.read(`${src}/scene.gltf`);                      // document neuf à chaque bâtiment
  const parent = find(doc);
  for (const n of parent.listChildren()) if (n.getName() !== name) n.dispose();
  const scene = doc.getRoot().listScenes()[0];
  const b = getBounds(scene);                                           // boîte monde du seul bâtiment restant
  const k = Number(process.env.SCALE || 1);
  const wrap = doc.createNode(`${name}_pied`).setScale([k, k, k]).setTranslation([-k * (b.min[0] + b.max[0]) / 2, -k * b.min[1], -k * (b.min[2] + b.max[2]) / 2]);
  for (const c of scene.listChildren()) { scene.removeChild(c); wrap.addChild(c); }
  scene.addChild(wrap);
  await doc.transform(prune(), dedup());
  const dir = `${out}/${name.replace(/[^a-z0-9]+/gi, "_").toLowerCase()}`;
  fs.mkdirSync(dir, { recursive: true });
  await io.write(`${dir}/scene.gltf`, doc);
  const a = getBounds(doc.getRoot().listScenes()[0]);
  console.log(JSON.stringify({ dossier: dir, taille: a.max.map((v, i) => +(v - a.min[i]).toFixed(3)), ymin: +a.min[1].toFixed(3) }));
}
