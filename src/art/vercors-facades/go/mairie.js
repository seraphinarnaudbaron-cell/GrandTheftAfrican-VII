// Mairie de Villard-de-Lans (Go) : entrée, enseigne « MAIRIE », drapeaux et horloge sur l'emprise BD TOPO 699.
// Choix plausibles, sans photo du bâtiment : façade retenue (arête 3, la plus longue) et décor à confirmer par le propriétaire.
// Coût : 1 maillage à couleurs de sommets + 1 panneau texturé = 2 appels de dessin. Rien hors ?carte=vercors.
import * as THREE from "../../../render/three.js";

export const NUMERO = 699;
export const ARETE = 3;

/** Repère de la façade : milieu, normale sortante (nx, nz), droite vue de face (rx, rz), longueur. */
export function facade(pts, i = ARETE) {
  const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
  let aire = 0;
  pts.forEach(([x, z], k) => { const [x2, z2] = pts[(k + 1) % pts.length]; aire += x * z2 - x2 * z; });
  const l = Math.hypot(bx - ax, bz - az), s = aire >= 0 ? 1 : -1;
  const nx = (s * (bz - az)) / l, nz = (-s * (bx - ax)) / l;
  return { x: (ax + bx) / 2, z: (az + bz) / 2, nx, nz, rx: nz, rz: -nx, l };
}

/** Décor dans le repère de la façade (u vers la droite, y au-dessus du seuil, w en avant du mur). */
export function construire(terrain, emprise) {
  const f = facade(emprise.pts);
  const sol = terrain.getHeightAt(f.x + f.nx, f.z + f.nz);
  const angle = Math.atan2(f.nx, f.nz);
  const place = (u, y, w) => [f.x + f.rx * u + f.nx * w, sol + y, f.z + f.rz * u + f.nz * w];
  const pos = [], nor = [], col = [];
  const ajoute = (geo, couleur, u, y, w) => {
    const g = geo.toNonIndexed(), c = new THREE.Color(couleur);
    g.rotateY(angle).translate(...place(u, y, w));
    pos.push(...g.getAttribute("position").array);
    nor.push(...g.getAttribute("normal").array);
    for (let i = 0; i < g.getAttribute("position").count; i++) col.push(c.r, c.g, c.b);
    g.dispose(); geo.dispose();
  };
  const boite = (l, h, p, couleur, u, y, w) => ajoute(new THREE.BoxGeometry(l, h, p), couleur, u, y, w);

  boite(4.2, 3.4, 0.2, 0xb8b0a0, 0, 1.7, 0.1);                 // encadrement en pierre
  boite(1.3, 2.7, 0.1, 0x4a2f22, -0.68, 1.35, 0.23);           // double porte
  boite(1.3, 2.7, 0.1, 0x4a2f22, 0.68, 1.35, 0.23);
  boite(5, 0.2, 1.4, 0x8a857a, 0, 0.05, 0.7);                  // perron
  boite(5.2, 0.18, 1.3, 0x5a4a44, 0, 3.55, 0.65);              // auvent
  for (const cote of [-1, 1]) {                                 // drapeaux français
    const u = cote * 3.1;
    boite(0.07, 2.2, 0.07, 0x6b6b6b, u - 0.55, 4.6, 0.35);
    [0x0055a4, 0xffffff, 0xef4135].forEach((c, k) => boite(0.33, 0.7, 0.04, c, u - 0.35 + k * 0.33, 5.3, 0.35));
  }
  ajoute(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 24).rotateX(Math.PI / 2), 0x333333, 0, 8.6, 0.12); // horloge
  ajoute(new THREE.CylinderGeometry(0.65, 0.65, 0.1, 24).rotateX(Math.PI / 2), 0xf4f1e6, 0, 8.6, 0.16);
  boite(0.07, 0.48, 0.04, 0x222222, 0, 8.8, 0.23);
  boite(0.34, 0.07, 0.04, 0x222222, 0.15, 8.6, 0.23);

  const geometry = new THREE.BufferGeometry();
  for (const [nom, t] of [["position", pos], ["normal", nor], ["color", col]]) geometry.setAttribute(nom, new THREE.Float32BufferAttribute(t, 3));
  return { geometry, enseigne: { position: place(0, 4.35, 0.14), angle, largeur: 3.6, hauteur: 0.8 }, facade: f, sol };
}

function panneau({ position, angle, largeur, hauteur }) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 576; c.height = 128;
  const x = c.getContext("2d");
  x.fillStyle = "#f4f1e6"; x.fillRect(0, 0, 576, 128);
  x.fillStyle = "#1d2f5c"; x.font = "bold 92px Georgia, serif";
  x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("MAIRIE", 288, 68);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(largeur, hauteur), new THREE.MeshStandardMaterial({ map }));
  m.position.set(...position); m.rotation.y = angle;
  return m;
}

let game = null, group = null;

export function init(g) {
  const emprise = g.terrain?.real?.batiments?.[NUMERO];
  if (!emprise) return;
  game = g;
  const d = construire(g.terrain, emprise);
  group = new THREE.Group(); group.name = "vercors-mairie";
  group.add(new THREE.Mesh(d.geometry, new THREE.MeshStandardMaterial({ vertexColors: true })));
  const p = panneau(d.enseigne);
  if (p) group.add(p);
  g.render?.addToScene?.(group, { castShadow: false, receiveShadow: true });
}

export function dispose() {
  if (group) {
    game?.render?.removeFromScene?.(group);
    group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } });
  }
  game = null; group = null;
}
export default { init, dispose };
