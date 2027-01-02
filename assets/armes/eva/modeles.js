// Modèles d'armes d'Eva (#418) : générés par code, aucun asset tiers. Décor de jeu, sans détail fonctionnel.
// Même repère que src/characters/weapons.js : canon le long de −Y, dessus +Z, côté X, prise à l'origine.
// Un profil 2D est donné en (u = vers l'avant, v = vers le haut), en mètres, puis extrudé sur l'épaisseur.

const cache = new WeakMap();

function outils(THREE) {
  const prof = (pts, w, bevel = 0.004) => {
    const s = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v)));
    const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 });
    g.translate(0, 0, -(w - 2 * bevel) / 2);
    // (x, y, z) -> (−z, −x, y) : rotation pure
    g.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
    return g;
  };
  // cylindre le long du canon, de u0 à u1, à la hauteur v
  const tube = (r, u0, u1, v, seg = 14) => new THREE.CylinderGeometry(r, r, u1 - u0, seg).translate(0, -(u0 + u1) / 2, v);
  // révolution : profil [rayon, hauteur] ; `lathe` couche l'axe le long du canon, `debout` le garde vertical
  const rev = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg);
  const lathe = (pts, v, seg = 14) => rev(pts, seg).rotateX(Math.PI).translate(0, 0, v);
  const debout = (pts, u, seg = 14) => rev(pts, seg).rotateX(Math.PI / 2).translate(0, -u, 0);
  return { prof, tube, lathe, debout };
}

// Fusion des volumes de même matériau : un maillage (un appel de dessin) par matériau.
function fusion(THREE, liste) {
  const pos = [], nor = [];
  for (const g of liste) {
    const n = g.index ? g.toNonIndexed() : g;
    pos.push(...n.attributes.position.array);
    nor.push(...n.attributes.normal.array);
    if (n !== g) n.dispose();
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

const DEFS = {
  pistol: ({ prof, tube }) => ({
    steel: [prof([[-0.035, 0.022], [0.175, 0.022], [0.175, 0.058], [0.165, 0.064], [-0.028, 0.064], [-0.035, 0.055]], 0.030), tube(0.008, 0.17, 0.19, 0.045)],
    dark: [prof([[-0.030, 0.022], [0.150, 0.022], [0.150, 0.006], [0.085, 0.004], [0.080, -0.028], [0.030, -0.030], [0.016, -0.004], [0.006, -0.090], [-0.042, -0.086], [-0.022, 0.0], [-0.042, 0.016]], 0.028),
      prof([[0.050, 0.004], [0.056, 0.004], [0.048, -0.022], [0.042, -0.020]], 0.008, 0.001),
      prof([[-0.028, 0.064], [-0.014, 0.064], [-0.016, 0.072], [-0.028, 0.072]], 0.020, 0.001), prof([[0.156, 0.064], [0.164, 0.064], [0.162, 0.072], [0.156, 0.072]], 0.006, 0.001)],
  }),
  smg: ({ prof, tube }) => ({
    dark: [prof([[-0.05, 0.0], [0.24, 0.0], [0.24, 0.062], [0.22, 0.072], [-0.04, 0.072], [-0.05, 0.05]], 0.042),
      prof([[-0.016, 0.0], [0.028, 0.0], [0.004, -0.095], [-0.042, -0.088]], 0.030),
      tube(0.016, 0.24, 0.33, 0.038), tube(0.010, 0.33, 0.36, 0.038),
      prof([[0.0, 0.072], [0.02, 0.072], [0.016, 0.09], [0.002, 0.09]], 0.014, 0.001), prof([[0.205, 0.072], [0.22, 0.072], [0.216, 0.092], [0.209, 0.092]], 0.008, 0.001)],
    steel: [prof([[0.12, 0.0], [0.168, 0.0], [0.190, -0.155], [0.145, -0.162]], 0.024),
      prof([[0.028, 0.0], [0.09, 0.0], [0.082, -0.032], [0.036, -0.032], [0.028, -0.006], [0.036, -0.006], [0.042, -0.025], [0.076, -0.025], [0.080, -0.006], [0.028, -0.006]], 0.010, 0.001)],
  }),
  rifle: ({ prof, tube }) => ({
    dark: [prof([[-0.06, -0.005], [0.26, -0.005], [0.26, 0.060], [-0.04, 0.066], [-0.06, 0.05]], 0.044),
      prof([[-0.016, -0.005], [0.030, -0.005], [0.002, -0.100], [-0.042, -0.094]], 0.030),
      tube(0.012, 0.44, 0.54, 0.036), tube(0.017, 0.50, 0.545, 0.036), tube(0.014, -0.11, -0.06, 0.032),
      prof([[0.01, 0.064], [0.24, 0.060], [0.24, 0.072], [0.01, 0.076]], 0.022, 0.001), prof([[0.02, 0.076], [0.055, 0.076], [0.048, 0.102], [0.03, 0.102]], 0.020, 0.002),
      prof([[0.465, 0.045], [0.485, 0.045], [0.478, 0.098], [0.470, 0.098]], 0.010, 0.001)],
    grey: [prof([[0.26, -0.008], [0.44, 0.004], [0.44, 0.062], [0.26, 0.066]], 0.052, 0.008),
      prof([[-0.10, 0.058], [-0.29, 0.050], [-0.29, -0.070], [-0.25, -0.074], [-0.13, -0.012], [-0.10, 0.004]], 0.040, 0.006)],
    steel: [prof([[0.115, -0.005], [0.170, -0.005], [0.190, -0.080], [0.235, -0.160], [0.180, -0.178], [0.138, -0.095]], 0.026),
      prof([[0.028, -0.005], [0.095, -0.005], [0.086, -0.040], [0.036, -0.038], [0.028, -0.012], [0.036, -0.012], [0.042, -0.031], [0.080, -0.033], [0.084, -0.012], [0.028, -0.012]], 0.010, 0.001)],
  }),
  shotgun: ({ prof, tube }) => ({
    dark: [prof([[-0.06, -0.008], [0.16, -0.008], [0.16, 0.052], [-0.02, 0.056], [-0.06, 0.04]], 0.044),
      tube(0.014, 0.16, 0.67, 0.036), tube(0.013, 0.16, 0.60, 0.006),
      prof([[0.028, -0.008], [0.095, -0.008], [0.086, -0.042], [0.036, -0.040], [0.028, -0.015], [0.036, -0.015], [0.042, -0.033], [0.080, -0.035], [0.084, -0.015], [0.028, -0.015]], 0.010, 0.001),
      prof([[0.645, 0.048], [0.660, 0.048], [0.656, 0.062], [0.650, 0.062]], 0.008, 0.001)],
    wood: [prof([[0.27, -0.028], [0.47, -0.026], [0.49, -0.006], [0.49, 0.026], [0.27, 0.026]], 0.052, 0.012),
      prof([[-0.06, 0.042], [-0.14, 0.022], [-0.31, 0.012], [-0.31, -0.108], [-0.28, -0.110], [-0.13, -0.050], [-0.04, -0.060], [-0.012, -0.008], [-0.06, -0.006]], 0.040, 0.010)],
  }),
  knife: ({ prof }) => ({
    steel: [prof([[0.055, -0.016], [0.19, -0.016], [0.265, 0.014], [0.215, 0.018], [0.055, 0.018]], 0.006, 0.002),
      prof([[0.045, -0.028], [0.057, -0.028], [0.057, 0.028], [0.045, 0.028]], 0.022, 0.002)],
    dark: [prof([[-0.055, -0.018], [-0.02, -0.012], [0.015, -0.018], [0.046, -0.013], [0.046, 0.015], [-0.055, 0.017]], 0.024, 0.008)],
  }),
  bat: ({ tube }) => ({ // profil de révolution, même longueur que l'actuelle (−0,125 à 0,725)
    wood: [new (tube.T.LatheGeometry)([[0, -0.125], [0.029, -0.122], [0.029, -0.105], [0.016, -0.09], [0.015, 0.14], [0.022, 0.30], [0.037, 0.52], [0.040, 0.68], [0.032, 0.718], [0, 0.725]].map(([r, u]) => new tube.T.Vector2(r, u)), 18).rotateX(Math.PI)],
    dark: [tube(0.0175, -0.09, 0.07, 0)],
  }),
  sniper: ({ prof, tube, lathe }) => ({
    dark: [prof([[-0.06, -0.005], [0.20, -0.005], [0.20, 0.048], [-0.04, 0.052], [-0.06, 0.04]], 0.044),
      tube(0.012, 0.20, 0.72, 0.030), tube(0.018, 0.70, 0.775, 0.030),
      lathe([[0, -0.11], [0.028, -0.11], [0.028, -0.07], [0.016, -0.04], [0.016, 0.06], [0.014, 0.19], [0.030, 0.24], [0.030, 0.33], [0, 0.33]], 0.095),
      prof([[0.00, 0.050], [0.025, 0.050], [0.025, 0.082], [0.00, 0.082]], 0.016, 0.001), prof([[0.12, 0.048], [0.145, 0.048], [0.145, 0.082], [0.12, 0.082]], 0.016, 0.001),
      prof([[0.028, -0.005], [0.095, -0.005], [0.086, -0.040], [0.036, -0.038], [0.028, -0.012], [0.036, -0.012], [0.042, -0.031], [0.080, -0.033], [0.084, -0.012], [0.028, -0.012]], 0.010, 0.001)],
    wood: [prof([[-0.06, 0.038], [-0.15, 0.024], [-0.33, 0.028], [-0.33, -0.092], [-0.30, -0.094], [-0.14, -0.045], [-0.04, -0.092], [0.004, -0.086], [0.024, -0.008], [-0.06, -0.006]], 0.040, 0.010),
      prof([[0.12, -0.022], [0.42, -0.010], [0.42, 0.018], [0.12, 0.018]], 0.046, 0.010)],
    steel: [prof([[0.11, -0.005], [0.17, -0.005], [0.17, -0.070], [0.11, -0.070]], 0.026)],
  }),
  heavy: ({ prof, tube, lathe }) => ({
    olive: [tube(0.048, -0.22, 0.62, 0.04, 16), lathe([[0, -0.35], [0.085, -0.35], [0.085, -0.34], [0.048, -0.21], [0, -0.21]], 0.04),
      lathe([[0, 0.62], [0.036, 0.62], [0.070, 0.68], [0.070, 0.73], [0.020, 0.82], [0, 0.83]], 0.04)],
    dark: [prof([[-0.016, -0.004], [0.028, -0.004], [0.006, -0.100], [-0.040, -0.092]], 0.030),
      prof([[0.36, -0.004], [0.40, -0.004], [0.39, -0.100], [0.35, -0.096]], 0.028),
      prof([[0.06, 0.085], [0.13, 0.085], [0.12, 0.135], [0.07, 0.135]], 0.020, 0.002),
      tube(0.053, 0.02, 0.05, 0.04, 16), tube(0.053, 0.56, 0.62, 0.04, 16)],
  }),
  thrown: ({ prof, debout }) => ({
    olive: [debout([[0, -0.052], [0.022, -0.048], [0.042, -0.022], [0.045, 0.004], [0.036, 0.030], [0.016, 0.043], [0, 0.044]], 0.04)],
    steel: [debout([[0, 0.040], [0.015, 0.040], [0.015, 0.062], [0, 0.062]], 0.04, 10),
      prof([[0.040, 0.062], [0.064, 0.058], [0.092, 0.010], [0.090, -0.028], [0.082, -0.028], [0.084, 0.008], [0.060, 0.048], [0.040, 0.052]], 0.012, 0.001)],
  }),
};

function ressources(THREE) {
  let a = cache.get(THREE);
  if (a) return a;
  const m = (color, roughness, metalness) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  a = { geos: new Map(), mats: { dark: m(0x26272b, 0.55, 0.45), grey: m(0x45474d, 0.7, 0.2), steel: m(0x9a9ea6, 0.35, 0.8), wood: m(0x7a5230, 0.75, 0), olive: m(0x4a5230, 0.7, 0.2) } };
  cache.set(THREE, a);
  return a;
}

export const CLES = Object.keys(DEFS);

/** Groupe d'une arme, ou null si la clé n'a pas de modèle (garder alors la forme actuelle). */
export function createWeaponModel(THREE, key, { castShadow = true } = {}) {
  if (!DEFS[key]) return null;
  const a = ressources(THREE);
  let parts = a.geos.get(key);
  if (!parts) {
    const o = outils(THREE);
    o.tube.T = THREE;
    parts = Object.entries(DEFS[key](o)).map(([mat, liste]) => [mat, fusion(THREE, liste)]);
    a.geos.set(key, parts);
  }
  const g = new THREE.Group();
  g.name = `weapon-${key}`;
  for (const [mat, geo] of parts) {
    const mesh = new THREE.Mesh(geo, a.mats[mat]);
    mesh.castShadow = castShadow;
    g.add(mesh);
  }
  return g;
}
