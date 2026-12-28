// Bâtiments « repères » de Villard-de-Lans, modélisés à la main d'après les vues fournies par le propriétaire (2026-12-24) : forme, couleurs, ouvertures.
// Aucune image Google n'est reprise comme texture et aucun logo n'est recopié (enseignes en texte simple). Proportions estimées à l'œil (NON mesurées).
// Les emprises de REPERES sont retirées de `vercors-batiments` et des vitrines ; `?reperes=0` rend l'ancien aspect (comparaison). Collisions inchangées.
import * as THREE from "../../render/three.js";
import { REPERES, reperesActifs } from "./vercors-reperes-ids.js";

let game = null, group = null;
const M = new Map();
const mat = (c, o = {}) => { const k = c + JSON.stringify(o); if (!M.has(k)) M.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, side: THREE.DoubleSide, ...o })); return M.get(k); };

/** Façade avant dans le plan z = 0 (+z vers la rue), x vers la droite de qui regarde ; la géométrie est regroupée par matériau (peu d'appels de dessin). */
function atelier() {
  const lots = new Map();
  const add = (geo, m, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    if (!lots.has(m)) lots.set(m, []);
    lots.get(m).push(g);
  };
  const box = (w, h, d, x, y, z, m, ry = 0) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, ry);
  const tri = (pts, m) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); add(g, m); };
  const quad = (a, b, c, d, m) => tri([a, b, c, a, c, d], m);
  const finir = (dest) => {
    for (const [m, gs] of lots) {
      const n = gs.reduce((s, g) => s + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3);
      let o = 0;
      for (const g of gs) { if (!g.attributes.normal) g.computeVertexNormals(); P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; g.dispose(); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3));
      dest.add(new THREE.Mesh(g, m));
    }
  };
  return { add, box, tri, quad, finir };
}

function enseigne(dest, texte, w, h, x, y, z, fond, encre) {
  if (typeof document === "undefined") return;
  const c = document.createElement("canvas"); c.width = 512; c.height = Math.max(32, Math.round(512 * h / w));
  const g = c.getContext("2d");
  g.fillStyle = fond; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = encre; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold ${Math.round(c.height * 0.62)}px Georgia, serif`;
  g.fillText(texte, c.width / 2, c.height / 2 + 2, c.width - 16);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
  p.position.set(x, y, z); dest.add(p);
}

/** Décor reflété par les vitres, calculé (aucune image) : ciel, quelques nuages, crête boisée, façades d'en face, rue. */
let reflet = null;
function ciel() {
  if (reflet) return reflet;
  const W = 256, H = 128, d = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) {
    const h = j / (H - 1), u = i / W * Math.PI * 2;          // h : 0 = nadir, 1 = zénith
    const crete = 0.53 + 0.02 * Math.sin(u * 5) + 0.015 * Math.sin(u * 13 + 1);
    const toits = 0.5 + (Math.floor(i / 11) % 3) * 0.012;
    let c;
    if (h < 0.48) c = [92, 88, 82];
    else if (h < toits) c = Math.floor(i / 11) % 2 ? [176, 168, 152] : [128, 112, 98];
    else if (h < crete) c = [62, 84, 66];
    else {
      const t = Math.min(1, (h - crete) / 0.4), n = Math.max(0, Math.sin(u * 7 + h * 19) * Math.sin(u * 3 - h * 31));
      c = [205 - 105 * t, 222 - 62 * t, 238 - 16 * t].map((v) => v + (250 - v) * n * 0.7);
    }
    d.set([c[0], c[1], c[2], 255], (j * W + i) * 4);
  }
  reflet = new THREE.DataTexture(d, W, H);
  reflet.mapping = THREE.EquirectangularReflectionMapping; reflet.colorSpace = THREE.SRGBColorSpace;
  reflet.magFilter = reflet.minFilter = THREE.LinearFilter; reflet.needsUpdate = true;
  return reflet;
}
const VITRE = () => {
  const m = mat(0x55697a, { roughness: 0.06, metalness: 0.75 });
  if (!m.envMap) { m.envMap = ciel(); m.envMapIntensity = 0.85; }
  return m;
};
/** Reflet en biais sur une vitre : deux bandes claires à peine visibles. */
function eclat(A, x, y, w, h, z) {
  const m = mat(0xdcecff, { transparent: true, opacity: 0.13, depthWrite: false, roughness: 0.1 });
  for (const [a, e] of [[0.06, 0.26], [0.44, 0.09]]) {
    const x0 = x - w / 2 + a * w, l = e * w, p = 0.34 * w, b = y - h / 2, t = y + h / 2;
    A.quad([x0, b, z], [x0 + l, b, z], [x0 + l + p, t, z], [x0 + p, t, z], m);
  }
}
function fenetre(A, x, y, w, h, z, volet, ouverts = true) {
  A.box(w + 0.16, h + 0.16, 0.08, x, y, z + 0.02, mat(0xe9e4da));
  A.box(w, h, 0.06, x, y, z + 0.07, VITRE());
  eclat(A, x, y, w, h, z + 0.103);
  A.box(0.06, h, 0.05, x, y, z + 0.11, mat(0xe9e4da));
  A.box(w + 0.3, 0.1, 0.2, x, y - h / 2 - 0.1, z + 0.1, mat(0xbdb5a6));
  if (volet === undefined) return;
  if (ouverts) for (const s of [-1, 1]) A.box(w * 0.5, h + 0.06, 0.08, x + s * (w * 0.75 + 0.1), y, z + 0.08, mat(volet));
  else A.box(w, h, 0.09, x, y, z + 0.12, mat(volet));
}
function balcon(A, x, y, w, z, couleur, prof = 0.9, barreaux = 0.16) {
  const m = mat(couleur);
  A.box(w, 0.16, prof, x, y, z + prof / 2, mat(0x8c8478));
  A.box(w, 0.09, 0.09, x, y + 1.02, z + prof, m);
  for (let i = 0; i <= Math.round(w / barreaux); i += 1) A.box(0.045, 0.95, 0.045, x - w / 2 + i * w / Math.round(w / barreaux), y + 0.55, z + prof, m);
  for (const s of [-1, 1]) A.box(0.08, 0.09, prof, x + s * w / 2, y + 1.02, z + prof / 2, m);
}
/** Pignon droit ou à redans : mur triangulaire face à la rue, deux pans de toit dont le faîte part vers l'arrière. */
function pignon(A, x, w, egout, faite, prof, mur, toit, redans = 0, debord = 0.45) {
  const l = x - w / 2, r = x + w / 2;
  if (!redans) {
    A.tri([[l, egout, 0], [r, egout, 0], [x, faite, 0]], mur);
    for (const s of [-1, 1]) {
      const bx = x + s * (w / 2 + debord), by = egout - debord * (faite - egout) / (w / 2);
      A.quad([bx, by, 0.6], [x, faite + 0.12, 0.6], [x, faite + 0.12, -prof], [bx, by, -prof], toit);
    }
    return;
  }
  const pas = (w / 2) / (redans + 0.5), haut = (faite - egout) / (redans + 1);
  for (let i = 0; i <= redans; i += 1) {
    const demi = w / 2 - i * pas, y = egout + i * haut;
    A.box(demi * 2, haut, 0.35, x, y + haut / 2, -0.175, mur);
    for (const s of [-1, 1]) A.box(pas + 0.12, 0.12, 0.55, x + s * (demi - pas / 2), y + haut + 0.05, -0.15, mat(0x8d857a));
  }
  for (const s of [-1, 1]) A.quad([x + s * (w / 2), egout, -0.35], [x, faite - haut * 0.7, -0.35], [x, faite - haut * 0.7, -prof], [x + s * (w / 2), egout, -prof], toit);
  A.box(0.7, 1.2, 0.6, x, faite + 0.4, -0.3, mat(0x9b8f80));
}
// ——— petits détails réutilisables par les plans des zones ———
/** Volet en bois : lames verticales et renforts en Z. */
function volet(A, x, y, w, h, z, couleur = 0x7a4a2a) {
  const bois = mat(couleur), joint = mat(0x3f2414), renfort = mat(0x5e3820);
  A.box(w, h, 0.07, x, y, z, bois);
  for (let i = 1; i < 4; i += 1) A.box(0.014, h, 0.012, x - w / 2 + i * w / 4, y, z + 0.04, joint);
  for (const dy of [-0.34, 0.34]) A.box(w * 0.92, 0.09, 0.03, x, y + dy * h, z + 0.05, renfort);
  A.add(new THREE.BoxGeometry(Math.hypot(w * 0.8, h * 0.6), 0.07, 0.025), renfort, x, y, z + 0.052, 0, 0, Math.atan2(h * 0.6, w * 0.8));
}
/** Lanterne de façade sur sa potence. */
function lanterne(A, x, y, z) {
  const fer = mat(0x1d1f22);
  A.box(0.05, 0.05, 0.42, x, y + 0.34, z + 0.21, fer); A.box(0.04, 0.32, 0.04, x, y + 0.18, z + 0.02, fer);
  A.add(new THREE.CylinderGeometry(0.16, 0.1, 0.32, 6), mat(0xf2e7b8, { emissive: 0x403410 }), x, y + 0.1, z + 0.4);
  A.add(new THREE.ConeGeometry(0.22, 0.16, 6), fer, x, y + 0.34, z + 0.4);
}
/** Pot avec plante. */
function pot(A, x, z, h = 0.45, couleur = 0x6b6e72, feuille = 0x3f6b34) {
  A.add(new THREE.CylinderGeometry(h * 0.42, h * 0.32, h, 10), mat(couleur), x, h / 2, z);
  for (const [dx, dy, r] of [[0, 0.3, 0.42], [-0.2, 0.12, 0.28], [0.22, 0.16, 0.3]]) A.add(new THREE.IcosahedronGeometry(h * r, 1), mat(feuille), x + dx * h, h + dy * h, z);
}
/** Câble ou tuyau entre deux points. */
function cable(A, a, b, r = 0.012, couleur = 0x222222) {
  const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = v.length();
  const g = new THREE.CylinderGeometry(r, r, L, 5);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()));
  A.add(g, mat(couleur), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

/** Outils passés aux plans des zones. */
const outils = () => ({ THREE, mat, fenetre, balcon, pignon, corps, terrasse, enseigne, VITRE, eclat, volet, lanterne, pot, cable });
function corps(A, x, w, h, prof, m, z0 = 0) { A.box(w, h + 2, prof, x, h / 2 - 1, z0 - prof / 2, m); }
function terrasse(A, x0, x1, z0, z1, parasol) {
  const bois = mat(0x6b4a2f), chaise = mat(0x3b3430), pied = mat(0x333333);
  for (let x = x0 + 0.7; x < x1 - 0.4; x += 2.1) for (let z = z0; z <= z1; z += 1.7) {
    A.box(0.9, 0.06, 0.9, x, 0.76, z, mat(0xb9b4aa)); A.box(0.08, 0.75, 0.08, x, 0.38, z, pied);
    for (const s of [-1, 1]) { A.box(0.45, 0.06, 0.45, x + s * 0.72, 0.46, z, chaise); A.box(0.06, 0.5, 0.45, x + s * 0.93, 0.72, z, chaise); A.box(0.05, 0.46, 0.05, x + s * 0.72, 0.23, z, bois); }
  }
  for (const px of parasol) { A.box(0.08, 2.5, 0.08, px, 1.25, z1, pied); A.add(new THREE.ConeGeometry(1.35, 0.55, 8), mat(0x2c2c30), px, 2.55, z1); }
}

const PLANS = {
  // ——— Le Cerf : pignon blanc à redans, volets gris foncé, auvents et terrasse
  27(A, S, W, D) {
    const blanc = mat(0xeeebe2), volet = 0x4a4e55, gris = mat(0x8b877d);
    corps(A, 0, W, 6.6, D, blanc); pignon(A, 0, W, 6.6, 12.4, D, blanc, mat(0x4b4f55), 6);
    for (const x of [-1.5, 1.5]) fenetre(A, x, 4.9, 0.95, 1.45, 0, volet);
    A.box(0.9, 1.5, 0.12, 0, 7.5, 0.05, mat(volet));
    for (const [x, y] of [[-2.1, 7.1], [2.1, 7.1], [0, 9.4]]) { A.add(new THREE.CylinderGeometry(0.46, 0.46, 0.1, 16), mat(0xbdb5a6), x, y, 0.05, 0, Math.PI / 2); A.add(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 16), VITRE(), x, y, 0.08, 0, Math.PI / 2); }
    A.box(W - 0.6, 2.6, 0.1, 0, 1.3, 0.04, mat(0x2a2320)); A.box(W - 2.4, 1.0, 0.14, 0, 1.0, 0.08, mat(0x7a5535));
    A.box(W + 0.3, 0.12, 2.6, 0, 3.0, 1.3, gris); A.box(W + 0.3, 0.55, 0.08, 0, 2.75, 2.6, gris);
    for (const x of [-W / 2 + 0.2, W / 2 - 0.2]) A.box(0.1, 2.9, 0.1, x, 1.45, 2.55, mat(0xe6e6e6));
    enseigne(S, "SALLE À L'ÉTAGE", 3.2, 0.45, 0, 6.15, 0.12, "#27435f", "#f2efe6");
    enseigne(S, "LE CERF · RESTAURANT · BAR", W - 1, 0.45, 0, 2.75, 2.66, "#7d7a70", "#ffffff");
    enseigne(S, "LE CERF", 1.7, 1.5, W / 2 - 1.2, 6.0, 0.12, "#7c8272", "#f4f1e8");
    A.box(W + 1, 0.7, 5.4, 0, -0.3, 2.7, mat(0x9a938a)); terrasse(A, -W / 2, W / 2, 1.2, 4.6, [W / 2 - 1.1]);
  },
  // ——— Central Bar : façade en pierre claire, volets bois, store bleu, lucarnes
  42(A, S, W, D) {
    const pierre = mat(0xcfc9bb), enduit = mat(0xe4ddcc), volet = 0x8a5a34, toit = mat(0x55585c);
    corps(A, 0, W, 8.8, D, enduit); A.box(W * 0.55, 8.8, 0.08, -W * 0.22, 4.4, 0.02, pierre);
    for (let y = 0.5; y < 8.6; y += 0.55) for (let x = -W / 2 + 0.3 + (y % 1.1 > 0.5 ? 0.35 : 0); x < 0; x += 0.75) A.box(0.6, 0.38, 0.05, x, y, 0.07, mat(0xbcb5a5));
    for (const y of [4.6, 7.2]) for (const x of [-W * 0.26, W * 0.24]) fenetre(A, x, y, 0.85, 1.35, 0.06, volet);
    A.quad([-W / 2 - 0.4, 8.7, 0.7], [W / 2 + 0.4, 8.7, 0.7], [W / 2 + 0.4, 11.8, -D / 2], [-W / 2 - 0.4, 11.8, -D / 2], toit);
    A.quad([-W / 2 - 0.4, 8.7, -D - 0.4], [W / 2 + 0.4, 8.7, -D - 0.4], [W / 2 + 0.4, 11.8, -D / 2], [-W / 2 - 0.4, 11.8, -D / 2], toit);
    for (const s of [-1, 1]) A.tri([[s * W / 2, 8.8, 0], [s * W / 2, 8.8, -D], [s * W / 2, 11.8, -D / 2]], enduit);
    for (const x of [-W * 0.24, W * 0.24]) { A.box(1.3, 1.5, 1.2, x, 9.9, -0.9, mat(0x8a5a34)); fenetre(A, x, 9.85, 0.8, 0.9, -0.3); for (const s of [-1, 1]) A.quad([x + s * 0.85, 10.55, 0], [x, 11.15, 0], [x, 11.15, -2], [x + s * 0.85, 10.55, -2], toit); }
    A.box(W - 0.5, 2.6, 0.12, 0, 1.3, 0.08, mat(0x33241c));
    A.quad([-W / 2 - 0.3, 3.35, 0.1], [W / 2 + 0.3, 3.35, 0.1], [W / 2 + 0.3, 2.75, 1.9], [-W / 2 - 0.3, 2.75, 1.9], mat(0x1f4fa3));
    enseigne(S, "RESTAURANT", W * 0.6, 0.45, -W * 0.1, 5.9, 0.16, "#5a3d27", "#f1e6cf");
    enseigne(S, "BRASSERIE · LE CENTRAL BAR", W, 0.45, 0, 2.6, 1.94, "#1f4fa3", "#ffffff");
    A.box(W + 0.6, 0.7, 5.0, 0, -0.3, 2.5, mat(0x9a938a)); terrasse(A, -W / 2, W / 2, 1.1, 3.9, []);
    A.box(W, 0.9, 0.08, 0, 0.45, 4.7, mat(0x9c2f2a));
  },
  // ——— Maison du Patrimoine : pierre beige, volets bleus, toit d'ardoise à quatre pans, clocheton
  677(A, S, W, D) {
    const pierre = mat(0xd9cba6), chaine = mat(0xeee6d2), ardoise = mat(0x3f4550), bleu = 0x3f5f8f, fer = mat(0x2e3138);
    A.box(W + 8, 0.7, 7, 0, -0.34, 3.5, mat(0xada597)); // parvis
    corps(A, 0, W, 7.8, D, pierre); A.box(W + 0.1, 0.8, 0.2, 0, 0.4, 0.03, mat(0xbfb6a4));
    for (const y of [3.95, 7.75]) A.box(W + 0.3, 0.22, 0.3, 0, y, 0.05, chaine);
    for (const s of [-1, 1]) for (let y = 1; y < 7.6; y += 0.45) A.box((y * 10) % 9 < 4.5 ? 0.55 : 0.38, 0.36, 0.1, s * (W / 2 - 0.25), y, 0.04, chaine);
    const xs = [-0.36, -0.19, 0, 0.19, 0.36].map((k) => k * W);
    for (const x of xs) fenetre(A, x, 5.8, 1.05, 2.1, 0, bleu);
    for (const x of [xs[0], xs[1], xs[3], xs[4]]) fenetre(A, x, 2.3, 1.05, 1.9, 0, bleu, x === xs[4]);
    A.box(2.1, 3.3, 0.2, 0, 2.0, 0.05, chaine); A.box(1.5, 2.6, 0.12, 0, 1.75, 0.16, mat(0x1f2d4a)); A.add(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 20), mat(0x1f2d4a), 0, 3.05, 0.16, 0, Math.PI / 2);
    for (let i = 0; i < 4; i += 1) A.box(3.4 + i * 0.7, 0.16, 0.45 + i * 0.4, 0, 0.56 - i * 0.16, (0.45 + i * 0.4) / 2, mat(0xaaa294));
    enseigne(S, "MAISON DU PATRIMOINE", 3.2, 0.4, 0, 4.35, 0.22, "#e6ddc6", "#3a352c");
    const e = 0.55, b = 7.9, h = 12.0, f = W * 0.27, z = -D / 2, l = -W / 2 - e, r = W / 2 + e;
    A.quad([l, b, e], [r, b, e], [f, h, z], [-f, h, z], ardoise); A.quad([r, b, -D - e], [l, b, -D - e], [-f, h, z], [f, h, z], ardoise);
    A.tri([[r, b, e], [r, b, -D - e], [f, h, z]], ardoise); A.tri([[l, b, -D - e], [l, b, e], [-f, h, z]], ardoise);
    for (let x = -f; x <= f; x += 0.28) A.box(0.05, 0.42, 0.05, x, h + 0.2, z, fer);
    A.box(f * 2, 0.07, 0.07, 0, h + 0.34, z, fer); for (const x of [-f, f]) A.box(0.1, 1.2, 0.1, x, h + 0.6, z, fer);
    A.box(1.7, 1.6, 1.7, 0, h + 0.6, z, mat(0x8e3b32)); A.box(1.35, 1.5, 1.35, 0, h + 2.1, z, mat(0x8e3b32)); A.box(1.6, 0.18, 1.6, 0, h + 2.9, z, chaine);
    A.add(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 24), mat(0xf4f1e6), 0, h + 2.15, z + 0.72, 0, Math.PI / 2);
    A.box(0.05, 0.38, 0.03, 0, h + 2.3, z + 0.79, fer); A.box(0.28, 0.05, 0.03, 0.13, h + 2.15, z + 0.79, fer);
    A.add(new THREE.ConeGeometry(1.15, 1.5, 4), ardoise, 0, h + 3.7, z, Math.PI / 4); A.box(0.06, 1.1, 0.06, 0, h + 4.9, z, fer);
  },
  // ——— Épicerie : soubassement commercial sous terrasse en bois, maison blanche à pignon à redans sur la droite
  970(A, S, W, D) {
    const blanc = mat(0xe9e5d9), rouge = mat(0x6e2b22), bois = 0x6e4a30;
    const wm = Math.min(W * 0.58, 10.5), xm = W / 2 - wm / 2;
    A.box(W, 5.2, D, 0, 0.6, -D / 2, rouge);
    for (let i = 0; i < 4; i += 1) A.box(2.0, 2.2, 0.08, -W / 2 + 3.6 + i * 2.5, 1.2, 0.04, VITRE());
    A.box(1.2, 2.4, 0.12, W / 2 - 1.4, 1.2, 0.05, mat(0x3a241c));
    A.quad([-W * 0.2, 3.0, 0.05], [W * 0.3, 3.0, 0.05], [W * 0.3, 2.65, 1.1], [-W * 0.2, 2.65, 1.1], rouge);
    enseigne(S, "ÉPICERIE", 3.4, 0.8, W * 0.12, 3.75, 1.2, "#b7261b", "#ffffff");
    balcon(A, 0, 3.25, W, 0, bois, 1.05, 0.22);
    corps(A, xm, wm, 9.2, D * 0.75, blanc); pignon(A, xm, wm, 9.2, 14.2, D * 0.75, blanc, mat(0x505357), 5);
    for (const dx of [-wm * 0.3, 0, wm * 0.3]) fenetre(A, xm + dx, 5.3, 1.1, 1.3, 0, bois, false);
    for (const dx of [-wm * 0.2, wm * 0.2]) fenetre(A, xm + dx, 8.2, 1.1, 1.2, 0, 0xc09a63);
    fenetre(A, xm, 11.1, 1.0, 1.1, 0, 0xc09a63); balcon(A, xm, 10.4, 1.6, 0, 0x3a3a3a, 0.35);
  },
  // ——— Chalet voisin : enduit crème, rideaux métalliques, long balcon de fer, œils-de-bœuf
  967(A, S, W, D) {
    const creme = mat(0xede2c6), volet = 0x5a3826, fer = 0x2f2f33;
    corps(A, 0, W, 8.2, D, creme); pignon(A, 0, W, 8.2, 12.0, D, creme, mat(0x474a50), 0, 0.9);
    for (const x of [-W * 0.24, W * 0.22]) { A.box(W * 0.3, 3.0, 0.1, x, 1.5, 0.04, mat(0x9aa0a4)); for (let y = 0.3; y < 2.9; y += 0.28) A.box(W * 0.3, 0.04, 0.04, x, y, 0.1, mat(0x7c8286)); }
    for (const x of [-W * 0.28, 0, W * 0.28]) fenetre(A, x, 5.3, 0.95, 2.0, 0, volet);
    balcon(A, 0, 4.15, W * 0.92, 0, fer, 0.8);
    fenetre(A, 0, 8.5, 0.95, 1.6, 0, volet); balcon(A, 0, 7.6, W * 0.32, 0, fer, 0.55);
    for (const s of [-1, 1]) { A.add(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 8), mat(0x6b5a48), s * W * 0.22, 8.6, 0.04, 0, Math.PI / 2); A.add(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 8), VITRE(), s * W * 0.22, 8.6, 0.07, 0, Math.PI / 2); }
  },
};

export { PLANS, atelier, outils };

/** Repère de façade d'un bâtiment : milieu et normale de l'arête avant, largeur, profondeur. */
export function repereFacade(pts, arete) {
  const a = pts[arete], b = pts[(arete + 1) % pts.length];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const aire = pts.reduce((s, p, i) => s + p[0] * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * p[1], 0);
  const k = aire > 0 ? 1 : -1, nx = k * (b[1] - a[1]) / L, nz = -k * (b[0] - a[0]) / L;
  const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
  const prof = Math.max(...pts.map(([px, pz]) => -((px - x) * nx + (pz - z) * nz)));
  return { x, z, nx, nz, largeur: L, prof };
}

export function init(g) {
  game = g;
  const t = g.terrain, liste = t?.real?.batiments;
  if (!liste?.length || !reperesActifs()) return;
  group = new THREE.Group(); group.name = "vercors-reperes";
  g.render?.addToScene?.(group, { castShadow: false, receiveShadow: true });
  for (const [id, def] of Object.entries(REPERES)) {
    const b = liste[id];
    if (!b || def.sans) continue;
    const f = repereFacade(b.pts, def.arete);
    const sol = Math.min(...b.pts.map(([x, z]) => t.getHeightAt(x, z)));
    const local = new THREE.Group(); local.name = `repere-${id}`;
    local.position.set(f.x, Math.max(sol, t.getHeightAt(f.x + f.nx, f.z + f.nz)), f.z);
    local.rotation.y = Math.atan2(f.nx, f.nz);
    const A = atelier();
    const plan = def.plan ?? PLANS[id];
    try { plan(A, local, def.largeur ?? f.largeur, Math.min(f.prof, def.profMax ?? 14), outils()); }
    catch (e) { console.error(`bâtiment repère ${id} :`, e); }
    A.finir(local);
    group.add(local);
  }
}

export function dispose() {
  if (group) { game?.render?.removeFromScene?.(group); group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); }
  reflet?.dispose(); reflet = null;
  M.clear(); group = null; game = null;
}

export default { init, dispose };
