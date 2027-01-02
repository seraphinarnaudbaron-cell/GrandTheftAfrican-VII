// Objets relevés sur les photos du propriétaire (reels.json) : mur et portail du cimetière, conteneurs, mobilier, clôture.
// Formes simples écrites à la main, un seul maillage (couleurs de sommets). Lampadaires et banc : modèles d'Eo.
import * as THREE from "../../../../render/three.js";
import { PROPS } from "../../../../art/props/index.js";

const morceaux = () => {
  const pos = [], nor = [], col = [], c = new THREE.Color();
  const ajouter = (geo, couleur, matrice) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrice) g.applyMatrix4(matrice);
    const p = g.attributes.position, n = g.attributes.normal, deja = g.attributes.color;
    c.set(couleur ?? 0xffffff);
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i));
      if (couleur === null && deja) col.push(deja.getX(i), deja.getY(i), deja.getZ(i)); else col.push(c.r, c.g, c.b);
    }
    g.dispose(); geo.dispose();
  };
  const maillage = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.name = "releve-D2";
    return m;
  };
  return { ajouter, maillage };
};

const MODELE = { lampadaire: "lampadaire_lanterne", lampadaire_2: "lampadaire_lanterne", banc: "banc_bois" };
const NOIR = 0x1c1e20, GRIS = 0x8b9094, MUR = 0xb4aa98, PIERRE = 0x9d978b;
/** Cap tourné vers l'impasse (est-sud-est) : les objets adossés au mur regardent la rue. */
const VERS_RUE = 2.2;

export function construireReels(releve, hauteur, props) {
  const { ajouter, maillage } = morceaux();
  const par = Object.fromEntries(releve.objets.map((o) => [o.type, o]));
  const place = (x, z, rot = 0, dy = 0) => new THREE.Matrix4().makeRotationY(rot).setPosition(x, hauteur(x, z) + dy, z);
  const boite = (l, h, p, couleur, x, z, rot, dy = 0, dx = 0, dz = 0) => {
    const g = new THREE.BoxGeometry(l, h, p); g.translate(dx, h / 2 + dy, dz); ajouter(g, couleur, place(x, z, rot));
  };
  const cylindre = (r, h, couleur, x, z, dy = 0, r2 = r) => { const g = new THREE.CylinderGeometry(r2, r, h, 12); g.translate(0, h / 2 + dy, 0); ajouter(g, couleur, place(x, z)); };
  /** Suite de tronçons de 2 m au plus entre deux points, chacun posé sur le relief. */
  const long = (a, b, f) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 2)), rot = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; f(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, rot, l / n); }
  };
  const barreaux = (a, b, h, couleur) => long(a, b, (x, z, rot, l) => {
    for (let k = 0; k * 0.2 < l; k++) boite(0.04, h, 0.04, couleur, x, z, rot, 0.1, -l / 2 + k * 0.2 + 0.1);
    for (const y of [0.15, h]) boite(l, 0.07, 0.06, couleur, x, z, rot, y);
  });
  for (const m of releve.murs) for (let i = 0; i + 1 < m.pts.length; i++) long(m.pts[i], m.pts[i + 1], (x, z, rot, l) => {
    boite(l + 0.05, 2.4, 0.35, MUR, x, z, rot, -0.3);
    boite(l + 0.05, 0.12, 0.45, PIERRE, x, z, rot, 2.1);
  });
  for (const o of releve.objets) {
    const { type, x, z } = o;
    if (MODELE[type]) { const f = props?.[MODELE[type]]; if (f) ajouter(f().geometry.clone(), null, place(x, z, type === "banc" ? VERS_RUE : 0)); }
    else if (type === "conteneur") { cylindre(1.05, 1.25, 0x4a3a2c, x, z); cylindre(1.12, 0.28, NOIR, x, z, 1.25, 0.8); }
    else if (type === "dechets_verts") {
      for (const [dx, dz, l, p] of [[0, 0.7, 2.3, 0.06], [0, -0.7, 2.3, 0.06], [1.15, 0, 0.06, 1.4], [-1.15, 0, 0.06, 1.4]]) boite(l, 0.95, p, 0xd9dcd6, x, z, VERS_RUE - Math.PI / 2, 0.15, dx, dz);
      boite(1.7, 0.32, 0.05, 0x1f5a32, x, z, VERS_RUE - Math.PI / 2, 0.75, 0, 0.74);
    } else if (type === "pilier_g" || type === "pilier_d") { boite(0.7, 2.9, 0.7, PIERRE, x, z, VERS_RUE); boite(0.85, 0.15, 0.85, 0xb9b3a6, x, z, VERS_RUE, 2.9);
      if (type === "pilier_d") { // disque d'interdiction et plaque, sur la face côté rue
        for (const [r, couleur, e] of [[0.3, 0xc22a22, 0.04], [0.22, 0xf1f1ee, 0.06]]) { const g = new THREE.CylinderGeometry(r, r, e, 20); g.rotateX(Math.PI / 2); g.translate(0, 1.6, 0.37); ajouter(g, couleur, place(x, z, VERS_RUE)); }
        boite(0.4, 0.24, 0.04, 0x1f4a8a, x, z, VERS_RUE, 1.98, 0, 0.37);
      }
    }
    else if (type === "porte") boite(1.1, 2, 0.45, NOIR, x, z, VERS_RUE);
    else if (type === "pompe") { cylindre(0.14, 0.9, 0x2e5a3e, x, z); cylindre(0.18, 0.12, 0x2e5a3e, x, z, 0.9); }
    else if (type === "borne_incendie") { cylindre(0.19, 0.8, 0xc4261d, x, z); cylindre(0.22, 0.18, 0xd9d9d6, x, z, 0.8, 0.1); }
    else if (type === "panneau_interdit") {
      cylindre(0.035, 2.2, GRIS, x, z);
      for (const [r, couleur, e] of [[0.33, 0xc22a22, 0.04], [0.24, 0x2457a6, 0.06]]) { const g = new THREE.CylinderGeometry(r, r, e, 20); g.rotateX(Math.PI / 2); g.rotateY(0.9); g.translate(0, 2.2, 0); ajouter(g, couleur, place(x, z)); }
    } else if (type === "poteau_direction") { cylindre(0.05, 2.5, 0x2f4a36, x, z); boite(0.45, 0.28, 0.05, 0x8a6a35, x, z, 0.8, 1.7); }
    else if (type === "boites_lettres") {
      for (const dx of [-0.6, 0.6]) boite(0.12, 2.1, 0.12, 0x5a3d28, x, z, 0.8, 0, dx);
      boite(1.15, 1.2, 0.3, 0x6d7276, x, z, 0.8, 0.55); boite(1.0, 0.25, 0.32, 0xa33126, x, z, 0.8, 1.77); boite(1.7, 0.1, 0.8, 0x4b3525, x, z, 0.8, 2.1);
    } else if (type === "fleche_livraisons") { cylindre(0.05, 2.4, GRIS, x, z); boite(1.3, 0.3, 0.05, 0xe8e6df, x, z, 0, 2.05, 0.4); }
    else if (type === "poteau_portail") boite(0.16, 1.7, 0.16, GRIS, x, z, 0);
  }
  if (par.portail_g && par.portail_d) barreaux([par.portail_g.x, par.portail_g.z], [par.portail_d.x, par.portail_d.z], 1.7, GRIS);
  if (par.portail_d && par.cloture_fin) long([par.portail_d.x, par.portail_d.z], [par.cloture_fin.x, par.cloture_fin.z], (x, z, rot, l) => boite(l + 0.02, 1.7, 0.08, 0xa4a8a6, x, z, rot));
  // Massifs au pied du mur est, après le lampadaire (vus sur les photos 152208 et 152214) : positions le long du mur, à l'œil.
  const est = releve.murs.find((m) => m.nom === "cimetiere_est");
  if (est && PROPS.bush_green) {
    const [a, b] = [est.pts[1], est.pts[2]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    const nx = -uz, nz = ux; // vers l'impasse
    for (let d = -2, i = 0; d < 11; d += 1.3, i++) {
      const g = PROPS.bush_green(i % 3).geometry.clone();
      g.computeBoundingBox();
      const h = g.boundingBox.max.y - g.boundingBox.min.y, k = (1 + (i % 3) * 0.15) / h;
      g.scale(k, k, k);
      const x = a[0] + ux * d + nx * 0.8, z = a[1] + uz * d + nz * 0.8;
      ajouter(g, null, place(x, z, i * 1.7));
    }
  }
  return maillage();
}

/** Voitures visibles sur les photos (modèle et teinte les plus proches). */
export function voituresReelles(releve) {
  const DEFS = { auto_1: ["van", 0x8a9096, -1.92], auto_2: ["city_hatch", 0x76839a, -1.92], auto_rouge: ["city_hatch", 0x9e1f1f, 0.7] };
  return releve.objets.filter((o) => DEFS[o.type]).map((o) => { const [modele, couleur, rot] = DEFS[o.type]; return { type: "vehicule", modele, couleur, x: o.x, z: o.z, rot }; });
}
