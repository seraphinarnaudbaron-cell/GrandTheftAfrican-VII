// Outils de géométrie pure (Three.js, aucun état de jeu) : profils lissés, extrusion par sections, fusion.
import * as THREE from '../../render/three.js';

/**
 * Courbe cubique **monotone** (Fritsch-Carlson) passant par des points [[t, valeur], ...] triés par t :
 * lisse, sans jamais dépasser les valeurs des points voisins (un toit défini à h ne dépasse pas h).
 */
export function curve(points) {
  const n = points.length, d = new Array(n - 1), m = new Array(n);
  for (let k = 0; k < n - 1; k++) d[k] = (points[k + 1][1] - points[k][1]) / (points[k + 1][0] - points[k][0]);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let k = 0; k < n - 1; k++) {
    if (d[k] === 0) { m[k] = 0; m[k + 1] = 0; continue; }
    const a = m[k] / d[k], b = m[k + 1] / d[k], q = a * a + b * b;
    if (q > 9) { const tau = 3 / Math.sqrt(q); m[k] = tau * a * d[k]; m[k + 1] = tau * b * d[k]; }
  }
  return (t) => {
    if (t <= points[0][0]) return points[0][1];
    if (t >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (t > points[i + 1][0]) i++;
    const [t0, v0] = points[i], [t1, v1] = points[i + 1], h = t1 - t0, s = (t - t0) / h;
    const s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * v0 + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * v1 + (s3 - s2) * h * m[i + 1];
  };
}

const lerp = (a, b, f) => a + (b - a) * f;

/**
 * Extrusion lisse par sections le long de Z. `section(t)` (t de 0 à 1 de z0 à z1) renvoie
 * { yb, yt, hwb, hwt } : bas et haut de la section, demi-largeur en bas et en haut.
 * Chaque section est une super-ellipse (coins arrondis) ; les extrémités se referment en ellipse sur `taper` (part de t).
 * `end` (0 à 1, 0 par défaut) : taille minimale de la section d'extrémité ; si > 0 l'extrémité n'est pas refermée en pointe
 * mais par une face plate (véhicules hauts et longs : bus, camion, fourgon).
 * `pow` (2 par défaut = ellipse) : plus il est grand, plus l'extrémité reste large avant de s'arrondir (nez et culs de voiture carrés, pièces posées dessus).
 * `tint(y01, t)` (facultatif) renvoie un RVB multiplié à la couleur du matériau (saleté, usure).
 * Le maillage a toujours un attribut `color` (blanc si pas de teinte) pour pouvoir utiliser `vertexColors`.
 */
export function loft({ z0, z1, section, steps = 24, ring = 16, taper = 0.07, n = 3, tint = null, end = 0, pow = 2 }) {
  const pos = [], col = [], idx = [];
  const e = 2 / n;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, s = section(t);
    const u = Math.min(1, Math.min(t, 1 - t) / taper), m = end + (1 - end) * Math.max(0, 1 - (1 - u) ** pow) ** (1 / pow);
    const yc = (s.yb + s.yt) / 2, b = ((s.yt - s.yb) / 2) * m, z = lerp(z0, z1, t);
    for (let k = 0; k < ring; k++) {
      const th = (2 * Math.PI * k) / ring, c = Math.cos(th), sn = Math.sin(th);
      const sx = Math.sign(c) * Math.abs(c) ** e, sy = Math.sign(sn) * Math.abs(sn) ** e;
      const a = lerp(s.hwb, s.hwt, (sy + 1) / 2) * m, y = yc + b * sy;
      pos.push(a * sx, y, z);
      const rgb = tint ? tint(Math.min(1, Math.max(0, (y - s.yb) / Math.max(1e-6, s.yt - s.yb))), t) : [1, 1, 1];
      col.push(rgb[0], rgb[1], rgb[2]);
    }
  }
  for (let i = 0; i < steps; i++) {
    for (let k = 0; k < ring; k++) {
      const a = i * ring + k, b = i * ring + ((k + 1) % ring), c = (i + 1) * ring + k, d = (i + 1) * ring + ((k + 1) % ring);
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (end === 0) {
    // Aux deux pôles la section est refermée en un point : ses sommets confondus recevraient des normales
    // différentes (éventail de facettes). On les aligne sur l'axe Z, vers l'extérieur.
    const nrm = g.attributes.normal;
    for (let k = 0; k < ring; k++) { nrm.setXYZ(k, 0, 0, Math.sign(z0 - z1) || -1); nrm.setXYZ(steps * ring + k, 0, 0, Math.sign(z1 - z0) || 1); }
    return g;
  }
  // Extrémités ouvertes : deux couvercles plats (sommets dupliqués pour une normale propre, éventail depuis le centre).
  const P = g.attributes.position.array, C = g.attributes.color.array, N = g.attributes.normal.array;
  const pos2 = Array.from(P), col2 = Array.from(C), nor2 = Array.from(N), idx2 = Array.from(idx);
  for (const [i, nz, flip] of [[0, -1, true], [steps, 1, false]]) {
    const base = pos2.length / 3; let cx = 0, cy = 0, cz = 0, cr = 0, cg = 0, cb = 0;
    for (let k = 0; k < ring; k++) {
      const s = (i * ring + k) * 3; cx += P[s]; cy += P[s + 1]; cz = P[s + 2]; cr += C[s]; cg += C[s + 1]; cb += C[s + 2];
      pos2.push(P[s], P[s + 1], P[s + 2]); col2.push(C[s], C[s + 1], C[s + 2]); nor2.push(0, 0, nz);
    }
    pos2.push(cx / ring, cy / ring, cz); col2.push(cr / ring, cg / ring, cb / ring); nor2.push(0, 0, nz);
    for (let k = 0; k < ring; k++) { const a = base + k, b = base + ((k + 1) % ring); idx2.push(base + ring, flip ? b : a, flip ? a : b); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos2, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col2, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor2, 3));
  out.setIndex(idx2);
  return out;
}

/** Donne une couleur unie (par sommet) à une géométrie. */
export function colored(geo, hex) {
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[3 * i] = c.r; a[3 * i + 1] = c.g; a[3 * i + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

/** Fusionne des géométries en une seule (position, normale, couleur ; blanc si absente). Un seul appel de dessin. */
export function mergeGeometries(list) {
  const pos = [], nor = [], col = [];
  for (const src of list) {
    const g = src.index ? src.toNonIndexed() : src;
    const p = g.attributes.position, nm = g.attributes.normal, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(nm.getX(i), nm.getY(i), nm.getZ(i));
      if (c) col.push(c.getX(i), c.getY(i), c.getZ(i)); else col.push(1, 1, 1);
    }
    if (g !== src) g.dispose();
    src.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

/** Nombre de triangles d'un objet (somme sur ses maillages). Comptage géométrique, pas une mesure de performance GPU. */
export function countTriangles(obj) {
  let n = 0;
  obj.traverse((o) => {
    if (o.isMesh && o.geometry) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  });
  return n;
}
