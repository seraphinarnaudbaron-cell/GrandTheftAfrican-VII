// Ponts et passerelles de Wi : modèles générés par code (aucun asset externe, aucune licence tierce).
// Géométrie PURE (sans Three.js). Repère local : origine au milieu du tablier, X = longueur, Y = haut, Z = largeur ; la surface où l'on roule est à y = 0.
// Sortie : { type, boites: [{ mat, c:[x,y,z], t:[lx,ly,lz], rz }] } ; rz = rotation autour de Z (radians). Unités : mètres.
export const COULEURS = { pierre: 0x8d877a, pierreClaire: 0xa8a193, beton: 0xb4b2ac, asphalte: 0x45464a, metal: 0x7d848c, bois: 0x8a6238, boisSombre: 0x5e4022 };
export const TYPES = ['pierre', 'routier', 'passerelle'];
const DEFAUTS = { pierre: { longueur: 8, largeur: 6, hauteur: 2.5 }, routier: { longueur: 20, largeur: 7, hauteur: 4 }, passerelle: { longueur: 8, largeur: 1.6, hauteur: 1.5 } };

export function typePour({ longueur, carrossable = true }) { return !carrossable ? 'passerelle' : longueur <= 12 ? 'pierre' : 'routier'; }

export function creerPont(type, opts = {}) {
  if (!TYPES.includes(type)) throw new Error(`type de pont inconnu : ${type}`);
  const o = { ...DEFAUTS[type], ...opts };
  for (const k of ['longueur', 'largeur', 'hauteur']) if (!(Number.isFinite(o[k]) && o[k] > 0)) throw new Error(`${k} doit être un nombre positif`);
  const { longueur: L, largeur: W, hauteur: H } = o; const boites = [];
  const b = (mat, x, y, z, lx, ly, lz, rz = 0) => boites.push({ mat, c: [x, y, z], t: [lx, ly, lz], rz });
  const bords = [-1, 1];
  const repartir = (pas) => { const n = Math.max(1, Math.ceil(L / pas)); return Array.from({ length: n + 1 }, (_, i) => -L / 2 + (i * L) / n); };
  if (type === 'pierre') {
    b('asphalte', 0, -0.05, 0, L, 0.1, W);
    const culee = Math.min(1, L * 0.12); const demi = L / 2 - culee; const epais = 0.35;
    const fleche = Math.max(0.2, Math.min(H - 0.6, demi * 0.6)); const naissance = -0.45 - fleche;
    const arc = (x) => naissance + fleche * Math.sqrt(Math.max(0, 1 - (x / demi) ** 2));
    const n = 14;
    for (let i = 0; i < n; i++) {   // voûte en claveaux + remplissage jusque sous la chaussée
      const x0 = -demi * Math.cos((Math.PI * i) / n), x1 = -demi * Math.cos((Math.PI * (i + 1)) / n); const y0 = arc(x0), y1 = arc(x1);
      b('pierreClaire', (x0 + x1) / 2, (y0 + y1) / 2 + epais / 2, 0, Math.hypot(x1 - x0, y1 - y0) + 0.03, epais, W, Math.atan2(y1 - y0, x1 - x0));
      const bas = Math.min(-0.1, Math.min(y0, y1) + epais * 0.7);
      if (bas < -0.1) b('pierre', (x0 + x1) / 2, (bas - 0.1) / 2, 0, x1 - x0, -0.1 - bas, W - 0.04);
    }
    for (const s of bords) {
      b('pierre', s * (L / 2 - culee / 2), (-0.1 - H) / 2, 0, culee, H - 0.1, W + 0.1);
      b('pierre', 0, 0.4, s * (W / 2 + 0.15), L, 0.8, 0.3); b('pierreClaire', 0, 0.86, s * (W / 2 + 0.15), L + 0.1, 0.12, 0.4);
    }
  } else if (type === 'routier') {
    b('asphalte', 0, -0.05, 0, L, 0.1, W);
    b('beton', 0, -0.4, 0, L, 0.6, W + 0.6);
    for (const x of repartir(10).slice(1, -1)) { b('beton', x, -0.7 - (H - 0.7) / 2, 0, 0.7, Math.max(0.1, H - 0.7), W * 0.6); b('beton', x, -0.85, 0, 1.1, 0.3, W + 0.4); }
    for (const s of bords) {
      b('beton', s * (L / 2 - 0.4), (-0.7 - H) / 2, 0, 0.8, Math.max(0.1, H - 0.7), W + 0.6);
      b('metal', 0, 0.62, s * (W / 2 + 0.15), L, 0.3, 0.08);
      for (const x of repartir(2)) b('metal', x, 0.35, s * (W / 2 + 0.22), 0.1, 0.9, 0.08);
    }
  } else {
    const n = Math.ceil(L / 0.3); const pas = L / n;
    for (let i = 0; i < n; i++) b('bois', -L / 2 + pas * (i + 0.5), -0.04, 0, pas - 0.02, 0.08, W);
    for (const s of bords) {
      b('boisSombre', 0, -0.2, s * (W / 2 - 0.15), L, 0.24, 0.16);
      for (const x of repartir(2)) b('boisSombre', x, 0.42, s * (W / 2 + 0.05), 0.1, 1.24, 0.1);
      b('bois', 0, 1.05, s * (W / 2 + 0.05), L, 0.08, 0.14); b('bois', 0, 0.55, s * (W / 2 + 0.05), L, 0.08, 0.06);
      for (const bout of bords) b('boisSombre', bout * (L / 2 - 0.2), -0.2 - H / 2, s * (W / 2 - 0.15), 0.2, H, 0.2);
    }
  }
  const pente = o.pente ?? 0;   // hauteur(extrémité +X) - hauteur(extrémité -X), en mètres ; y = 0 reste au milieu du tablier
  if (!Number.isFinite(pente) || Math.abs(pente) > L / 4) throw new Error('pente : au plus un quart de la longueur');
  if (pente) incliner(boites, pente, L);
  return { type, longueur: L, largeur: W, hauteur: H, pente, boites };
}

// Cisaille le pont le long de X. Les pièces allongées en X pivotent ; les appuis et poteaux restent verticaux, et les appuis
// (bas sous -0,7 m) sont rallongés vers le bas pour toucher encore le fond du côté le plus haut.
function incliner(boites, pente, L) {
  for (const bo of boites) {
    const [x, y] = bo.c; const [lx, ly] = bo.t; const dy = (pente * x) / L;
    if (bo.rz || lx > Math.max(ly, 1.2)) {   // tablier, parapets, lisses, claveaux
      const dx = Math.cos(bo.rz) * lx; const h = Math.sin(bo.rz) * lx + (pente * dx) / L;
      bo.rz = Math.atan2(h, dx); bo.t = [Math.hypot(dx, h), ly, bo.t[2]]; bo.c = [x, y + dy, bo.c[2]];
    } else if (y - ly / 2 < -0.7) {
      const haut = y + ly / 2 + dy; const bas = y - ly / 2 - Math.abs(pente) / 2;
      bo.c = [x, (haut + bas) / 2, bo.c[2]]; bo.t = [lx, haut - bas, bo.t[2]];
    } else bo.c = [x, y + dy, bo.c[2]];
  }
}

/** Volumes de collision dans le repère local (tablier + deux garde-corps), même format que `boites`. À brancher par la physique. */
export function collisions(pont) {
  const { longueur: L, largeur: W, pente = 0, type } = pont; const rz = Math.atan2(pente, L); const l = Math.hypot(L, pente);
  const hautGarde = type === 'routier' ? 0.8 : type === 'pierre' ? 0.92 : 1.09;
  const zGarde = type === 'pierre' ? W / 2 + 0.15 : type === 'routier' ? W / 2 + 0.15 : W / 2 + 0.05;
  const epais = type === 'pierre' ? 0.3 : 0.1;
  return [{ role: 'tablier', c: [0, -0.15, 0], t: [l, 0.3, W], rz },
    ...[-1, 1].map((s) => ({ role: 'garde-corps', c: [0, hautGarde / 2, s * zGarde], t: [l, hautGarde, epais], rz }))];
}

/** Objet Three.js : un InstancedMesh par matériau (au plus 3 appels de dessin par pont). THREE est fourni par l'appelant. */
export function versThree(THREE, pont) {
  const groupe = new THREE.Group(); groupe.name = `pont-${pont.type}`;
  const geo = new THREE.BoxGeometry(1, 1, 1); const d = new THREE.Object3D();
  const parMat = new Map();
  for (const bo of pont.boites) (parMat.get(bo.mat) || parMat.set(bo.mat, []).get(bo.mat)).push(bo);
  for (const [mat, liste] of parMat) {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: COULEURS[mat], roughness: mat === 'metal' ? 0.5 : 0.95, metalness: mat === 'metal' ? 0.15 : 0 }), liste.length);
    liste.forEach((bo, i) => { d.position.set(...bo.c); d.scale.set(...bo.t); d.rotation.set(0, 0, bo.rz); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
    m.castShadow = m.receiveShadow = true; groupe.add(m);
  }
  return groupe;
}
