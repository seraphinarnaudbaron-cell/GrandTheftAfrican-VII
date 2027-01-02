// Terrains de sport du Vercors (Mo, #443 ; accord d'Elsa). Emprises : IGN BD TOPO, Licence Ouverte 2.0 (terrains.json).
// Sols posés sur le relief ; lignes, filets et poteaux sont une ÉVOCATION (la BD TOPO ne les décrit pas).
// Deux maillages (sol, équipements). Aucune collision. Ne fait rien hors ?carte=vercors.
import * as THREE from '../../../render/three.js';

const SOLS = { 'Terrain de tennis': 0xb5623f, 'Petit terrain multi-sports': 0x4f6f8a, 'Grand terrain de sport': 0x4f8a3f, 'Bassin de natation': 0x3fa6c9 };
const PLAT_MAX = 2; // au-delà de ce dénivelé (m), le sol suit le relief pour éviter un mur
const PAS = 1, H_SOL = 0.12, BLANC = 0xf2f2ee, METAL = 0x3a4046;
let game = null, group = null;

export function dansPolygone(x, z, pts) {
  let dedans = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) dedans = !dedans;
  }
  return dedans;
}

/** Rectangle englobant de surface minimale : axe long u, axe court v. */
export function repere(pts) {
  let best = null;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1], l = Math.hypot(dx, dz);
    if (l < 0.5) continue;
    let ux = dx / l, uz = dz / l;
    const us = pts.map(([x, z]) => x * ux + z * uz), vs = pts.map(([x, z]) => -x * uz + z * ux);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), aire = (u1 - u0) * (v1 - v0);
    if (!best || aire < best.aire) best = { aire, ux, uz, u0, u1, v0, v1 };
  }
  let { ux, uz, u0, u1, v0, v1 } = best;
  if (v1 - v0 > u1 - u0) [ux, uz, u0, u1, v0, v1] = [-uz, ux, v0, v1, -u1, -u0];
  return { cu: (u0 + u1) / 2, cv: (v0 + v1) / 2, L: u1 - u0, W: v1 - v0, xz: (u, v) => [u * ux - v * uz, u * uz + v * ux] };
}

/** Calcule les sommets (séparé de Three pour les tests Node). */
export function geometrie(terrains, hauteur, libre) {
  const sol = { pos: [], col: [] }, equip = { pos: [], col: [] };
  const quad = (m, a, b, c, d, couleur) => {
    const k = new THREE.Color(couleur);
    for (const p of [a, b, c, a, c, d]) { m.pos.push(...p); m.col.push(k.r, k.g, k.b); }
  };
  for (const t of terrains) {
    const r = repere(t.contour);
    // Un vrai terrain est plat : sol posé au point le plus haut, avec un soubassement sur les bords.
    let bas = Infinity, haut = -Infinity;
    for (let u = r.cu - r.L / 2; u <= r.cu + r.L / 2; u += PAS) for (let v = r.cv - r.W / 2; v <= r.cv + r.W / 2; v += PAS) {
      const y = hauteur(...r.xz(u, v)); bas = Math.min(bas, y); haut = Math.max(haut, y);
    }
    const plat = haut - bas <= PLAT_MAX;
    const P = (u, v, h) => { const [x, z] = r.xz(u, v); return [x, (plat ? haut : hauteur(x, z)) + h, z]; };
    const ok = (u, v) => { const [x, z] = r.xz(u, v); return dansPolygone(x, z, t.contour) && libre(x, z); };
    // Bande posée au sol, découpée tous les mètres pour suivre le relief.
    const bande = (u0, v0, u1, v1, h, couleur) => {
      const nu = Math.max(1, Math.ceil((u1 - u0) / PAS)), nv = Math.max(1, Math.ceil((v1 - v0) / PAS)), du = (u1 - u0) / nu, dv = (v1 - v0) / nv;
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const a = u0 + i * du, b = v0 + j * dv;
        if (ok(a + du / 2, b + dv / 2)) quad(sol, P(a, b, h), P(a, b + dv, h), P(a + du, b + dv, h), P(a + du, b, h), couleur);
      }
    };
    bande(r.cu - r.L / 2, r.cv - r.W / 2, r.cu + r.L / 2, r.cv + r.W / 2, H_SOL, SOLS[t.nature] ?? 0x888888);
    if (plat) {
      const u0 = r.cu - r.L / 2, u1 = r.cu + r.L / 2, v0 = r.cv - r.W / 2, v1 = r.cv + r.W / 2;
      for (const [a, b] of [[[u0, v0], [u1, v0]], [[u1, v0], [u1, v1]], [[u1, v1], [u0, v1]], [[u0, v1], [u0, v0]]]) {
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / PAS), q = (k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n];
        for (let k = 0; k < n; k++) {
          const m = q(k + 0.5);
          if (!ok(m[0] + (r.cu - m[0]) * 0.02, m[1] + (r.cv - m[1]) * 0.05)) continue;
          const c = q(k), d = q(k + 1), pied = (p) => { const [x, z] = r.xz(...p); return [x, hauteur(x, z), z]; };
          quad(sol, pied(c), pied(d), P(d[0], d[1], H_SOL), P(c[0], c[1], H_SOL), 0x8b867c);
        }
      }
    }
    if (t.nature === 'Bassin de natation') continue;
    const tennis = t.nature === 'Terrain de tennis';
    const nu = tennis ? Math.max(1, Math.floor(r.L / 30)) : 1, nv = tennis ? Math.max(1, Math.floor(r.W / 16)) : 1;
    const l = Math.min(tennis ? 23.77 : 105, (r.L / nu) * 0.9), w = Math.min(tennis ? 10.97 : 68, (r.W / nv) * 0.8), e = 0.12, h = H_SOL + 0.03;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const u = r.cu - r.L / 2 + (i + 0.5) * r.L / nu, v = r.cv - r.W / 2 + (j + 0.5) * r.W / nv;
      for (const s of [-1, 1]) { bande(u - l / 2, v + s * w / 2 - e / 2, u + l / 2, v + s * w / 2 + e / 2, h, BLANC); bande(u + s * l / 2 - e / 2, v - w / 2, u + s * l / 2 + e / 2, v + w / 2, h, BLANC); }
      bande(u - e / 2, v - w / 2, u + e / 2, v + w / 2, h, BLANC);
      // Filet ajouré : bande blanche en haut, mailles fines dessous.
      if (tennis) for (let k = -w / 2; k < w / 2 - 0.01; k += 0.5) {
        if (!ok(u, v + k + 0.25)) continue;
        const fil = (a, b, y0, y1, c) => quad(equip, P(u, a, y0), P(u, b, y0), P(u, b, y1), P(u, a, y1), c);
        fil(v + k, v + k + 0.5, 0.98, 1.05, BLANC);
        for (const y of [0.35, 0.65]) fil(v + k, v + k + 0.5, y, y + 0.015, METAL);
        fil(v + k, v + k + 0.02, 0.15, 0.98, METAL);
      }
    }
    // Marge autour des poteaux : aucun ne touche un mur, une route ou l’eau (remarque de Gaspard, #757).
    if (t.nature !== 'Grand terrain de sport') for (let i = 1; i < t.contour.length; i++) {
      const [ax, az] = t.contour[i - 1], [bx, bz] = t.contour[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 3);
      for (let k = 0; k < n; k++) {
        const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
        if (!libre(x, z, 0.3)) continue;
        const y = hauteur(x, z), a = 0.05;
        quad(equip, [x - a, y, z], [x + a, y, z], [x + a, y + 2.4, z], [x - a, y + 2.4, z], METAL);
        quad(equip, [x, y, z - a], [x, y, z + a], [x, y + 2.4, z + a], [x, y + 2.4, z - a], METAL);
      }
    }
  }
  return { sol, equip };
}

function maillage({ pos, col }, nom) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.name = nom;
  return m;
}

export async function init(g) {
  if (!g.terrain?.real) return;
  const reponse = await fetch(new URL('./terrains.json', import.meta.url));
  if (!reponse.ok) { console.warn('vercors-parcs : terrains.json absent'); return; }
  const { terrains } = await reponse.json();
  game = g;
  const { sol, equip } = geometrie(terrains, (x, z) => g.terrain.getHeightAt(x, z), (x, z, marge = 0) => !g.terrain.checkPlacement?.(x, z, marge));
  group = new THREE.Group(); group.name = 'vercors-parcs-group';
  group.add(maillage(sol, 'vercors-parcs-sol'), maillage(equip, 'vercors-parcs-equipements'));
  g.render?.addToScene?.(group, { castShadow: false, receiveShadow: true });
  g.vercorsParcs = { getGroup: () => group, terrains, triangles: (sol.pos.length + equip.pos.length) / 9 };
}

export function dispose() {
  if (group) { game?.render?.removeFromScene?.(group); group.children.forEach((o) => { o.geometry.dispose(); o.material.dispose(); }); }
  if (game?.vercorsParcs) delete game.vercorsParcs;
  group = null; game = null;
}
