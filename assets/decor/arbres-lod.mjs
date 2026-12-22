// Damiens : extrait d'un pack d'arbres à LOD (ex. fir-trees-pack) un .glb où CHAQUE ARBRE reste un objet distinct.
// Pour chaque arbre N : un groupe `<prefixe>_N_lod2` (écorce + branches du niveau LOD choisi) et un groupe `<prefixe>_N_billboard`,
// recentrés pour que le pied de l'arbre soit à l'origine (x, z au centre de l'emprise, y = base). Le billboard est centré sur sa propre emprise
// avec la même base y que l'arbre : les deux se superposent. Textures réduites (WebP, côté max donné) et partagées entre les arbres.
//   node arbres-lod.mjs <dossier-avec-scene.gltf> <sortie.glb> [LOD=2] [texture_max=512] [prefixe=fir] [noms=index|origine] [ratio=1] [erreur=0.03] [masse=0] [masse_erreur=0.2]
//   masse = ratio (ex. 0.15) : ajoute pour chaque arbre dont le feuillage dépasse 1 000 triangles un groupe `<prefixe>_N_mass`, version de masse :
//   feuillage seul (sans tronc), UN maillage et UN matériau (partagé par toutes les variantes), simplifié au ratio donné. Pour l'instanciation
//   de masse : 1 appel de rendu par variante au lieu de 2.
//   ratio < 1 : allège aussi la géométrie (meshoptimizer, ratio de triangles conservés, erreur tolérée) ; les billboards et les très petits
//   maillages gardent leurs triangles tant que l'erreur tolérée l'impose (à vérifier dans le journal : triangles avant / après).
//   noms=origine : le groupe prend le nom du nœud d'origine nettoyé (ex. Big_oak_tree__001 -> oak_big_001) au lieu d'un numéro.
//   Les nœuds du pack sans maillage du LOD demandé ni billboard (sol à damier, personnage de référence…) sont ignorés.
// Dépendances (hors dépôt) : @gltf-transform/core, extensions, functions, sharp (voir prepare.mjs).
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, weld, simplify, prune, getBounds, textureCompress, quantize, mergeDocuments } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
const [src, out, lod = "2", tex = "512", pre = "fir", noms = "index", ratio = "1", erreur = "0.03", masse = "0", masseErreur = "0.2"] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(`${src}/scene.gltf`);
const scene = doc.getRoot().listScenes()[0];
const root = doc.getRoot().listNodes().find((n) => n.getName() === "RootNode");
const arbres = root.listChildren();
const near = new RegExp(`LOD${lod}(?!\\d)`), far = /Billboard/i;
const meshNodes = (n) => { const r = []; n.traverse((x) => { if (x.getMesh()) r.push(x); }); return r; };
const jeu = [];
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/_?oak_tree_?/, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
const ignores = [];
arbres.forEach((a) => {
  const mn = meshNodes(a);
  const pres = mn.filter((x) => near.test(x.getName())), loin = mn.filter((x) => far.test(x.getName()));
  if (!pres.length && !loin.length) { ignores.push(a.getName()); return; }
  const id = noms === "origine" ? slug(a.getName()) : String(jeu.length + 1);
  jeu.push({ i: id, pres, loin, world: new Map(mn.map((x) => [x, x.getWorldMatrix().slice()])) });
});
const groupes = [];
for (const t of jeu) {
  const gp = doc.createNode(`${pre}_${t.i}_lod${lod}`), gl = doc.createNode(`${pre}_${t.i}_billboard`);
  scene.addChild(gp); scene.addChild(gl);
  for (const x of t.pres) { gp.addChild(x); x.setMatrix(t.world.get(x)); }
  for (const x of t.loin) { gl.addChild(x); x.setMatrix(t.world.get(x)); }
  // chaque groupe est centré sur SA propre emprise (le pack d'origine pose les billboards 10 m derrière leur arbre) ;
  // la base (y = 0) vient du LOD détaillé pour que le billboard et l'arbre aient le même sol.
  const b = getBounds(gp), bl = getBounds(gl);
  const dy = -b.min[1];
  gp.setTranslation([-(b.min[0] + b.max[0]) / 2, dy, -(b.min[2] + b.max[2]) / 2]);
  gl.setTranslation([-(bl.min[0] + bl.max[0]) / 2, dy, -(bl.min[2] + bl.max[2]) / 2]);
  groupes.push({ nom: gp.getName(), taille: [0, 1, 2].map((k) => +(b.max[k] - b.min[k]).toFixed(3)) });
}
scene.removeChild(doc.getRoot().listNodes().find((n) => n.getName() === "Sketchfab_model") || root);

// --- Version de masse : feuillage seul, un maillage, un matériau, simplifié (document séparé puis fusionné) ---
if (Number(masse) > 0) {
  await MeshoptSimplifier.ready;
  const doc2 = await io.read(`${src}/scene.gltf`);
  const sc2 = doc2.getRoot().listScenes()[0];
  const root2 = doc2.getRoot().listNodes().find((n) => n.getName() === "RootNode");
  const feuillage = /brunch|branch|leaf|leaves|foliage|needle|frond/i;
  const trisNode = (x) => { let t = 0; for (const p of x.getMesh().listPrimitives()) { const i = p.getIndices(); t += (i ? i.getCount() : p.getAttribute("POSITION").getCount()) / 3; } return t; };
  const estFeuille = (x) => x.getMesh().listPrimitives().some((p) => feuillage.test(p.getMaterial()?.getName() || ""));
  let k = 0;
  for (const a of root2.listChildren()) {
    const mn = meshNodes(a);
    const pres = mn.filter((x) => near.test(x.getName()));
    if (!pres.length) continue;
    const id = noms === "origine" ? slug(a.getName()) : String(++k);
    const world = new Map(pres.map((x) => [x, x.getWorldMatrix().slice()]));
    const feuilles = pres.filter(estFeuille);
    const tri = feuilles.reduce((t, x) => t + trisNode(x), 0);
    if (tri <= 1000) continue;
    const gm = doc2.createNode(`${pre}_${id}_mass`); sc2.addChild(gm);
    for (const x of pres) { gm.addChild(x); x.setMatrix(world.get(x)); }
    const b = getBounds(gm); // emprise tronc + feuillage : même pied que le groupe lod
    for (const x of pres.filter((y) => !estFeuille(y))) x.dispose();
    gm.setTranslation([-(b.min[0] + b.max[0]) / 2, -b.min[1], -(b.min[2] + b.max[2]) / 2]);
  }
  sc2.removeChild(doc2.getRoot().listNodes().find((n) => n.getName() === "Sketchfab_model") || root2);
  await doc2.transform(dedup(), prune(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Number(masse), error: Number(masseErreur), lockBorder: false }), prune());
  const avantFusion = doc.getRoot().listScenes().length;
  mergeDocuments(doc, doc2);
  const bufs = doc.getRoot().listBuffers(); // un GLB n'accepte qu'un seul tampon : tout dans le premier
  for (const a of doc.getRoot().listAccessors()) a.setBuffer(bufs[0]);
  for (const b of bufs.slice(1)) b.dispose();
  const scenes = doc.getRoot().listScenes();
  const extra = scenes[scenes.length - 1];
  for (const c of extra.listChildren()) { extra.removeChild(c); scene.addChild(c); }
  extra.dispose();
}
await MeshoptSimplifier.ready;
const tri = () => { let t = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const i = p.getIndices(); t += (i ? i.getCount() : p.getAttribute("POSITION").getCount()) / 3; } return Math.round(t); };
await doc.transform(dedup(), prune());
const avant = tri();
if (Number(ratio) < 1) await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Number(ratio), error: Number(erreur), lockBorder: false }));
const apres = tri();
await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: "webp", resize: [Number(tex), Number(tex)], quality: 80 }), quantize());
await io.write(out, doc);
console.log(JSON.stringify({ out, arbres: jeu.length, ignores, triangles: { avant, apres }, tailles: groupes }));
