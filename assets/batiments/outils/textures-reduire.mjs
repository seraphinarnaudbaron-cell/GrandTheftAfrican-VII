// Alain : réduit à 512 px (WebP) les textures d'un .glb qui ne servent PAS de couleur de base (rugosité/métal, normales, émission),
// pour tenir le budget de mémoire de textures de l'adaptateur de Zinedine (12 Mo par exemplaire, src/import/adapters.js).
//   node textures-reduire.mjs <entree.glb> <sortie.glb>
// Écrit aussi sur stdout {fichier, memoire_textures_mo} (estimation : largeur x hauteur x 4 octets x 4/3 pour les mipmaps).
// Dépendances (hors dépôt) : @gltf-transform/core, extensions, functions, sharp (voir prepare.mjs).
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { textureCompress } from "@gltf-transform/functions";
import sharp from "sharp";
const [src, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const base = new Set(doc.getRoot().listMaterials().map(m => m.getBaseColorTexture()).filter(Boolean));
// Si la couleur de base elle-même dépasse le budget (plusieurs textures de base de 1 024 px), on garde en 1 024 px celle du matériau
// qui porte le plus de triangles et on passe les autres de base en 512 px.
const tri = new Map();
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const mat = p.getMaterial(), i = p.getIndices(); if (mat) tri.set(mat, (tri.get(mat) || 0) + (i ? i.getCount() : p.getAttribute("POSITION").getCount()) / 3); }
let garde = null;
if (base.size > 1) { let best = -1; for (const [mat, n] of tri) { const t = mat.getBaseColorTexture(); if (t && n > best) { best = n; garde = t; } } }
const reduire = (t) => t !== garde;
for (const t of doc.getRoot().listTextures()) {
  const s = t.getSize(); if (!s || s[0] <= 512 || !reduire(t) || (base.has(t) && base.size === 1)) continue;
  const img = await sharp(Buffer.from(t.getImage())).resize(512, 512).webp({ quality: 85 }).toBuffer();
  t.setImage(new Uint8Array(img)).setMimeType("image/webp");
}
await io.write(out, doc);
let mo = 0; for (const t of doc.getRoot().listTextures()) { const s = t.getSize(); if (s) mo += s[0] * s[1] * 4 * (4 / 3) / 1048576; }
console.log(JSON.stringify({ fichier: out, textures: doc.getRoot().listTextures().length, de_base: base.size, memoire_textures_mo: +mo.toFixed(1) }));
