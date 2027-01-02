// Décor de la position R20 (Zoé, #730), d'après les photos réelles du 2026-12-26 (référence seulement) : clôture rouge à piquets autour de la petite place,
// corbeille, banc, bouleaux, mât avec panneau « VILLARD Centre / Office Tourisme ». Placé par cap et distance depuis la caméra des photos.
// Positions estimées à l'œil (±2 m). `elements()` est pur (testable sous Node) ; `construire()` reçoit THREE et la hauteur du terrain.
export const CAMERA = { x: -192, z: 216 };
/** cap en degrés (0 = nord = -z, 90 = est = +x), distance en m -> [x, z] du monde. */
export const pt = (cap, d) => [+(CAMERA.x + d * Math.sin((cap * Math.PI) / 180)).toFixed(2), +(CAMERA.z - d * Math.cos((cap * Math.PI) / 180)).toFixed(2)];
export const CLOTURE = [pt(132, 15), pt(160, 9.5), pt(196, 7.8), pt(226, 7.6), pt(249, 8.4)];
export function elements() {
  const boites = [], feuillages = [];   // boîte : [x, z, y du bas (au-dessus du sol), largeur, hauteur, profondeur, rot Y, couleur]
  const ROUGE = 0x8e3524, BOIS = 0x6b4a32, METAL = 0x8a9096, VERT = 0x2f5a44;
  for (let i = 1; i < CLOTURE.length; i++) {
    const [ax, az] = CLOTURE[i - 1], [bx, bz] = CLOTURE[i], l = Math.hypot(bx - ax, bz - az), rot = -Math.atan2(bz - az, bx - ax);
    const n = Math.floor(l / 0.22);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; boites.push([ax + (bx - ax) * t, az + (bz - az) * t, 0.08, 0.09, 1.0, 0.03, rot, ROUGE]); }
    const m = Math.ceil(l / 2);
    for (let k = 0; k <= m; k++) boites.push([ax + ((bx - ax) * k) / m, az + ((bz - az) * k) / m, 0, 0.13, 1.2, 0.13, rot, ROUGE]);
    for (const y of [0.3, 0.85]) for (let k = 0; k < m; k++) { const t = (k + 0.5) / m; boites.push([ax + (bx - ax) * t, az + (bz - az) * t, y, l / m, 0.07, 0.06, rot, ROUGE]); }
  }
  const [px, pz] = pt(212, 6.4); boites.push([px, pz, 0, 0.5, 0.8, 0.5, 0, BOIS], [px, pz, 0.8, 0.56, 0.3, 0.56, 0, VERT]);   // corbeille
  const [bx, bz] = pt(146, 12); boites.push([bx, bz, 0.4, 1.6, 0.08, 0.45, 0.9, BOIS], [bx - 0.14, bz + 0.17, 0.55, 1.6, 0.4, 0.06, 0.9, BOIS], [bx, bz, 0, 1.4, 0.4, 0.1, 0.9, METAL]);   // banc
  const [sx, sz] = pt(261, 7); boites.push([sx, sz, 0, 0.1, 3.6, 0.1, 0, METAL]);   // mât du panneau
  for (const [cap, d, h] of [[194, 11, 5.6], [203, 12.5, 4.8], [188, 12, 4.2]]) {   // bouleaux : troncs clairs, houppier étroit
    const [x, z] = pt(cap, d); boites.push([x, z, 0, 0.16, h * 0.7, 0.16, 0, 0xd9d6cc]);
    for (const [dy, r] of [[0.55, 0.75], [0.75, 0.95], [0.97, 0.6]]) feuillages.push([x, z, h * dy, r, r * 1.35]);
  }
  return { boites, feuillages, panneau: { x: sx, z: sz, y: 3.15, rot: 1.73 } };
}
export function construire(THREE, hauteur) {
  const { boites, feuillages, panneau } = elements();
  const g = new THREE.Group(); g.name = 'c4d-r20';
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
  const b = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), boites.length);
  boites.forEach(([x, z, y, l, h, p, rot, c], i) => { b.setMatrixAt(i, M.compose(P.set(x, hauteur(x, z) + y + h / 2, z), Q.setFromAxisAngle(Y, rot), S.set(l, h, p))); b.setColorAt(i, C.setHex(c)); });
  const f = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x7ea64a, flatShading: true }), feuillages.length);
  feuillages.forEach(([x, z, y, r, ry], i) => f.setMatrixAt(i, M.compose(P.set(x, hauteur(x, z) + y, z), Q.setFromAxisAngle(Y, i), S.set(r, ry, r))));
  g.add(b, f);
  if (typeof document !== 'undefined') {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const x = cv.getContext('2d');
    x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#111'; x.fillRect(0, 47, 256, 3);
    x.font = 'bold 21px sans-serif'; x.fillText('VILLARD - Centre  →', 8, 33); x.font = '22px sans-serif'; x.fillText('i  P  Office Tourisme', 8, 80);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.64), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
    pl.position.set(panneau.x, hauteur(panneau.x, panneau.z) + panneau.y + 0.2, panneau.z); pl.rotation.y = panneau.rot; g.add(pl);
  }
  return g;
}
