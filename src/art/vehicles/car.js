// Constructeur générique d'une voiture lisse à partir d'une « forme » (voir shapes/). Fonction pure : renvoie un
// THREE.Group conforme au contrat de `claude/boris.md` (Group +Z, origine au sol, centré, `userData.lamps/paint`,
// roues `wheel-fl|fr|rl|rr` enfants directs avec `userData.radius`). Déterministe : même graine, même résultat.
import * as THREE from '../../render/three.js';
import { curve, loft, colored, mergeGeometries } from './geom.js';
import { buildPillars, CABIN_STEPS, CABIN_RING } from './pillars.js';
import { mulberry32, hashSeed, hashString } from './rng.js';
import { BRANDS } from '../props/brands.js';
import { logoGeometry } from '../props/logo.js';
import { pickPaint, paintByName, RIMS, GLASS, TIRE, DIRT, LAMP_OFF } from './palette.js';

/** Roue : un seul maillage (pneu, disque de jante et branches à couleurs par sommet). Axe local X. */
export function makeWheel(name, x, y, z, r, ww, rim, spokes, phase, mat, twin = 0) {
  const g = new THREE.Group();
  g.name = name; g.position.set(x, y, z); g.rotation.order = 'YXZ'; g.userData.radius = r;
  const prof = [[0.64, -0.5], [0.94, -0.5], [1, -0.28], [1, 0.28], [0.94, 0.5], [0.64, 0.5]].map(([k, q]) => new THREE.Vector2(k * r, q * ww));
  const parts = [colored(new THREE.LatheGeometry(prof, 12).rotateZ(Math.PI / 2), TIRE.color)];
  for (const sx of [-1, 1]) {
    parts.push(colored(new THREE.CircleGeometry(r * 0.66, 12).rotateY(sx * Math.PI / 2).translate(sx * ww * 0.47, 0, 0), rim.dish));
    for (let i = 0; i < spokes; i++) {
      const ang = phase + (i * 2 * Math.PI) / spokes;
      parts.push(colored(new THREE.PlaneGeometry(r * 0.13, r * 0.5).rotateY(sx * Math.PI / 2).translate(sx * ww * 0.49, r * 0.37, 0).rotateX(ang), rim.color));
    }
  }
  // Jumelage (camion blindé) : second pneu côté carrosserie (`twin` = signe de x de la roue), simple cylindre à 8 pans (32 triangles) ; il tourne avec la roue.
  if (twin) parts.push(colored(new THREE.CylinderGeometry(r, r, ww * 0.95, 8).rotateZ(Math.PI / 2).translate(-twin * ww * 1.0, 0, 0), TIRE.color));
  g.add(new THREE.Mesh(mergeGeometries(parts), mat));
  return g;
}

/** Paire de lampes (gauche + droite) fusionnée en un seul maillage ; la géométrie est déjà à sa place. */
function lampPair(L, w, h, l, mat) {
  const parts = [-1, 1].map((sx) => new THREE.SphereGeometry(1, 6, 4).scale(L.rx * w, L.ry * h, L.rz * l).translate(sx * L.x * w, L.y * h, Math.sign(L.t) * Math.min(Math.abs(L.t) * l, l / 2 - L.rz * l)));   // jamais au-delà de la boîte, même sur un bus de 11,5 m
  return new THREE.Mesh(mergeGeometries(parts), mat);
}

/**
 * @param shape  forme (shapes/*.js)
 * @param spec   { type, size:{w,h,l}, color?, seed?, wear?, wheelbase? }
 */
export function buildCar(shape, { type, size, color = null, seed = 0, wear = null, wheelbase = null }) {
  const { w, h, l } = size;
  const rng = mulberry32(hashSeed(seed, hashString(type)));
  // Tirages dans un ordre fixe (ne pas réordonner sans raison : ça change tous les véhicules existants).
  const rPaint = rng(), rWear = rng(), rRim = rng(), rRoof = rng(), rSpokes = rng(), rHeight = rng(), rPhase = rng(), rAccent = rng(), rBrand = rng();   // rAccent puis rBrand ajoutés EN DERNIER : les tirages précédents (et donc les véhicules existants) ne changent pas
  const wearV = wear ?? rWear * 0.8;
  const paintHex = color ?? (shape.livery ? paintByName(shape.livery.paint) : pickPaint(rPaint));   // livrée fixe (taxi, police, utilitaires) sinon peinture de la graine
  const accentHex = shape.livery && shape.livery.accent && color == null ? pickPaint(rAccent) : null;   // couleur d'accent de la graine (cabine, bandeau) : multipliée au blanc par sommet
  const rim = RIMS[Math.min(RIMS.length - 1, Math.floor(rRim * RIMS.length))];
  const spokes = 5 + Math.floor(rSpokes * 3);                 // 5, 6 ou 7 branches
  const H = h * (1 - (shape.topAttach || 0)) * (0.955 + 0.03 * rHeight);                     // hauteur de toit variable ; la tôle de toit ajoute 0,6 % : jamais au-dessus de h
  const r = shape.wheelR * h, ww = shape.wheelW * w;
  const yBot = shape.bottom * r;

  const g = new THREE.Group();
  g.rotation.order = 'YXZ';

  // --- matériaux : budget demandé par Boris = 9 appels de dessin, 3 matériaux de carrosserie au plus (ici 2) ---
  // Métal quasi nul : sans carte d'environnement, `metalness` ne fait qu'assombrir la couleur diffuse (de 17 à 32 % avec l'ancienne valeur,
  // d'après Urus) ; les peintures de `src/style/` sont censées s'afficher telles quelles.
  const paint = new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.38 + 0.3 * wearV, metalness: 0.08 - 0.05 * wearV, vertexColors: true });
  // Verre : jeton d'Urus (base `VEHICLE_PARTS.glass`) avec la variante « F » mesurée par d5 dans le jeu (#288, rendu logiciel, luminance 31/255 au lieu de 11 :
  // « bleu nuit structuré, montants visibles ») : métal 0 (sans carte d'environnement il ne fait qu'assombrir) et un léger émissif 0x16222e. La couleur de base reste
  // celle de la règle d'Urus (verre lisible contre toutes les peintures : contraste >= 2,5) ; une forme peut l'éclaircir jusqu'à cette limite (`shape.glass.color`,
  // voir shapes/bus.js). L'émissif est constant : la nuit n'est pas testée ; le matériau est exposé en `userData.glass` pour qu'on puisse réduire `emissiveIntensity` la nuit.
  const glassSpec = { ...GLASS, metalness: 0, emissive: 0x16222e, ...(shape.glass || {}) };
  const glass = new THREE.MeshStandardMaterial(glassSpec);
  const roofDark = shape.livery && shape.livery.roofDark !== undefined ? shape.livery.roofDark : rRoof < 0.35;   // toit sombre (couleur par sommet)
  const wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 });

  // Saleté : plus sombre et brune en bas de caisse, proportionnelle à l'usure.
  const accentRgb = accentHex == null ? null : (() => { const c = new THREE.Color(accentHex); return [c.r, c.g, c.b]; })();
  // Passages de roue : assombrissement par couleur de sommet de la caisse autour de chaque roue (aucun triangle de plus). Rayon d'influence 1,35 x
  // le rayon de roue le long de la caisse, limité au bas des flancs (y01 < 0,7). Les sommets de la caisse sont espacés de l / 16 : l'effet est un
  // dégradé doux, pas un contour net. Tentative précédente en géométrie (disques sombres) abandonnée : elle cachait la jante.
  const archZ = (wheelbase ?? shape.wheelbase * l) / 2, archT = [0.5 + archZ / l, 0.5 - archZ / l], archR = (1.7 * r) / l;
  const arch = (y01, t) => { let k = 0; for (const tw of archT) k = Math.max(k, 1 - Math.min(1, Math.abs(t - tw) / archR)); const low = 1 - Math.min(1, Math.max(0, (y01 - 0.55) / 0.3)); return 1 - 0.82 * Math.sqrt(k) * low; };
  const livTint = shape.livery && shape.livery.tint && color == null ? (y01, t) => shape.livery.tint(y01, t, accentRgb) : null;   // une couleur imposée par l'appelant l'emporte sur la livrée
  const tint = (y01, t) => { const f = wearV * (1 - y01) * (1 - y01), k = 1 - 0.25 * f, m = livTint ? livTint(y01, t) : [1, 1, 1], ar = arch(y01, t); return [m[0] * k * ar * (1 + (DIRT[0] - 1) * 0.6 * f), m[1] * k * ar * (1 + (DIRT[1] - 1) * 0.6 * f), m[2] * k * ar * (1 + (DIRT[2] - 1) * 0.6 * f)]; };

  const bodyParts = [];   // tout ce qui est peint ou en plastique sombre : UN maillage (le plastique = couleur par sommet sombre)

  // --- caisse ---
  const top = curve(shape.body.top), wid = curve(shape.body.width);
  const bodyHw = (t) => 0.5 * w * 0.97 * wid(t);
  bodyParts.push(loft({
    z0: -l / 2, z1: l / 2, steps: 16, ring: 12, taper: shape.bodyTaper || 0.07, n: shape.bodyN || 3, end: shape.bodyEnd || 0, tint,
    section: (t) => ({ yb: yBot, yt: H * top(t), hwb: bodyHw(t) * 1.03, hwt: bodyHw(t) * 0.93 }),
  }));

  // --- habitacle vitré (maillage à part, matériau de verre) + tôle de toit (peinte ou sombre par sommet) ---
  const C = shape.cabin, roof = curve(C.roof);
  const cz0 = (C.t0 - 0.5) * l, cz1 = (C.t1 - 0.5) * l, tt = (t) => C.t0 + (C.t1 - C.t0) * t;
  const cabin = loft({
    z0: cz0, z1: cz1, steps: CABIN_STEPS, ring: CABIN_RING, taper: C.taper, end: C.end || 0,
    section: (t) => ({ yb: H * C.base, yt: H * roof(tt(t)), hwb: C.hwBase * w, hwt: C.hwTop * w }),
  });
  const cap = C.cap, roofTint = roofDark ? () => [0.16, 0.16, 0.18] : null;
  bodyParts.push(loft({
    z0: (cap.t0 - 0.5) * l, z1: (cap.t1 - 0.5) * l, steps: 6, ring: 10, taper: 0.3, end: cap.end || 0, tint: roofTint,
    section: (t) => { const y = H * roof(cap.t0 + (cap.t1 - cap.t0) * t); return { yb: y - 0.04 * H, yt: y + 0.006 * H, hwb: C.hwTop * w * 1.04, hwt: C.hwTop * w * 1.0 }; },
  }));

  // --- montants de toit : rubans plats posés devant le vitrage (voir pillars.js) ; ils découpent la « bulle noire » vue sur la capture en jeu de d5 ---
  bodyParts.push(buildPillars(C, roofDark, cabin));

  // --- plastiques sombres (couleur par sommet, multipliée par la peinture) : pare-chocs, calandre ---
  const B = shape.bumpers;
  // Pare-chocs : gris moyen multiplié par la peinture (donc une teinte plus sombre de la carrosserie, pas une planche noire) et moins
  // profond (65 %) pour ne pas dépasser en lame des extrémités effilées : correctif après la capture en jeu de d5 (`lineup-13.jpg`).
  for (const sz of [-1, 1]) bodyParts.push(colored(new THREE.BoxGeometry(B.width * 0.96 * w, B.h * h, B.d * 0.65 * l).translate(0, B.y * h, sz * (l / 2 - (B.d * 0.65 * l) / 2)), 0x8c9096));
  bodyParts.push(colored(new THREE.BoxGeometry(shape.grille.width * w, shape.grille.h * h, 0.02 * l).translate(0, shape.grille.y * h, l / 2 - 0.01 * l), 0x2a2c30));

  // --- accessoire de toit (enseigne de taxi, socle de barre lumineuse) : couleur par sommet sombre, dans le maillage de carrosserie ---
  const RI = shape.roofItem, roofTop = H * 1.0;
  if (RI) bodyParts.push(colored(new THREE.BoxGeometry(RI.w * w, RI.h * h, RI.d * (RI.d < 0.08 ? l : w)).translate(0, roofTop + (RI.h * h) / 2 - 0.004 * H, (RI.t - 0.5) * l), RI.color));

  // --- rétroviseurs (peinture) ---
  const M = shape.mirrors, mz = (C.t0 + 0.9 * (C.t1 - C.t0) - 0.5) * l;
  for (const sx of [-1, 1]) bodyParts.push(new THREE.SphereGeometry(1, 6, 4).scale(M.rx * w, M.ry * h, M.rz * l).translate(sx * M.x * w, M.y * H, mz));

  // --- logo de marque fictive sur les deux flancs (registre de props/brands.js), dans le maillage de carrosserie ---
  let brandId = null;
  const BR = shape.livery && shape.livery.brand;
  if (BR && color == null) {
    const pool = BRANDS.filter((b) => (BR.ids ? BR.ids.includes(b.id) : BR.categories.includes(b.category)));
    const brand = pool[Math.min(pool.length - 1, Math.floor(rBrand * pool.length))];
    brandId = brand.id;
    const bt = BR.t, zc = (bt - 0.5) * l, yc = (yBot + H * top(bt)) / 2, lw = BR.wl * l, lh = BR.hh * H;
    for (const sx of [-1, 1]) bodyParts.push(logoGeometry(brand, lw, lh, 'linear').rotateY(sx * Math.PI / 2).translate(sx * (0.98 * bodyHw(bt) + 0.01), yc, zc));
  }

  g.add(new THREE.Mesh(mergeGeometries(bodyParts), paint));
  g.add(new THREE.Mesh(cabin, glass));

  // --- gyrophare : UN maillage (budget) à moitiés rouge et bleue par sommet ; Boris le fait clignoter avec material.color
  //     (userData.on = couleur allumée = blanc, éteint 0x222222 : les couleurs de sommet s'assombrissent) ---
  if (shape.siren) {
    const RIs = shape.roofItem, sw = RIs.w * w / 2, sh = RIs.h * h * 0.8, sd = RIs.d * l * 0.9, sy = roofTop + RIs.h * h + sh / 2 - 0.004 * H;
    const halves = shape.siren.colors.map((c, i) => colored(new THREE.BoxGeometry(sw * 0.96, sh, sd).translate((i === 0 ? -1 : 1) * sw / 2, sy, (RIs.t - 0.5) * l), c));
    const sm = new THREE.Mesh(mergeGeometries(halves), new THREE.MeshBasicMaterial({ color: 0x222222, vertexColors: true }));
    sm.userData.on = 0xffffff;
    g.add(sm); g.userData.siren = [sm];
  }

  // --- roues (enfants directs du Group, noms du contrat) ---
  const wb = (wheelbase ?? shape.wheelbase * l), wz = wb / 2, wx = w / 2 - ww / 2 - 0.02;
  for (const [n, sx, sz] of [['fl', -1, 1], ['fr', 1, 1], ['rl', -1, -1], ['rr', 1, -1]]) {
    g.add(makeWheel('wheel-' + n, sx * wx, r, sz * wz, r, ww, rim, spokes, rPhase * Math.PI, wheelMat, shape.twinRear && sz < 0 ? sx : 0));
  }

  // --- lampes : un matériau par groupe (le rendu change `material.color`), une paire fusionnée par groupe ---
  const lamps = { head: [], tail: [], rev: [] };
  for (const key of ['head', 'tail', 'rev']) {
    if (!shape.lamps[key]) continue;   // `rev` est facultatif dans le contrat de Boris
    const m = lampPair(shape.lamps[key], w, h, l, new THREE.MeshBasicMaterial({ color: LAMP_OFF[key] }));
    g.add(m); lamps[key].push(m);
  }

  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // Lampes et gyrophare : minuscules, ils ne projettent ni ne reçoivent d'ombre (moins d'appels dans la passe d'ombres ; mesure en jeu de d5 : chaque maillage est dessiné deux fois avec les ombres).
  for (const m of [...lamps.head, ...lamps.tail, ...lamps.rev, ...(g.userData.siren || [])]) { m.castShadow = false; m.receiveShadow = false; }
  g.userData.lamps = lamps;
  g.userData.paint = paint;
  g.userData.glass = glass;   // pour atténuer l'émissif la nuit (aucun consommateur aujourd'hui)
  g.userData.art = { type, seed, wear: wearV, paint: paintHex, accent: accentHex, brand: brandId, roofH: H, rim: rim.name, spokes, roofDark };
  return g;
}
