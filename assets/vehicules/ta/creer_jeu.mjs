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
  const groups = new Map(); const cache = new Map(); const dec = { pos: [], uv: [], tex: null };
  for (const node of doc.getRoot().listScenes()[0].listChildren().flatMap(function all(n) { return [n, ...n.listChildren().flatMap(all)]; })) {
    const mesh = node.getMesh(); const nn = node.getName();
    if (!mesh || /Steering|^Cot$/.test(nn)) continue;
    const wheel = /^Wheel_/.test(nn); const M = node.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const m = p.getMaterial(); if (DROP.test(m.getName())) continue;
      if (m.getName() === 'Em_Decals' && m.getBaseColorTexture()) {
        const P = p.getAttribute('POSITION'), U = p.getAttribute('TEXCOORD_0'), I = p.getIndices(); const v = [], t = [];
        for (let i = 0; i < I.getCount(); i++) { const k = I.getScalar(i); const [x, y, z] = P.getElement(k, v);
          dec.pos.push(...[0, 1, 2].map(a => M[a] * x + M[4 + a] * y + M[8 + a] * z + M[12 + a])); dec.uv.push(...U.getElement(k, t)); }
        dec.tex = m.getBaseColorTexture(); continue;
      }
      if (!cache.has(m)) {
        const f = m.getBaseColorFactor(); let c = f.slice(0, 3); const t = m.getBaseColorTexture();
        if (t) { const s = await sharp(t.getImage()).stats(); c = c.map((v, i) => v * lin(s.channels[i].mean)); }
        cache.set(m, c);
      }
      const glass = !wheel && /^(Glass|Glass_Dark|Lens|Lens_Dim)$/.test(m.getName());
      const tall = /ladder|turn|basket|aerial|boom/i.test(nn) && name === 'ladder-truck';
      const key = wheel ? nn : tall ? 'Echelle' : glass && name !== 'ladder-truck' ? 'Vitres' : 'Carrosserie';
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
  const budget = k => k.startsWith('Wheel') ? (name === 'ladder-truck' ? 700 : 1400) : k === 'Echelle' ? 4500 : k === 'Vitres' ? 400 : 14200 - wheels * (name === 'ladder-truck' ? 700 : 1400) - (groups.has('Echelle') ? 4500 : 0);
  const d = new Document(); const buf = d.createBuffer(); const scene = d.createScene();
  const mat = d.createMaterial('Carrosserie').setRoughnessFactor(0.5).setMetallicFactor(0.1);
  const vit = d.createMaterial('Vitres').setRoughnessFactor(0.1).setMetallicFactor(0.3);
  let total = 0; let echelle = null;
  for (const [key, g] of [...groups].sort((a, b) => (b[0] === 'Echelle') - (a[0] === 'Echelle'))) {
    const pos = new Float32Array(g.pos);
    const [ix] = MeshoptSimplifier.simplify(new Uint32Array(g.idx), pos, 3, Math.min(g.idx.length, budget(key) * 3), 1);
    const remap = new Map(); const np = []; const nc = []; const ni = [];
    for (const i of ix) { if (!remap.has(i)) { remap.set(i, np.length / 3); np.push(...g.pos.slice(i * 3, i * 3 + 3)); nc.push(...g.col.slice(i * 3, i * 3 + 3)); } ni.push(remap.get(i)); }
    if (key === 'Echelle') { echelle = { np, nc, ni }; total += ni.length / 3; continue; }
    if (key === 'Carrosserie' && echelle) { const off = np.length / 3; np.push(...echelle.np); nc.push(...echelle.nc); for (const i of echelle.ni) ni.push(i + off); total -= echelle.ni.length / 3; }
    const c = [0, 1, 2].map(k => { let lo = 1e9, hi = -1e9; for (let i = k; i < np.length; i += 3) { lo = Math.min(lo, np[i]); hi = Math.max(hi, np[i]); } return key.startsWith('Wheel') ? (lo + hi) / 2 : 0; });
    const local = np.map((v, i) => v - c[i % 3]);
    const acc = (type, arr) => d.createAccessor().setType(type).setArray(arr).setBuffer(buf);
    const prim = d.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(local))).setAttribute('COLOR_0', acc('VEC3', new Float32Array(nc)))
      .setIndices(acc('SCALAR', new Uint32Array(ni))).setMaterial(key === 'Vitres' ? vit : mat);
    scene.addChild(d.createNode(key === 'Carrosserie' ? 'Body' : key).setTranslation(c).setMesh(d.createMesh(key).addPrimitive(prim)));
    total += ni.length / 3;
  }
  if (dec.tex) {
    const acc = (type, arr) => d.createAccessor().setType(type).setArray(new Float32Array(arr)).setBuffer(buf);
    const tex = d.createTexture('lettrage').setImage(await sharp(dec.tex.getImage()).resize(512, 512, { fit: 'inside' }).png().toBuffer()).setMimeType('image/png');
    const lm = d.createMaterial('Lettrage').setBaseColorTexture(tex).setAlphaMode('BLEND').setRoughnessFactor(0.5).setMetallicFactor(0);
    scene.addChild(d.createNode('Lettrage').setMesh(d.createMesh('Lettrage').addPrimitive(d.createPrimitive().setAttribute('POSITION', acc('VEC3', dec.pos)).setAttribute('TEXCOORD_0', acc('VEC2', dec.uv)).setMaterial(lm))));
    total += dec.pos.length / 9;
  }
  await io.write(`${out}/${name}_jeu.glb`, d);
  console.log(name, 'primitives', scene.listChildren().length, 'triangles', total);
}
