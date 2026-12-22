// Accessoires d'Ao : formes PROCÉDURALES originales (aucun asset externe, aucune marque). Unités : mètres.
// Chaque accessoire = UN maillage (couleurs par sommet), donc un appel de dessin. Repère « personnage » : Y haut, +Z devant, +X gauche du personnage.
// `m` = mesures du personnage (mesures.js). `os` = os qui porte l'objet. Aucune déformation : l'objet est rigide, l'os le déplace.
// Pour les objets tenus, le repère est celui de la main : origine au centre de la paume, -Y le long de l'avant-bras (vers les doigts).

export const ACCESSOIRES = {
  casquette: { os: "head", type: "tete" },
  bonnet: { os: "head", type: "tete" },
  chapeau: { os: "head", type: "tete" },
  lunettes_soleil: { os: "head", type: "visage" },
  lunettes_vue: { os: "head", type: "visage" },
  sac_a_dos: { os: "spine02", type: "dos" },
  sac_bandouliere: { os: "spine03", type: "dos" },
  telephone: { os: "wristR", type: "main" },
  bouteille: { os: "wristR", type: "main" },
  marteau: { os: "wristR", type: "main" },
  mallette: { os: "wristL", type: "main" },
};

const TEINTES = [0x2f4a7a, 0x8a2f2f, 0x2f6b45, 0x2b2b2f, 0xb08a3e, 0x6a4a7a, 0x9a9a9f, 0x1f6f78];

/** Fusionne des parties { geo, color, pos?, rot?, scale? } en une géométrie avec couleurs par sommet. */
export function fusion(THREE, parties) {
  const pos = [], nor = [], col = [], c = new THREE.Color(), o = new THREE.Object3D();
  for (const p of parties) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    o.position.set(...(p.pos || [0, 0, 0])); o.rotation.set(...(p.rot || [0, 0, 0])); o.scale.set(...(p.scale || [1, 1, 1])); o.updateMatrix();
    g.applyMatrix4(o.matrix);
    c.setHex(p.color);
    const P = g.getAttribute("position"), N = g.getAttribute("normal");
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(c.r, c.g, c.b); }
    g.dispose(); p.geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

/** Sangle plate passant par les points donnés : un ruban de boîtes (largeur `l`, épaisseur 6 mm). */
function sangle(P, THREE, points, l) {
  const o = new THREE.Object3D();
  for (let i = 1; i < points.length; i++) {
    const a = new THREE.Vector3(...points[i - 1]), b = new THREE.Vector3(...points[i]), d = b.clone().sub(a), n = d.length();
    if (n < 1e-4) continue;
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    P.push({ geo: new THREE.BoxGeometry(l, n + 0.008, 0.006), color: 0x2b2b2f, pos: a.add(b).multiplyScalar(0.5).toArray(), rot: [o.rotation.x, o.rotation.y, o.rotation.z] });
  }
}

/** Géométrie d'un accessoire ajustée aux mesures `m`, dans le repère personnage (ou main). `teinte` = entier (variante de couleur). */
export function construire(THREE, id, m, teinte = 0) {
  const T = TEINTES[Math.abs(teinte | 0) % TEINTES.length];
  const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const cyl = (a, b, h, n = 14, ouvert = false) => new THREE.CylinderGeometry(a, b, h, n, 1, ouvert);
  const dome = (angle = 0.5) => new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI * angle);
  const tore = (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 6, 18, arc);
  const H = m.tete, rx = H.largeur / 2 + 0.008, rz = H.profondeur / 2 + 0.008, cz = H.z, front = H.front, haut = Math.max(0.05, H.sommet - front);
  const P = [];
  if (id === "casquette") {
    P.push({ geo: dome(0.5), color: T, pos: [0, front, cz], scale: [rx, haut + 0.012, rz] });
    P.push({ geo: cyl(1, 1, 1, 16), color: T, pos: [0, front + 0.004, cz + rz], scale: [rx * 0.78, 0.008, 0.062], rot: [0.08, 0, 0] });
    P.push({ geo: dome(0.5), color: T, pos: [0, front + haut + 0.01, cz], scale: [0.012, 0.008, 0.012] });
  } else if (id === "bonnet") {
    P.push({ geo: dome(0.55), color: T, pos: [0, front + 0.006, cz], scale: [rx, haut + 0.035, rz] });
    P.push({ geo: cyl(1, 1, 1, 18, true), color: 0x2b2b2f, pos: [0, front - 0.006, cz], scale: [rx + 0.003, 0.034, rz + 0.003] });
  } else if (id === "chapeau") {
    P.push({ geo: cyl(1, 1, 1, 22), color: 0x6b5236, pos: [0, front + 0.006, cz], scale: [rx + 0.075, 0.007, rz + 0.075] });
    P.push({ geo: cyl(0.86, 1, 1, 18), color: 0x6b5236, pos: [0, front + 0.01 + haut * 0.42, cz], scale: [rx, haut * 0.84, rz] });
    P.push({ geo: dome(0.5), color: 0x6b5236, pos: [0, front + 0.01 + haut * 0.84, cz], scale: [rx * 0.86, 0.022, rz * 0.86] });
    P.push({ geo: cyl(1, 1, 1, 18, true), color: 0x2b2b2f, pos: [0, front + 0.022, cz], scale: [rx + 0.003, 0.022, rz + 0.003] });
  } else if (id === "lunettes_soleil" || id === "lunettes_vue") {
    const soleil = id === "lunettes_soleil", y = m.yeux.y, z = m.yeux.z + 0.014, e = m.yeux.ecart / 2, r = 0.024, monture = soleil ? 0x18181b : 0x5a4632;
    for (const s of [-1, 1]) {
      P.push({ geo: tore(r, 0.0028), color: monture, pos: [s * e, y, z], scale: [1.12, 0.82, 1] });
      if (soleil) P.push({ geo: new THREE.CircleGeometry(r, 18), color: 0x101418, pos: [s * e, y, z], scale: [1.12, 0.82, 1] });
      const x = s * (H.largeur / 2 + 0.004), longueur = Math.max(0.05, z - (cz - 0.005));
      P.push({ geo: box(0.004, 0.004, longueur), color: monture, pos: [x, y + 0.006, z - longueur / 2] });
      const bord = s * (e + r * 1.1);
      P.push({ geo: box(Math.max(0.004, Math.abs(x - bord)), 0.004, 0.004), color: monture, pos: [(x + bord) / 2, y + 0.006, z] });
    }
    P.push({ geo: box(Math.max(0.006, 2 * (e - r * 1.1)), 0.004, 0.004), color: monture, pos: [0, y + 0.008, z] });
  } else if (id === "sac_a_dos") {
    const D = m.dos, haut2 = D.haut - 0.05, bas = haut2 - 0.34, yc = (haut2 + bas) / 2;
    let dosZ = Infinity; for (let y = bas; y <= haut2; y += 0.05) for (const x of [-0.09, 0, 0.09]) dosZ = Math.min(dosZ, D.surface(x, y, -1));
    const zc = dosZ - 0.058;
    P.push({ geo: box(0.27, 0.32, 0.12), color: T, pos: [0, yc, zc] });
    P.push({ geo: cyl(0.06, 0.06, 0.27, 12), color: T, pos: [0, yc + 0.16, zc], rot: [0, 0, Math.PI / 2] });
    P.push({ geo: box(0.2, 0.15, 0.035), color: 0x2b2b2f, pos: [0, yc - 0.06, zc - 0.075] });
    const e = Math.min(0.1, D.largeur * 0.38);
    for (const s of [-1, 1]) {
      const x = s * e, ys = [D.haut - 0.26, D.haut - 0.19, D.haut - 0.12, D.haut - 0.06, D.haut - 0.015];
      const devant = ys.map((y) => [x, y, D.surface(x, y, 1) + 0.008]);
      sangle(P, THREE, [[x, D.haut - 0.3, zc + 0.05], ...devant, [x, D.haut + 0.012, D.surface(x, D.haut - 0.02, -1) + 0.02], [x, haut2, zc + 0.05]], 0.032);
    }
  } else if (id === "sac_bandouliere") {
    const D = m.dos, x = D.largeur / 2 + 0.06, y = D.bas - 0.02, x0 = -D.largeur * 0.34, y0 = D.haut - 0.02;
    P.push({ geo: box(0.085, 0.2, 0.24), color: T, pos: [x, y - 0.09, D.centre] });
    P.push({ geo: box(0.092, 0.07, 0.246), color: 0x2b2b2f, pos: [x, y - 0.01, D.centre] });
    for (const sens of [1, -1]) {
      const pts = [];
      for (let i = 0; i <= 6; i++) { const f = i / 6, px = x0 + (x - x0) * f, py = y0 + (y - y0) * f; pts.push([px, py, D.surface(px, py, sens) + sens * 0.008]); }
      sangle(P, THREE, [...pts, [x, y, D.centre + sens * 0.1]], 0.028);
    }
    sangle(P, THREE, [[x0, y0, D.surface(x0, y0 - 0.02, 1) + 0.008], [x0, y0 + 0.035, D.centre], [x0, y0, D.surface(x0, y0 - 0.02, -1) - 0.008]], 0.028);
  } else if (id === "telephone") {
    P.push({ geo: box(0.072, 0.145, 0.009), color: 0x1b1d22, pos: [0, -0.035, 0.022] });
    P.push({ geo: box(0.064, 0.128, 0.002), color: 0x5f8fd6, pos: [0, -0.035, 0.0272] });
  } else if (id === "bouteille") {
    P.push({ geo: cyl(0.032, 0.032, 0.17, 14), color: 0x3f8f5a, pos: [0, 0, 0.03], rot: [Math.PI / 2, 0, 0] });
    P.push({ geo: cyl(0.014, 0.03, 0.035, 14), color: 0x3f8f5a, pos: [0, 0, 0.1325], rot: [Math.PI / 2, 0, 0] });
    P.push({ geo: cyl(0.015, 0.015, 0.02, 10), color: 0xe8e8e8, pos: [0, 0, 0.16], rot: [Math.PI / 2, 0, 0] });
  } else if (id === "marteau") {
    P.push({ geo: cyl(0.015, 0.017, 0.29, 10), color: 0x8a6238, pos: [0, 0, 0.095], rot: [Math.PI / 2, 0, 0] });
    P.push({ geo: box(0.034, 0.11, 0.036), color: 0x70757d, pos: [0, 0, 0.245] });
  } else if (id === "mallette") {
    P.push({ geo: box(0.085, 0.27, 0.38), color: 0x4a3222, pos: [0, -0.21, 0] });
    P.push({ geo: tore(0.05, 0.009, Math.PI), color: 0x222226, pos: [0, -0.075, 0], rot: [0, Math.PI / 2, 0] });
    for (const z of [-0.11, 0.11]) P.push({ geo: box(0.09, 0.03, 0.022), color: 0xb9a15a, pos: [0, -0.09, z] });
  } else throw new Error(`accessoire inconnu : ${id}`);
  return fusion(THREE, P);
}
