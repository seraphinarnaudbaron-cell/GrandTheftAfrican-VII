// Usage : node creer_jeu.mjs <dossier_originaux> <dossier_sortie>  (dépendances : @gltf-transform/cli@4.1.1)
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
const [src, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const DROP = /^(Seat|Seat_Insert|Carpet|Pedal|Belt_Red|Screens|Screen_Edge)$/;
const lin = c => (c / 255) ** 2.2;
await MeshoptSimplifier.ready;
for (const name of ['ambulance', 'fire-engine', 'ladder-truck']) {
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
      const glass = !wheel && /^(Glass|Glass_Dark|Lens|Lens_Dim)$/.test(m.getName());
      const key = wheel ? nn : glass ? 'Vitres' : 'Carrosserie';
      if (!groups.has(key)) groups.set(key, { pos: [], col: [], idx: [], map: new Map() });
      const g = groups.get(key); const col = cache.get(m);
      const P = p.getAttribute('POSITION'); const I = p.getIndices(); const v = [];
      const n = I ? I.getCount() : P.getCount();
      for (let i = 0; i < n; i++) {
        const [x, y, z] = P.getElement(I ? I.getScalar(i) : i, v);
        const w = [0, 1, 2].map(k => M[k] * x + M[4 + k] * y + M[8 + k] * z + M[12 + k]);
        const id = [...w, ...col].map(a => a.toFixed(4)).join();
        if (!g.map.has(id)) { g.map.set(id, g.pos.length / 3); g.pos.push(...w); g.col.push(...col); }
        g.idx.push(g.map.get(id));
      }
    }
  }
  const wheels = [...groups.keys()].filter(k => k.startsWith('Wheel')).length;
  const budget = k => k.startsWith('Wheel') ? 900 : k === 'Vitres' ? 500 : 13900 - wheels * 900;
  const d = new Document(); const buf = d.createBuffer(); const scene = d.createScene();
  const mat = d.createMaterial('Carrosserie').setRoughnessFactor(0.5).setMetallicFactor(0.1);
  const vit = d.createMaterial('Vitres').setRoughnessFactor(0.1).setMetallicFactor(0.3);
  let total = 0;
  for (const [key, g] of groups) {
    const pos = new Float32Array(g.pos);
    const [ix] = MeshoptSimplifier.simplify(new Uint32Array(g.idx), pos, 3, Math.min(g.idx.length, budget(key) * 3), 1);
    const remap = new Map(); const np = []; const nc = []; const ni = [];
    for (const i of ix) { if (!remap.has(i)) { remap.set(i, np.length / 3); np.push(...g.pos.slice(i * 3, i * 3 + 3)); nc.push(...g.col.slice(i * 3, i * 3 + 3)); } ni.push(remap.get(i)); }
    const c = [0, 1, 2].map(k => { let lo = 1e9, hi = -1e9; for (let i = k; i < np.length; i += 3) { lo = Math.min(lo, np[i]); hi = Math.max(hi, np[i]); } return key.startsWith('Wheel') ? (lo + hi) / 2 : 0; });
    const local = np.map((v, i) => v - c[i % 3]);
    const acc = (type, arr) => d.createAccessor().setType(type).setArray(arr).setBuffer(buf);
    const prim = d.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(local))).setAttribute('COLOR_0', acc('VEC3', new Float32Array(nc)))
      .setIndices(acc('SCALAR', new Uint32Array(ni))).setMaterial(key === 'Vitres' ? vit : mat);
    scene.addChild(d.createNode(key === 'Carrosserie' ? 'Body' : key).setTranslation(c).setMesh(d.createMesh(key).addPrimitive(prim)));
    total += ni.length / 3;
  }
  await io.write(`${out}/${name}_jeu.glb`, d);
  console.log(name, 'primitives', groups.size, 'triangles', total);
}
