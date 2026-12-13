// Textures procédurales déterministes (Sacha) : même graine = mêmes pixels. Les générateurs sont du
// calcul pur (Uint8Array RGBA) donc testables sans navigateur ; la conversion en texture Three.js est à part.
// Tailles : puissances de deux (mipmaps). Aucune image externe, aucun asset du vrai jeu.

export const TEXTURE_KINDS = ["noise", "asphalt", "concrete", "checker"];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const isPow2 = (n) => Number.isInteger(n) && n >= 2 && (n & (n - 1)) === 0;
const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);

// Bruit de valeur périodique (se raccorde en répétition) : grille `cells` x `cells`, interpolation lissée.
function valueNoise(size, cells, rand) {
  const grid = new Float32Array(cells * cells);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();
  const out = new Float32Array(size * size);
  const step = cells / size;
  const smooth = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    const gy = y * step, y0 = Math.floor(gy), fy = smooth(gy - y0), ya = y0 % cells, yb = (y0 + 1) % cells;
    for (let x = 0; x < size; x++) {
      const gx = x * step, x0 = Math.floor(gx), fx = smooth(gx - x0), xa = x0 % cells, xb = (x0 + 1) % cells;
      const top = grid[ya * cells + xa] * (1 - fx) + grid[ya * cells + xb] * fx;
      const bot = grid[yb * cells + xa] * (1 - fx) + grid[yb * cells + xb] * fx;
      out[y * size + x] = top * (1 - fy) + bot * fy;
    }
  }
  return out;
}

// Renvoie { width, height, data } (RGBA, 8 bits, sRGB). `opts.base` : [r,g,b] pour changer la teinte.
export function generatePixels(kind, size = 128, seed = 1, opts = {}) {
  if (!TEXTURE_KINDS.includes(kind)) throw new Error(`texture inconnue : ${kind} (attendues : ${TEXTURE_KINDS.join(", ")})`);
  if (!isPow2(size) || size > 2048) throw new Error(`taille invalide : ${size} (puissance de deux, 2..2048)`);
  const rand = mulberry32(seed);
  const data = new Uint8Array(size * size * 4);
  const put = (i, r, g, b) => { data[i * 4] = clamp255(r); data[i * 4 + 1] = clamp255(g); data[i * 4 + 2] = clamp255(b); data[i * 4 + 3] = 255; };
  const n = size * size;

  if (kind === "checker") {
    const [r, g, b] = opts.base || [200, 200, 200];
    const cell = Math.max(1, size >> 3);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const k = ((x / cell | 0) + (y / cell | 0)) & 1 ? 0.55 : 1;
      put(y * size + x, r * k, g * k, b * k);
    }
  } else if (kind === "noise") {
    const [r, g, b] = opts.base || [128, 128, 128];
    for (let i = 0; i < n; i++) { const v = (rand() - 0.5) * 80; put(i, r + v, g + v, b + v); }
  } else {
    const asphalt = kind === "asphalt";
    const [r, g, b] = opts.base || (asphalt ? [58, 58, 62] : [165, 163, 158]);
    const coarse = valueNoise(size, 4, rand), mid = valueNoise(size, 16, rand);
    const grain = asphalt ? 38 : 22, blot = asphalt ? 22 : 30;
    for (let i = 0; i < n; i++) {
      const v = (coarse[i] - 0.5) * blot * 2 + (mid[i] - 0.5) * blot + (rand() - 0.5) * grain;
      put(i, r + v, g + v, b + v);
    }
    if (asphalt) { // gravillons clairs épars
      for (let k = 0; k < n / 90; k++) { const i = (rand() * n) | 0; put(i, r + 55, g + 55, b + 50); }
    } else {      // joints de dalles de béton
      const slab = Math.max(2, size >> 2);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (x % slab === 0 || y % slab === 0) { const i = y * size + x; put(i, data[i * 4] - 40, data[i * 4 + 1] - 40, data[i * 4 + 2] - 40); }
    }
  }
  return { width: size, height: size, data };
}

// Conversion en texture Three.js (THREE est injecté : le module ne l'importe pas, pour rester testable).
export function toDataTexture(THREE, pixels, { repeat = 1 } = {}) {
  const tex = new THREE.DataTexture(pixels.data, pixels.width, pixels.height, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Texture dessinée sur un canvas (navigateur) : draw(ctx, width, height). Retourne une CanvasTexture sRGB.
// opts : { anisotropy = 1, repeat = false (RepeatWrapping), createCanvas(w, h) pour les tests }.
export function canvasTexture(THREE, width, height, draw, opts = {}) {
  let canvas;
  if (typeof opts.createCanvas === "function") canvas = opts.createCanvas(width, height);
  else if (typeof OffscreenCanvas === "function") canvas = new OffscreenCanvas(width, height);
  else if (typeof document !== "undefined") { canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height; }
  else throw new Error("canvasTexture : aucun canvas disponible (hors navigateur)");
  draw(canvas.getContext("2d"), width, height);
  const tex = new THREE.CanvasTexture(canvas);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  if (opts.anisotropy) tex.anisotropy = opts.anisotropy;
  if (opts.repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
