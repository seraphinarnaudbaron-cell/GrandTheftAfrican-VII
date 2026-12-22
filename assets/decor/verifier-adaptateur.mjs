// Damiens : vérifie chaque entrée de assets/decor/catalogue.json avec le VRAI adaptateur `decor` de Zinedine (src/import/decor.js,
// contrat de src/import/adapters.js, issue #245) : charge le GLB, construit avec les budgets par défaut, dit si l'objet est importé
// ou remplacé par le repli, avec ses chiffres. Ne modifie rien. Lancer depuis la racine du dépôt :
//   node assets/decor/verifier-adaptateur.mjs            (affiche)
//   node assets/decor/verifier-adaptateur.mjs --ecrire   (inscrit aussi le résultat réel dans le catalogue)
import fs from "fs";
globalThis.ProgressEvent ??= class ProgressEvent { constructor(t, i = {}) { this.type = t; Object.assign(this, i); } };

// Node n'a pas d'élément image : on fournit à GLTFLoader un `createImageBitmap` qui ne décode rien mais lit les VRAIES dimensions
// (WebP, PNG, JPEG), ce qui suffit au calcul de la mémoire de textures de l'adaptateur (src/import/adapt.js, `measure`).
function dimensions(b) {
  if (b.length > 24 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") {
    const t = b.toString("latin1", 12, 16);
    if (t === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (t === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (t === "VP8L") { const v = b.readUInt32LE(21); return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)]; }
  }
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b[0] === 0xff && b[1] === 0xd8) { let i = 2; while (i < b.length - 9) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); } }
  return [1, 1];
}
// Le chargeur teste la prise en charge de WebP avec `new Image()` (EXT_texture_webp) : on répond « oui ».
globalThis.self ??= globalThis;
globalThis.Image ??= class { constructor() { this.height = 1; } set src(_) { queueMicrotask(() => this.onload && this.onload()); } };
globalThis.createImageBitmap = async (blob) => { const [width, height] = dimensions(Buffer.from(await blob.arrayBuffer())); return { width, height, close() {} }; };
const THREE = await import("../../src/render/three.js");
const { GLTFLoader } = await import("../../src/import/vendor/GLTFLoader.js");
const { createAssets } = await import("../../src/import/adapters.js");
const { adaptDecor, decorFallback } = await import("../../src/import/decor.js");
const { measure } = await import("../../src/import/adapt.js");
const catalogue = JSON.parse(fs.readFileSync("assets/decor/catalogue.json", "utf8"));
const loader = new GLTFLoader();
const erreurs = new Map();
const load = (kind, e) => new Promise((ok) => {
  const buf = fs.readFileSync(`${e.dossier}/${e.fichier}`);
  loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), `${e.dossier}/`, (g) => ok(g.scene), (err) => { erreurs.set(e.id, String((err && err.message) || err).slice(0, 160)); ok(null); });
});
const A = createAssets({ load });
A.registerAdapter("decor", { adapt: adaptDecor, fallback: decorFallback });
A.addCatalogue("decor", catalogue);
await A.preload("decor");
let ko = 0;
const statuts = {};
for (const e of catalogue) {
  const o = A.build("decor", e.id, {});
  const m = measure(o), u = o.userData, s = u.size;
  const attendu = e.budget_adaptateur || "";
  const importe = u.external === true;
  const note = importe ? "importé" : "REPLI";
  const attenduH = e.taille_m && e.taille_m.h * (e.echelle || 1);
  const tailleOk = attenduH && Math.abs(s.h - attenduH) < 0.02 * Math.max(attenduH, 0.1);
  if (!importe && !erreurs.has(e.id)) { const sc = await load("decor", e); if (sc) { const q = measure(sc), uniq = e.instancier ? "instancié (300 tri, 2 appels, 2 tex)" : "unique (5 000 tri, 12 appels, 4 tex)"; console.log(`  (hors budget ${uniq} : source ${q.triangles} tri, ${q.meshes} maillages, ${q.textures} textures, ${q.textureMo} Mo de textures, plafond 12 Mo)`); } }
  if (!importe && erreurs.has(e.id)) console.log(`  (chargement impossible : ${erreurs.get(e.id)})`);
  console.log(`${e.id.padEnd(34)} ${note.padEnd(8)} ${String(m.triangles).padStart(6)} tri ${m.meshes} maillage(s) ${m.textures} tex | h ${s.h.toFixed(2)} (catalogue ${attenduH}) ${tailleOk ? "" : "ÉCART "}| collider ${u.collider && u.collider.type} | instancier=${u.instancier} | prévu: ${attendu.slice(0, 11)}`);
  statuts[e.id] = importe ? (u.instancier ? "instancie" : "unique") : "hors_budget";
  if (attendu.startsWith("instancie") && !importe) ko++;
}
console.log(JSON.stringify(A.stats()));
// `--ecrire` : inscrit le résultat réel dans le catalogue (champ `budget_adaptateur`), sauf pour les packs lus par noms de groupes.
if (process.argv.includes("--ecrire")) {
  for (const e of catalogue) if (!e.pack) e.budget_adaptateur = statuts[e.id];
  fs.writeFileSync("assets/decor/catalogue.json", JSON.stringify(catalogue, null, 2) + "\n");
  console.log("budget_adaptateur écrit dans assets/decor/catalogue.json");
}
if (ko) { console.log(`${ko} entrée(s) prévue(s) dans le budget mais remplacée(s) par le repli`); process.exitCode = 1; }
