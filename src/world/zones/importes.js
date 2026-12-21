// Arbres IMPORTÉS du module « zones » (Ben, #336) : pose les modèles du catalogue de décor (chênes `oak_trees`, sapins `fir_trees`) à la place
// des arbres procéduraux de `src/art/props/trees.js`, pour les mêmes entrées des fichiers de zone (campagne, collines, arbres de la Basse-Ville).
//
// Pourquoi pas `assets.build("decor", id)` : les paquets contiennent 9 ou 17 arbres superposés à l'origine et dépassent le budget d'un décor
// instancié (300 triangles, 2 appels) ; l'adaptateur rendrait donc la boîte de repli. On lit la SOURCE chargée (`assets.sources`, jamais modifiée)
// et on instancie directement un arbre du paquet, avec `makeInstancedGridFromObject` (Boris, src/render/lod.js) : matériaux partagés avec la source.
//
// Deux niveaux de détail par arbre, choisis par distance, jamais les deux à la fois sur un même arbre proche en forme :
//   - LOIN : le billboard du même arbre (20 à 28 triangles, un maillage), cellules de 500 m, masquage à 700 m, comme le reste de la zone ;
//   - PROCHE : le modèle détaillé (chêne `_lod2` : 2 maillages ; sapin `_mass` : 1 maillage), cellules de 100 m, affiché de la plus proche à la plus
//     lointaine tant que le total reste sous `triangles_proches_max` et à moins de `rayon_proche_m`. Le plafond de triangles est donc tenu partout,
//     y compris au milieu d'une forêt dense : au-delà, il ne reste que les billboards.
// Les arbres procéduraux de l'asset remplacé sont masqués par index.js ; sans modèle chargé (pas de Zinedine, fichier absent), rien ne change.
import * as THREE from "../../render/three.js";
import { makeInstancedGrid } from "../../render/lod.js";
import { adaptDecor } from "../../import/decor.js";

/** Quel arbre importé remplace quel asset procédural. `proche` / `loin` = noms de nœuds du glTF du paquet (voir assets/decor/catalogue.json, `objets`).
 *  `eclat` : facteur de luminosité du feuillage (matériaux à alpha, billboards compris, pour que le changement de niveau de détail ne se voie pas). Les textures du paquet sont sombres
 *  (feuillage moyen sRGB 71, 88, 46 soit une luminance linéaire de 0,085 ; sapin 0,071) face aux arbres procéduraux (environ 0,2) : sans cela le feuillage ressort presque noir (retour de D2 sur #336). */
export const ARBRES_IMPORTES = {
  tree_broadleaf: { pack: "oak_trees", eclat: 2.1, variantes: [
    { proche: "oak_medium_001_lod2", loin: "oak_medium_001_billboard" },
    { proche: "oak_medium_003_lod2", loin: "oak_medium_003_billboard" },
    { proche: "oak_small_002_lod2", loin: "oak_small_002_billboard" },
  ] },
  tree_conifer: { pack: "fir_trees", eclat: 2.0, variantes: [
    { proche: "fir_1_mass", loin: "fir_1_billboard" },
    { proche: "fir_2_mass", loin: "fir_2_billboard" },
    { proche: "fir_3_mass", loin: "fir_3_billboard" },
  ] },
};

export const REGLE_IMPORTES = { cellule_proche_m: 100, rayon_proche_m: 150, triangles_proches_max: 60000, cellule_loin_m: 500, masquage_loin_m: 700 };

/** Géométrie d'un maillage du paquet, cuite dans le repère de la scène (matrice monde du maillage dans la source).
 *  Deux pièges des GLB allégés, trouvés en jeu (#336) : (1) chaque arbre est décalé (groupe à x = -234, enfants à x = +234 : le pied tombe à l'origine dans le MONDE de la scène),
 *  donc on cuit avec la matrice monde et non la matrice relative au groupe ; (2) les positions sont QUANTIFIÉES (entiers normalisés, l'échelle du nœud rend la taille réelle) :
 *  `applyMatrix4` y écrase toute valeur au-delà de ±1, on les passe donc en décimaux (Float32) AVANT d'appliquer la matrice. La géométrie source n'est jamais modifiée. */
function geometrieMonde(o) {
  const g = o.geometry.clone(), p = g.attributes.position;
  if (p && !(p.array instanceof Float32Array && !p.isInterleavedBufferAttribute)) {
    const f = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { f[i * 3] = p.getX(i); f[i * 3 + 1] = p.getY(i); f[i * 3 + 2] = p.getZ(i); }
    g.setAttribute("position", new THREE.BufferAttribute(f, 3));
  }
  return g.applyMatrix4(o.matrixWorld);
}
/** Un `makeInstancedGrid` par maillage de l'arbre (tronc, feuillage : 1 appel de dessin chacun par cellule visible), matériaux partagés avec la source. */
function grilleDepuisArbre(node, transforms, opts = {}) {
  node.updateMatrixWorld(true);
  const group = new THREE.Group(); group.name = opts.name || "arbre"; group.userData.parts = 0;
  const possedees = [];
  node.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const geo = geometrieMonde(o); possedees.push(geo);
    group.add(makeInstancedGrid(geo, o.material, transforms, { ...opts, name: `${group.name}:${o.name || group.userData.parts}` })); group.userData.parts++;
  });
  group.userData.dispose = () => { for (const g of possedees) g.dispose(); };
  return group;
}
const triGeo = (g) => (g.index ? g.index.count : (g.attributes.position?.count ?? 0)) / 3;
const triObjet = (o) => { let n = 0; o.traverse((m) => { if (m.isMesh && m.geometry) n += triGeo(m.geometry); }); return Math.round(n); };

/** Matériau du jeu à partir de celui du modèle, toujours sur une COPIE (la source de Zinedine n'est jamais modifiée) :
 *  - métal = 1 sans carte de métal (défaut d'export fréquent) : noir sans carte de reflets ; traité en diélectrique, comme `dielectrique()` de src/import/env.js ;
 *  - mélange alpha (BLEND) : trie mal des milliers d'instances ; remplacé par un test d'alpha. */
function regler(m, cache, aLiberer, eclat = 1) {
  if (!m) return m;
  if (cache.has(m)) return cache.get(m);
  const c = m.clone();
  if (c.isMeshStandardMaterial && !c.metalnessMap && c.metalness >= 0.99) c.metalness = 0;
  if (m.transparent || m.alphaMap) { c.transparent = false; c.alphaTest = m.alphaTest > 0 ? m.alphaTest : 0.5; c.depthWrite = true; c.side = THREE.DoubleSide; if (c.color) c.color.multiplyScalar(eclat); }
  cache.set(m, c); aLiberer.push(c); return c;
}

/**
 * @param {object} o { layouts: [{ entries }], terrain, assets, variante(x, z, n), config?, regle?, makeGrid? }
 * @returns {{ group, update(cameraPosition), stats, dispose() }}   stats.remplaces = assets procéduraux à masquer
 */
export function buildArbresImportes({ layouts, terrain, assets, variante, config = ARBRES_IMPORTES, regle = {}, makeGrid = grilleDepuisArbre } = {}) {
  const R = { ...REGLE_IMPORTES, ...regle };
  const g = new THREE.Group(); g.name = "zones-arbres-importes"; g.userData.ombres = false;
  const st = { remplaces: [], absents: {}, detail: [], variantes: 0, instances: 0, cellules_loin: 0, unites_proches: 0, triangles_proches_affiches: 0, regle: R, erreurs: [] };
  const loin = [], unites = new Map(), cache = new Map(), aLiberer = [], grilles = [];
  const reperer = (grille, eclat) => {
    grille.traverse((o) => { if (o.isInstancedMesh) o.material = Array.isArray(o.material) ? o.material.map((m) => regler(m, cache, aLiberer, eclat)) : regler(o.material, cache, aLiberer, eclat); });
    grilles.push(grille); g.add(grille);
  };
  for (const [asset, cfg] of Object.entries(config)) {
    const scene = assets?.sources?.get?.(`decor:${cfg.pack}`);
    if (!scene) { st.absents[asset] = `source decor:${cfg.pack} non chargée`; continue; }
    scene.updateMatrixWorld?.(true);
    const vars = [];
    for (const v of cfg.variantes) {
      const pn = scene.getObjectByName(v.proche), ln = scene.getObjectByName(v.loin);
      if (!pn || !ln) { st.erreurs.push(`${asset} : nœud « ${!pn ? v.proche : v.loin} » absent de decor:${cfg.pack}`); continue; }
      vars.push({ pn, ln });
      const b = new THREE.Box3().setFromObject(pn), t = b.getSize(new THREE.Vector3());
      st.detail.push({ asset, proche: v.proche, hauteur_m: +t.y.toFixed(2), largeur_m: +Math.max(t.x, t.z).toFixed(2), triangles: triObjet(pn) });   // taille réelle lue sur le modèle chargé
    }
    if (!vars.length) { st.absents[asset] = "aucune variante trouvée"; continue; }
    const listes = vars.map(() => []);
    for (const l of layouts ?? []) for (const e of l.entries) if (e.asset === asset) {
      listes[variante(e.x, e.z, vars.length)].push({ position: new THREE.Vector3(e.x, terrain.getHeightAt(e.x, e.z), e.z), rotationY: e.ry ?? 0, scale: e.echelle ?? 1 });
    }
    let posees = 0;
    vars.forEach((v, i) => {
      const liste = listes[i]; if (!liste.length) return;
      try {
        const gl = makeGrid(v.ln, liste, { cell: R.cellule_loin_m, castShadow: false, receiveShadow: false, name: `zones-imp-loin-${asset}-${i}` });
        reperer(gl, cfg.eclat ?? 1);
        gl.traverse((o) => { if (o.isInstancedMesh) { loin.push(o); st.cellules_loin++; } });
        const gp = makeGrid(v.pn, liste, { cell: R.cellule_proche_m, castShadow: false, receiveShadow: false, name: `zones-imp-proche-${asset}-${i}` });
        reperer(gp, cfg.eclat ?? 1);
        gp.traverse((o) => {
          if (!o.isInstancedMesh) return;
          o.visible = false;
          const bs = o.boundingSphere || (o.computeBoundingSphere(), o.boundingSphere), k = `${asset}#${i}@${bs.center.x.toFixed(1)},${bs.center.z.toFixed(1)}`;
          const u = unites.get(k) || { meshes: [], tris: 0, bs };   // les maillages d'une même cellule (tronc et feuillage) s'affichent ensemble
          u.meshes.push(o); u.tris += triGeo(o.geometry) * o.count; unites.set(k, u);
        });
        posees += liste.length; st.variantes++;
      } catch (e) { st.erreurs.push(`${asset} #${i} : ${e.message ?? e}`); }
    });
    if (posees > 0) { st.remplaces.push(asset); st.instances += posees; }
    else st.absents[asset] = st.absents[asset] || "aucune entrée à poser";
  }
  st.unites_proches = unites.size;
  const proches = [...unites.values()];
  const update = (cam) => {
    for (const c of loin) { const bs = c.boundingSphere; if (bs) c.visible = bs.center.distanceTo(cam) - bs.radius <= R.masquage_loin_m; }
    const candidats = [];
    for (const u of proches) { const d = u.bs.center.distanceTo(cam) - u.bs.radius; if (d <= R.rayon_proche_m) candidats.push({ u, d }); else for (const m of u.meshes) m.visible = false; }
    candidats.sort((a, b) => a.d - b.d);
    let reste = R.triangles_proches_max, affiches = 0;
    for (const { u } of candidats) {
      const ok = u.tris <= reste;
      for (const m of u.meshes) m.visible = ok;
      if (ok) { reste -= u.tris; affiches += u.tris; }
    }
    st.triangles_proches_affiches = affiches;
  };
  const dispose = () => { for (const gr of grilles) gr.userData?.dispose?.(); for (const m of aLiberer) m.dispose?.(); };   // jamais les matériaux ni la scène source
  return { group: g, update, stats: st, dispose };
}


export const REGLE_PROPS_URBAINS = { cellule_m: 100, masquage_m: 220 };

/** Objet d'un décor importé, à l'échelle du catalogue, pied au sol, avant = +Z. On applique directement l'adaptateur de décor de Zinedine à la source chargée :
 *  le budget de `assets.build` pour un décor instancié (300 triangles, 2 appels) refuse la plupart du mobilier (banc : 3 maillages ; poubelle : 440 triangles), alors que
 *  le coût réel est ici borné par le nombre de cellules visibles (masquage à `masquage_m`). Sans source : `assets.build` (qui rend un repli `external: false`). */
function objetDecor(assets, id, adapt) {
  const src = assets?.sources?.get?.(`decor:${id}`), entree = (assets?.catalogue?.("decor") ?? []).find((e) => e && e.id === id);
  if (src && entree && adapt) { try { const o = adapt(src, { echelle: 1 }, entree); if (o) return o; } catch (e) { /* repli ci-dessous */ } }
  return assets?.build ? assets.build("decor", id, { echelle: 1 }) : null;
}

/**
 * Props urbains importés (#336, détails de rue) : bancs, poubelles, bornes d'incendie, parcmètres, boîtes aux lettres, cônes, barrières du catalogue de décor.
 * Un objet par identifiant (adaptateur de décor de Zinedine : bonne taille, pied au sol, avant = +Z ; voir `objetDecor`), puis instancié
 * (un `InstancedMesh` par maillage et par cellule). Le modèle manquant rend la boîte de repli de l'adaptateur (`external: false`) :
 * on ne la pose PAS (une boîte grise dans la rue serait pire que rien) et on la compte dans `replis`.
 * @param {object} o { layouts: [{ entries }], terrain, assets, regle?, makeGrid? }
 * @returns {{ group, update(cameraPosition), stats, dispose() }}
 */
export function buildPropsUrbains({ layouts, terrain, assets, regle = {}, makeGrid = grilleDepuisArbre, adapt = adaptDecor } = {}) {
  const R = { ...REGLE_PROPS_URBAINS, ...regle };
  const g = new THREE.Group(); g.name = "zones-props-urbains"; g.userData.ombres = false;
  const st = { demandes: 0, poses: 0, replis: 0, ids: {}, absents: {}, erreurs: [], regle: R };
  const parId = new Map(), cellules = [], grilles = [];
  for (const l of layouts ?? []) for (const e of l.entries) { st.demandes++; (parId.get(e.asset) || parId.set(e.asset, []).get(e.asset)).push({ position: new THREE.Vector3(e.x, terrain.getHeightAt(e.x, e.z), e.z), rotationY: e.ry ?? 0, scale: e.echelle ?? 1 }); }
  for (const [id, liste] of parId) {
    let obj = null;
    try { obj = objetDecor(assets, id, adapt); } catch (err) { st.erreurs.push(`${id} : ${err.message ?? err}`); }
    if (!obj || obj.userData?.external !== true) { st.replis += liste.length; st.absents[id] = obj ? "modèle refusé (repli de l'adaptateur)" : "aucun objet"; continue; }
    try {
      const gr = makeGrid(obj, liste, { cell: R.cellule_m, castShadow: false, receiveShadow: false, name: `zones-prop-${id}` });
      grilles.push(gr); g.add(gr);
      gr.traverse((o) => { if (o.isInstancedMesh) cellules.push(o); });
      st.poses += liste.length; st.ids[id] = liste.length;
    } catch (err) { st.erreurs.push(`${id} : ${err.message ?? err}`); }
  }
  const update = (cam) => { for (const c of cellules) { const bs = c.boundingSphere; if (bs) c.visible = bs.center.distanceTo(cam) - bs.radius <= R.masquage_m; } };
  const dispose = () => { for (const gr of grilles) gr.userData?.dispose?.(); };   // jamais les matériaux ni la scène source
  return { group: g, update, stats: st, dispose };
}
