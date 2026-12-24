// Ni — essences du Vercors : géométries légères, déterministes, sans dépendance (tableaux bruts).
// Unités : mètres, pied à l'origine, y vers le haut. Un maillage par variante, couleurs par sommet (prêt pour InstancedMesh).
export const ESSENCES = {
  epicea: { h: 18, tronc: [0.33, 0.23, 0.16], feuille: [0.10, 0.27, 0.15] },
  sapin:  { h: 20, tronc: [0.45, 0.43, 0.40], feuille: [0.09, 0.25, 0.20] },
  hetre:  { h: 16, tronc: [0.55, 0.55, 0.52], feuille: [0.30, 0.50, 0.17] },
  pin:    { h: 15, tronc: [0.62, 0.36, 0.20], feuille: [0.17, 0.33, 0.19] },
};
export const TAILLES = { jeune: 0.45, adulte: 0.8, grand: 1.1 };
export const SANTES = ['sain', 'affaibli', 'mort'];

function alea(graine) { let a = graine >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function creerArbre(essence, { taille = 'adulte', sante = 'sain', lod = 0, graine = 1, saison = 'ete' } = {}) {
  const E = ESSENCES[essence];
  if (!E || !TAILLES[taille] || !SANTES.includes(sante) || !['ete', 'automne'].includes(saison)) throw new Error(`variante inconnue : ${essence}/${taille}/${sante}`);
  const R = alea(graine); const pos = []; const col = [];
  const H = E.h * TAILLES[taille] * (0.92 + R() * 0.16);
  const cotes = lod ? 4 : 7;
  const tri = (a, b, c, k, v = 1) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(k[0] * v, k[1] * v, k[2] * v); };
  const anneau = (r, y, n, dx = 0, dz = 0, irr = 0) => { const rot = R() * 6.28; return Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * 6.2832; const q = r * (1 + (R() - 0.5) * irr); return [dx + Math.cos(a) * q, y, dz - Math.sin(a) * q]; }); };
  const fut = (r0, r1, y0, y1, k) => { const a = anneau(r0, y0, cotes); const b = a.map((p) => [p[0] * r1 / r0, y1, p[2] * r1 / r0]); a.forEach((p, i) => { const j = (i + 1) % cotes; tri(p, a[j], b[j], k); tri(p, b[j], b[i], k); }); };
  const etage = (r, y0, y1, k, v) => { const n = lod ? 5 : 11; const a = anneau(r, y0, n, 0, 0, lod ? 0.15 : 0.45); const s = [0, y1, 0]; const c = [0, y0 + (y1 - y0) * 0.25, 0]; a.forEach((p, i) => { const q = a[(i + 1) % n]; tri(p, q, s, k, v); tri(q, p, c, k, v * 0.6); }); };
  const touffe = (x, y, z, rx, ry, k, v) => {
    const n = lod ? 4 : 7; const haut = [x, y + ry, z]; const bas = [x, y - ry, z];
    const m1 = anneau(rx, y - ry * 0.45, n, x, z, 0.25); const m2 = anneau(rx * 0.85, y + ry * 0.5, n, x, z, 0.25);
    // m2 reçoit la même rotation que m1 pour des faces régulières
    const m3 = m1.map((p) => [x + (p[0] - x) * 0.85, m2[0][1], z + (p[2] - z) * 0.85]);
    m1.forEach((p, i) => { const j = (i + 1) % n; tri(p, m1[j], m3[j], k, v * 0.9); tri(p, m3[j], m3[i], k, v * 0.9); tri(m3[i], m3[j], haut, k, v); tri(m1[j], p, bas, k, v * 0.75); });
  };
  const branche = (y, a, l, k) => { const b = [Math.cos(a) * l, y + l * 0.25, Math.sin(a) * l]; tri([0, y - 0.12, 0], b, [0, y + 0.12, 0], k); tri([0, y + 0.12, 0], b, [0, y - 0.12, 0], k); };

  const mort = sante === 'mort';
  const bois = mort ? [0.46, 0.43, 0.39] : E.tronc;
  const vert = sante === 'affaibli' ? [E.feuille[0] * 2.6, E.feuille[1] * 1.15, E.feuille[2] * 0.7] : E.feuille;
  // Automne : seul le hêtre (caduc) change de teinte ; les résineux restent verts. Teinte choisie à l'œil.
  const feuillage = saison === 'automne' && essence === 'hetre' && !mort ? [0.66, 0.34, 0.08] : vert;
  const maigre = sante === 'affaibli' ? 0.7 : 1;
  const rt = H * (essence === 'hetre' ? 0.034 : essence === 'pin' ? 0.025 : 0.022);
  fut(rt, mort ? rt * 0.2 : rt * 0.35, 0, H * (mort ? 0.92 : essence === 'pin' ? 0.82 : essence === 'hetre' ? 0.6 : 0.9), bois);
  if (mort) { for (let i = 0; i < (lod ? 4 : 11); i++) branche(H * (0.35 + R() * 0.5), R() * 6.28, H * (0.06 + R() * 0.1), bois); }
  else if (essence === 'epicea' || essence === 'sapin') {
    const sapin = essence === 'sapin';
    const n = lod ? 3 : sapin ? 7 : 8; const base = H * (sapin ? 0.2 : 0.12); const pas = (H - base) / n;
    for (let i = 0; i < n; i++) {
      const t = i / n; const r = H * (sapin ? 0.17 : 0.16) * (1 - t * (sapin ? 0.65 : 0.85)) * maigre; const y = base + i * pas;
      etage(r, y - (sapin ? 0 : pas * 0.3), i === n - 1 ? H : y + pas * (sapin ? 0.95 : 1.6), vert, 0.85 + R() * 0.3);
    }
  } else {
    const pin = essence === 'pin'; const n = lod ? 3 : pin ? 5 : 7;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + R(); const d = i ? H * (pin ? 0.12 : 0.15) * R() : 0;
      const rx = H * (pin ? 0.14 : 0.2) * (0.75 + R() * 0.45) * maigre * (lod ? 1.2 : 1);
      const ry = rx * (pin ? 0.45 : 0.85);
      const y = i ? H * (pin ? 0.68 : 0.48) + R() * H * (pin ? 0.24 : 0.34) : H - ry;
      touffe(Math.cos(a) * d, Math.min(y, H - ry), Math.sin(a) * d, rx, ry, feuillage, 0.85 + R() * 0.3);
    }
  }
  return { positions: new Float32Array(pos), couleurs: new Float32Array(col), triangles: pos.length / 9, hauteur: H };
}

/** THREE est fourni par l'appelant : la bibliothèque reste pure. */
export function versGeometrie(THREE, arbre) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(arbre.positions, 3));
  g.setAttribute('color', new THREE.BufferAttribute(arbre.couleurs, 3));
  g.computeVertexNormals();
  return g;
}
