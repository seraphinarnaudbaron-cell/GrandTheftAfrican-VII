// Adapté par Se de assets/vehicules/ta/creer_jeu.mjs (auteur : Ta, branche claude/ta, #540) pour les bus et campers.
// Usage : node creer_jeu.mjs <dossier_originaux> <dossier_sortie>  (dépendances comme alleger.mjs)
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
const [src, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const DROP = /^(Seat.*|Carpet|Floor|Headliner|Head_Cloth|Lining.*|Grab.*|Strap_Loop|Step_Edge|Bolt|Nut|Axle|Drum|Disc|Damper|Chassis|Engine|Pedal|Belt_Red|Screens|Screen_Edge|Labels)$/;
const lin = c => (c / 255) ** 2.2;
await MeshoptSimplifier.ready;
for (const name of ['motorhome', 'double-decker-bus', 'school-bus', 'touring-coach', 'retro-camper']) {
  const doc = await io.read(`${src}/${name}.glb`);
  const groups = new Map(); const cache = new Map();
  for (const node of doc.getRoot().listScenes()[0].listChildren().flatMap(function all(n) { return [n, ...n.listChildren().flatMap(all)]; })) {
    const mesh = node.getMesh(); const nn = node.getName();
    if (!mesh || /Steering|^Cot$/.test(nn)) continue;
    const wheel = /^Wheel_/.test(nn); const M = node.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const m = p.getMaterial(); if (DROP.test(m.getName())) continue;
      if (!cache.has(m)) {
        const f = m.getBaseColorFactor(); let c = f.slice(0, 3); const t = m.getBaseColorTexture();
        if (t) { const s = await sharp(t.getImage()).stats(); c = c.map((v, i) => v * lin(s.channels[i].mean)); }
        cache.set(m, c);
      }
      const glass = !wheel && /^(Glass.*|Lens.*)$/.test(m.getName());
      const livery = /^Livery/.test(m.getName()) && m.getBaseColorTexture();
      const key = wheel ? nn : glass ? 'Vitres' : livery ? m.getName() : 'Carrosserie';
      if (!groups.has(key)) groups.set(key, { pos: [], col: [], uv: [], idx: [], map: new Map(), mat: m });
      const g = groups.get(key); const col = /^Livery/.test(key) ? [1, 1, 1] : cache.get(m);
      const UV = /^Livery/.test(key) ? p.getAttribute('TEXCOORD_0') : null;
      const P = p.getAttribute('POSITION'); const I = p.getIndices(); const v = [];
      const n = I ? I.getCount() : P.getCount();
      for (let i = 0; i < n; i++) {
        const [x, y, z] = P.getElement(I ? I.getScalar(i) : i, v);
        const w = [0, 1, 2].map(k => M[k] * x + M[4 + k] * y + M[8 + k] * z + M[12 + k]);
        const uv = UV ? UV.getElement(I ? I.getScalar(i) : i, []) : [];
        const id = [...w, ...col, ...uv].map(a => a.toFixed(4)).join();
        if (!g.map.has(id)) { g.map.set(id, g.pos.length / 3); g.pos.push(...w); g.col.push(...col); g.uv.push(...uv); }
        g.idx.push(g.map.get(id));
      }
    }
  }
  const wheels = [...groups.keys()].filter(k => k.startsWith('Wheel')).length;
  const budget = k => k.startsWith('Wheel') ? 900 : k === 'Vitres' ? 1200 : (/^Livery/.test(k) ? 4000 : 13900 - wheels * 900 - [...groups.keys()].filter(n => /^Livery/.test(n)).length * 1500);
  const d = new Document(); const buf = d.createBuffer(); const scene = d.createScene();
  const mat = d.createMaterial('Carrosserie').setRoughnessFactor(0.5).setMetallicFactor(0.1);
  const vit = d.createMaterial('Vitres').setRoughnessFactor(0.1).setMetallicFactor(0.3);
  let total = 0;
  for (const [key, g] of groups) {
    const pos = new Float32Array(g.pos);
    const [ix] = MeshoptSimplifier.simplify(new Uint32Array(g.idx), pos, 3, Math.min(g.idx.length, budget(key) * 3), 1);
    const remap = new Map(); const np = []; const nc = []; const nu = []; const ni = [];
    for (const i of ix) { if (!remap.has(i)) { remap.set(i, np.length / 3); np.push(...g.pos.slice(i * 3, i * 3 + 3)); nc.push(...g.col.slice(i * 3, i * 3 + 3)); nu.push(...g.uv.slice(i * 2, i * 2 + 2)); } ni.push(remap.get(i)); }
    const c = [0, 1, 2].map(k => { let lo = 1e9, hi = -1e9; for (let i = k; i < np.length; i += 3) { lo = Math.min(lo, np[i]); hi = Math.max(hi, np[i]); } return key.startsWith('Wheel') ? (lo + hi) / 2 : 0; });
    const local = np.map((v, i) => v - c[i % 3]);
    const acc = (type, arr) => d.createAccessor().setType(type).setArray(arr).setBuffer(buf);
    const prim = d.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(local))).setAttribute('COLOR_0', acc('VEC3', new Float32Array(nc)))
      .setIndices(acc('SCALAR', new Uint32Array(ni))).setMaterial(key === 'Vitres' ? vit : mat);
    if (/^Livery/.test(key)) {
      const src0 = g.mat.getBaseColorTexture();
      const png = await sharp(src0.getImage()).resize(512, 128).png().toBuffer();
      const tex = d.createTexture(key).setMimeType('image/png').setImage(new Uint8Array(png));
      prim.setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(nu))).setMaterial(d.createMaterial(key).setRoughnessFactor(0.5).setMetallicFactor(0.1).setBaseColorTexture(tex));
      prim.setAttribute('COLOR_0', null);
    }
    scene.addChild(d.createNode(key === 'Carrosserie' ? 'Body' : key).setTranslation(c).setMesh(d.createMesh(key).addPrimitive(prim)));
    total += ni.length / 3;
  }
  await io.write(`${out}/${name}-jeu.glb`, d);
  console.log(name, 'primitives', groups.size, 'triangles', total);
}
