// Géométries lisses des personnages : tronçons de révolution (lathe), sphères aplaties, fusion en un seul maillage.
// Pur : THREE est passé en paramètre (un seul exemplaire de Three.js dans le jeu, décision 0001). Mètres, devant = +Z.
// Les membres PENDENT depuis leur pivot (y = 0 en haut, y = -len en bas), comme chez Paco (src/characters/rig.js).
// Les géométries sont partagées entre personnages (cache par forme) ; la couleur vient du matériau, pas de la géométrie,
// sauf pour la jambe « low » dont les chaussures sont assombries par couleur de sommet.

// Proportions de référence = celles de Paco (src/characters/config.js, `CONFIG.body`), recopiées ici pour ne pas
// dépendre de son dossier. Un test compare cette copie à la sienne : si Paco les change, le test échoue.
export const BODY = { thigh: 0.43, shin: 0.43, torso: 0.52, neck: 0.06, foot: 0.07, head: 0.22, upperArm: 0.30, foreArm: 0.28, shoulderHalf: 0.21, hipHalf: 0.10 };

const caches = new WeakMap(); // THREE -> Map(clé -> BufferGeometry)
function cached(THREE, key, build) {
  let m = caches.get(THREE);
  if (!m) { m = new Map(); caches.set(THREE, m); }
  let g = m.get(key);
  if (!g) { g = build(); m.set(key, g); }
  return g;
}
/** Vide le cache d'une instance de THREE (tests). Libère les géométries. */
export function clearGeometryCache(THREE) {
  const m = caches.get(THREE);
  if (m) { for (const g of m.values()) g.dispose(); m.clear(); }
}
export function geometryCacheSize(THREE) { const m = caches.get(THREE); return m ? m.size : 0; }

const q = (v) => Math.round(v * 1000); // quantification des clés de cache (mm)

/** Fusionne des géométries (position + normale) en une seule. `tints` : facteur de gris par géométrie (couleurs de sommets). */
export function mergeGeometries(THREE, geos, tints = null) {
  let nv = 0, ni = 0;
  for (const g of geos) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = tints ? new Float32Array(nv * 3) : null;
  const idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  geos.forEach((g, k) => {
    const p = g.attributes.position, n = g.attributes.normal;
    pos.set(p.array, vo * 3); nor.set(n.array, vo * 3);
    if (col) col.fill(tints[k], vo * 3, (vo + p.count) * 3);
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo;
    else for (let i = 0; i < p.count; i++) idx[io++] = i + vo;
    vo += p.count;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  if (col) out.setAttribute("color", new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/**
 * Fusionne des géométries en UNE seule, avec une couleur de sommet par morceau (matériau blanc à `vertexColors`).
 * Sert à la version « low » : moins de maillages donc moins d'appels de rendu. Les entrées ne sont pas modifiées ;
 * le résultat est propre à un personnage (couleurs cuites) : à libérer avec `dispose()`, il n'est pas mis en cache.
 * @param {{ geo:object, color:number }[]} parts
 */
export function mergeColored(THREE, parts) {
  const g = mergeGeometries(THREE, parts.map((p) => p.geo));
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  let o = 0;
  for (const { geo, color } of parts) {
    const c = new THREE.Color(color), k = geo.attributes.position.count;
    for (let i = 0; i < k; i++) { col[o++] = c.r; col[o++] = c.g; col[o++] = c.b; }
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

// Lathe à partir de points [y, r] strictement croissants en y, lissés par une spline.
function lathe(THREE, pts, seg, smooth = 0) {
  let v = pts.map(([y, r]) => new THREE.Vector2(r, y));
  if (smooth > 0) v = new THREE.SplineCurve(v).getPoints(smooth);
  v = v.map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  return new THREE.LatheGeometry(v, seg);
}

/**
 * Membre capsule qui pend depuis y = 0. rTop/rBot : rayons haut/bas ; bulge : renflement au milieu (muscle, mollet).
 * Les deux extrémités sont arrondies : les articulations se recouvrent sans trou quand le membre plie.
 */
export function limbGeometry(THREE, { len, rTop, rBot, bulge = 0, seg = 12, cap = 3 }) {
  return cached(THREE, `limb|${q(len)}|${q(rTop)}|${q(rBot)}|${q(bulge)}|${seg}|${cap}`, () => {
    const pts = [];
    const vb = rBot * 0.9, vt = rTop * 0.9, yc = -len + vb;
    for (let i = 0; i <= cap; i++) { const a = -Math.PI / 2 + (i / cap) * (Math.PI / 2); pts.push([yc + vb * Math.sin(a), rBot * Math.cos(a)]); }
    const mid = 3;
    for (let i = 1; i < mid; i++) { const t = i / mid; pts.push([yc + (0 - yc) * t, rBot + (rTop - rBot) * t + bulge * Math.sin(Math.PI * t)]); }
    for (let i = 0; i <= cap; i++) { const a = (i / cap) * (Math.PI / 2); pts.push([vt * Math.sin(a), rTop * Math.cos(a)]); }
    // supprime les doublons de y (jonctions des arcs)
    const clean = pts.filter((p, i) => i === 0 || p[0] > pts[i - 1][0] + 1e-6);
    return lathe(THREE, clean, seg);
  });
}

// Profil du buste : [y relatif au pivot du torse, demi-largeur]. Le pivot du torse est à 0,1 m au-dessus du bassin.
const TORSO_PROFILE = [[-0.10, 0.118], [-0.02, 0.134], [0.10, 0.126], [0.22, 0.146], [0.34, 0.176], [0.44, 0.192], [0.50, 0.170], [0.535, 0.100], [0.552, 0.052], [0.56, 0.0]];
const DEPTH_RATIO = 0.58; // profondeur / largeur du buste (Paco : 0,22 / 0,40 ≈ 0,55)
export function torsoGeometry(THREE, { shape, top = "tee", seg = 12, smooth = 10 }) {
  const hem = top === "jacket";
  return cached(THREE, `torso|${q(shape.torsoW)}|${q(shape.torsoD)}|${q(shape.shoulder)}|${hem}|${seg}|${smooth}`, () => {
    const width = (y, r) => r * (y > 0.3 ? shape.shoulder * shape.torsoW : shape.torsoW);
    // Veste : le bas enveloppe le bassin (rayon > celui du bassin) et descend jusqu'à mi-fesses, au lieu d'un évasement
    // sous le bassin qui laissait voir la couleur du pantalon au-dessus (défaut vu en capture).
    const pts = hem
      ? [[-0.06, 0.144], [0.02, 0.150], [0.10, 0.140]].map(([y, r]) => [y, r * shape.torsoW]) // s'arrête à la hanche : plus bas, les cuisses la traversent
        .concat(TORSO_PROFILE.filter(([y]) => y >= 0.22).map(([y, r]) => [y, width(y, r)]))
      : TORSO_PROFILE.map(([y, r]) => [y, width(y, r)]);
    const g = lathe(THREE, pts, seg, smooth > 0 ? (hem ? smooth + 4 : smooth) : 0);
    g.scale(1, 1, (DEPTH_RATIO * shape.torsoD) / shape.torsoW);
    return g;
  });
}

export function pelvisGeometry(THREE, { shape, seg = 10 }) {
  return cached(THREE, `pelvis|${q(shape.torsoW)}|${q(shape.torsoD)}|${seg}`, () => {
    // Reste à l'intérieur du buste au-dessus de y = 0,09 (sinon une bande de la couleur du pantalon dépasse sous le haut).
    const g = lathe(THREE, [[-0.085, 0.0], [-0.07, 0.07], [-0.03, 0.118], [0.03, 0.127], [0.07, 0.116], [0.092, 0.0]], seg, 6);
    g.scale(shape.torsoW, 1, 0.60 * shape.torsoD); // moins profond que le buste (0,58) + marge : ne dépasse pas sous un haut
    return g;
  });
}

/** Jupe : cône évasé qui part de la taille (sur le pivot du bassin). Statique : elle ne suit pas les jambes. */
export function skirtGeometry(THREE, { shape, seg = 10 }) {
  return cached(THREE, `skirt|${q(shape.torsoW)}|${q(shape.torsoD)}|${seg}`, () => {
    const g = lathe(THREE, [[-0.30, 0.215], [-0.22, 0.195], [-0.10, 0.168], [0.0, 0.148], [0.09, 0.132], [0.10, 0.0]], seg, 6);
    g.scale(shape.torsoW, 1, 0.8 * shape.torsoD);
    return g;
  });
}

export function neckGeometry(THREE, { shape, seg = 8 }) {
  return cached(THREE, `neck|${q(shape.shoulder)}|${seg}`, () => lathe(THREE, [[0.50, 0.0], [0.505, 0.050], [0.60, 0.044], [0.655, 0.046], [0.66, 0.0]], seg).scale(1, 1, 0.95));
}

function ellipsoid(THREE, rx, ry, rz, cx, cy, cz, ws = 12, hs = 9) {
  return new THREE.SphereGeometry(1, ws, hs).scale(rx, ry, rz).translate(cx, cy, cz);
}
function domeGeometry(THREE, rx, ry, rz, cy, cz, thetaLen, ws, hs) {
  return new THREE.SphereGeometry(1, ws, hs, 0, Math.PI * 2, 0, Math.PI * thetaLen).scale(rx, ry, rz).translate(0, cy, cz);
}

/** Tête : ovoïde avec nez (le nez donne le sens du regard de loin). Origine au menton, y vers le haut (pivot du cou). */
export function headGeometry(THREE, { seg = 12 }) {
  return cached(THREE, `head|${seg}`, () => {
    const h = BODY.head;
    const skull = ellipsoid(THREE, 0.082, h / 2, 0.094, 0, h / 2, 0, seg, Math.max(4, Math.round(seg * 0.62)));
    const nose = ellipsoid(THREE, 0.014, 0.018, 0.02, 0, h * 0.46, 0.094, 5, 4);
    return mergeGeometries(THREE, [skull, nose]);
  });
}

/** Visage (niveau « high » seulement) : 2 yeux, petits ellipsoïdes sombres (sourcils essayés puis retirés : ils se fondaient dans la frange en bande « lunettes noires ») posés sur le crâne, fusionnés en
 * un maillage. Même repère que headGeometry. Invisibles à plus de quelques mètres : ils servent aux gros plans. */
export function faceGeometry(THREE, { seg = 6 } = {}) {
  return cached(THREE, `face|${seg}`, () => {
    const h = BODY.head, parts = [];
    for (const s of [-1, 1]) {
      parts.push(ellipsoid(THREE, 0.0095, 0.0075, 0.006, s * 0.034, h * 0.56, 0.0835, seg, 4));
    }
    return mergeGeometries(THREE, parts);
  });
}

/** Coiffure (au-dessus de la tête, repère du pivot de la tête). `null` pour chauve. */
export function hairGeometry(THREE, { style, seg = 12 }) {
  if (style === "bald") return null;
  return cached(THREE, `hair|${style}|${seg}`, () => {
    const hs = Math.max(3, Math.round(seg * 0.5)), cy = BODY.head / 2;
    const cap = (k, theta, dz = -0.004) => domeGeometry(THREE, 0.082 * k, 0.11 * k, 0.094 * k, cy + 0.003, dz, theta, seg, hs);
    switch (style) {
      case "buzz": return cap(1.035, 0.43);
      case "short": return mergeGeometries(THREE, [cap(1.07, 0.44), ellipsoid(THREE, 0.082, 0.07, 0.07, 0, cy + 0.04, -0.045, seg, hs)]);
      case "long": return mergeGeometries(THREE, [cap(1.07, 0.44), ellipsoid(THREE, 0.092, 0.14, 0.055, 0, cy - 0.05, -0.075, seg, hs)]);
      case "bun": return mergeGeometries(THREE, [cap(1.05, 0.44), ellipsoid(THREE, 0.04, 0.04, 0.04, 0, cy + 0.115, -0.07, 8, 6)]);
      case "afro": return domeGeometry(THREE, 0.125, 0.128, 0.128, cy + 0.015, -0.035, 0.62, seg, hs);
      default: return null;
    }
  });
}

export function hatGeometry(THREE, { style, seg = 12 }) {
  if (style === "none") return null;
  return cached(THREE, `hat|${style}|${seg}`, () => {
    const hs = Math.max(3, Math.round(seg * 0.5)), cy = BODY.head / 2;
    if (style === "cap") {
      return mergeGeometries(THREE, [domeGeometry(THREE, 0.092, 0.118, 0.104, cy + 0.006, -0.004, 0.46, seg, hs), ellipsoid(THREE, 0.075, 0.009, 0.062, 0, cy + 0.045, 0.108, 10, 5)]);
    }
    return domeGeometry(THREE, 0.092, 0.135, 0.104, cy + 0.004, -0.004, 0.55, seg, hs); // beanie
  });
}

export function handGeometry(THREE, { shape, seg = 6 }) {
  return cached(THREE, `hand|${q(shape.limb)}|${seg}`, () => ellipsoid(THREE, 0.036 * shape.limb, 0.05, 0.026 * shape.limb, 0, -0.045, 0, seg, 4));
}

export function shoeGeometry(THREE, { shape, seg = 8 }) {
  return cached(THREE, `shoe|${q(shape.leg)}|${seg}`, () => ellipsoid(THREE, 0.055 * shape.leg, 0.035, 0.13, 0, -0.035, 0.05, seg, 5));
}

// Segments des bras et des jambes selon la forme (rayons en mètres).
export function armSegments(THREE, { shape, seg = 8 }) {
  const k = shape.limb;
  return {
    upper: limbGeometry(THREE, { len: BODY.upperArm, rTop: 0.058 * k, rBot: 0.048 * k, bulge: 0.006 * k, seg, cap: 2 }),
    fore: limbGeometry(THREE, { len: BODY.foreArm, rTop: 0.047 * k, rBot: 0.036 * k, bulge: 0.004 * k, seg, cap: 2 }),
  };
}
export function legSegments(THREE, { shape, seg = 8 }) {
  const k = shape.leg;
  return {
    thigh: limbGeometry(THREE, { len: BODY.thigh, rTop: 0.098 * k, rBot: 0.068 * k, bulge: 0.008 * k, seg, cap: 2 }),
    shin: limbGeometry(THREE, { len: BODY.shin, rTop: 0.066 * k, rBot: 0.046 * k, bulge: 0.010 * k, seg, cap: 2 }),
  };
}

/** Bras « low » d'un seul tenant (épaule → main). */
export function lowArmGeometry(THREE, { shape }) {
  return limbGeometry(THREE, { len: BODY.upperArm + BODY.foreArm, rTop: 0.056 * shape.limb, rBot: 0.040 * shape.limb, bulge: 0.005, seg: 6, cap: 1 });
}
/** Jambe « low » d'un seul tenant (hanche → sol) : le bas (chaussure) est assombri par couleur de sommet. */
export function lowLegGeometry(THREE, { shape }) {
  return cached(THREE, `lowleg|${q(shape.leg)}`, () => {
    const len = BODY.thigh + BODY.shin + BODY.foot, k = shape.leg;
    const leg = limbGeometry(THREE, { len: len - 0.07, rTop: 0.098 * k, rBot: 0.052 * k, bulge: 0.006, seg: 6, cap: 1 });
    const shoe = new THREE.SphereGeometry(1, 6, 4).scale(0.055 * k, 0.04, 0.12).translate(0, -len + 0.04, 0.05);
    return mergeGeometries(THREE, [leg, shoe], [1, 0.16]);
  });
}
export function lowTorsoGeometry(THREE, { shape, top }) {
  return torsoGeometry(THREE, { shape, top, seg: 7, smooth: 0 });
}
