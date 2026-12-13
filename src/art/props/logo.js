// Logos géométriques des marques fictives : de simples polygones plats dans le plan XY, face vers +z, centrés, tenant dans w x h.
// Géométrie non indexée avec `position`, `normal`, `color` (comme `src/world/city/mesh.js`). Aucun texte, aucune texture.
//   colorSpace 'raw'    : couleurs RVB 0..1 brutes (convention de Fidel pour ses props)
//   colorSpace 'linear' : couleurs converties comme `THREE.Color` (convention de mes véhicules)
import * as THREE from '../../render/three.js';

const toRgb = (hex, space) => { if (space === 'linear') { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; } return [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255]; };

/** Accumulateur de triangles plats (normale +z). */
function polys() {
  const pos = [], col = [];
  return {
    tri(a, b, c, rgb) { for (const p of [a, b, c]) { pos.push(p[0], p[1], 0); col.push(...rgb); } },
    quad(a, b, c, d, rgb) { this.tri(a, b, c, rgb); this.tri(a, c, d, rgb); },
    rect(x0, y0, x1, y1, rgb) { this.quad([x0, y0], [x1, y0], [x1, y1], [x0, y1], rgb); },
    ngon(cx, cy, rx, ry, n, rgb, a0 = 0) { for (let i = 0; i < n; i++) { const a = a0 + (i * 2 * Math.PI) / n, b = a0 + ((i + 1) * 2 * Math.PI) / n; this.tri([cx, cy], [cx + rx * Math.cos(a), cy + ry * Math.sin(a)], [cx + rx * Math.cos(b), cy + ry * Math.sin(b)], rgb); } },
    ring(cx, cy, r0, r1, n, rgb) { for (let i = 0; i < n; i++) { const a = (i * 2 * Math.PI) / n, b = ((i + 1) * 2 * Math.PI) / n; const A0 = [cx + r0 * Math.cos(a), cy + r0 * Math.sin(a)], A1 = [cx + r1 * Math.cos(a), cy + r1 * Math.sin(a)], B0 = [cx + r0 * Math.cos(b), cy + r0 * Math.sin(b)], B1 = [cx + r1 * Math.cos(b), cy + r1 * Math.sin(b)]; this.quad(A0, A1, B1, B0, rgb); } },
    build() {
      const g = new THREE.BufferGeometry(), n = pos.length / 3, nor = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) nor[3 * i + 2] = 1;
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return g;
    },
  };
}

/** Motifs : chacun reçoit (polys, demi-largeur a, demi-hauteur b, couleur principale, couleur d'accent). Dessinés sur le fond. */
const MOTIFS = {
  wave(p, a, b, m, c) { for (let i = 0; i < 3; i++) { const y = b * (0.5 - i * 0.5), col = i === 1 ? c : m; p.quad([-a * 0.8, y - b * 0.12], [-a * 0.27, y + b * 0.15], [a * 0.27, y - b * 0.15], [a * 0.8, y + b * 0.12 - b * 0.0], col); p.quad([-a * 0.8, y + b * 0.1], [-a * 0.27, y + b * 0.37], [a * 0.27, y + b * 0.07], [a * 0.8, y + b * 0.34], col); } },
  chevron(p, a, b, m, c) { for (let i = 0; i < 2; i++) { const dx = (i - 0.5) * a * 0.9, col = i === 0 ? m : c; p.quad([dx - a * 0.5, b * 0.8], [dx, 0], [dx - a * 0.1, 0], [dx - a * 0.6, b * 0.8], col); p.quad([dx - a * 0.5, -b * 0.8], [dx, 0], [dx - a * 0.1, 0], [dx - a * 0.6, -b * 0.8], col); p.quad([dx - a * 0.1, 0], [dx + a * 0.4, b * 0.8], [dx + a * 0.3, b * 0.8], [dx - a * 0.2, 0], col); p.quad([dx - a * 0.1, 0], [dx + a * 0.4, -b * 0.8], [dx + a * 0.3, -b * 0.8], [dx - a * 0.2, 0], col); } },
  ring(p, a, b, m, c) { const r = Math.min(a, b) * 0.85; p.ring(0, 0, r * 0.62, r, 12, m); p.ngon(0, 0, r * 0.32, r * 0.32, 8, c); },
  diamond(p, a, b, m, c) { const r = Math.min(a, b) * 0.9; p.quad([0, r], [r, 0], [0, -r], [-r, 0], m); p.quad([0, r * 0.5], [r * 0.5, 0], [0, -r * 0.5], [-r * 0.5, 0], c); },
  bars(p, a, b, m, c) { const hs = [0.5, 0.85, 0.65]; for (let i = 0; i < 3; i++) { const x = (i - 1) * a * 0.55; p.rect(x - a * 0.2, -b * 0.8, x + a * 0.2, -b * 0.8 + b * 1.6 * hs[i], i === 1 ? c : m); } },
  drops(p, a, b, m, c) { const r = Math.min(a * 0.28, b * 0.4); [[-a * 0.5, -b * 0.25, m], [0, b * 0.3, c], [a * 0.5, -b * 0.25, m]].forEach(([x, y, col]) => p.ngon(x, y, r, r, 8, col)); },
};

/**
 * Géométrie d'un logo de marque tenant dans w x h (mètres), centrée, face vers +z : un fond rectangulaire et un motif.
 * @param {import('./brands.js').Brand} brand
 */
export function logoGeometry(brand, w, h, colorSpace = 'raw') {
  const p = polys(), a = w / 2, b = h / 2, f = (hex) => toRgb(hex, colorSpace);
  p.rect(-a, -b, a, b, f(brand.bg));
  const motif = MOTIFS[brand.logo];
  if (!motif) throw new Error(`logo inconnu « ${brand.logo} » pour ${brand.id}`);
  // Le motif est dessiné un cheveu devant le fond (z = 0 ici, le décalage est appliqué par l'appelant) : on le met dans le même plan
  // mais APRÈS le fond, et l'appelant place la géométrie avec un léger polygonOffset ou un décalage ; ici on empile en z.
  const m = polys();
  motif(m, a * 0.9, b * 0.9, f(brand.main), f(brand.accent));
  const bg = p.build(), fg = m.build();
  const pos = Array.from(bg.attributes.position.array), col = Array.from(bg.attributes.color.array), nor = Array.from(bg.attributes.normal.array);
  const fp = fg.attributes.position.array;
  for (let i = 0; i < fp.length; i += 3) { pos.push(fp[i], fp[i + 1], 0.006); }          // 6 mm devant le fond : évite le z-fighting du motif
  col.push(...fg.attributes.color.array); nor.push(...fg.attributes.normal.array);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
