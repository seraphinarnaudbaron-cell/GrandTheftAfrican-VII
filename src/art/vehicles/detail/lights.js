// Feux ajoutés (Nino) : clignotants aux quatre coins et troisième feu stop. Les phares, feux stop et de recul existent déjà (src/render/world.js).
// Les maillages sont invisibles quand le feu est éteint : ils ne coûtent alors aucun appel de dessin ; allumés, au plus 2 appels de plus.
import * as THREE from '../../../render/three.js';

export const SEUIL_BRAQUAGE = 0.18, MAINTIEN = 0.8, FREQUENCE = 1.5;   // braquage (-1..1), maintien après le virage (s), clignotements par seconde
const AMBRE = 0xffa21a, ROUGE = 0xff1e14;

/** Point de la carrosserie touché par un rayon venant de l'avant (sens 1) ou de l'arrière (-1), à (x, y) dans le repère du véhicule ; null sinon. */
function surfaces(group, l) {
  const wheels = new Set((group.userData.wheels || []).filter((o) => o && o.isObject3D)), cibles = [];
  const walk = (o) => {
    if (wheels.has(o) || /wheel|nino|siren/i.test(o.name)) return;
    if (o.isMesh && o.visible && !o.isSkinnedMesh) cibles.push(o);
    for (const c of o.children) walk(c);
  };
  for (const c of group.children) walk(c);
  const ray = new THREE.Raycaster();
  return (x, y, sens) => { ray.set(new THREE.Vector3(x, y, sens * (l + 3)), new THREE.Vector3(0, 0, -sens)); const h = ray.intersectObjects(cibles, false)[0]; return h ? h.point.z : null; };
}

function lampes(points, w, h, couleur, nom) {
  const pos = [], idx = [];
  for (const [x, y, z] of points) {
    const g = new THREE.BoxGeometry(w, h, 0.02).translate(x, y, z), base = pos.length / 3;
    pos.push(...g.attributes.position.array); idx.push(...[...g.index.array].map((i) => i + base)); g.dispose();
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: couleur, toneMapped: false }));
  m.name = nom; m.visible = false;
  return m;
}

/** @returns { update(state, dt), etat(), dispose() } ; l'avant du véhicule est +Z, la droite est -X (braquage positif = à droite, comme les roues). */
export function createLights(group, { w, h, l }) {
  const p = group.position.clone(), q = group.quaternion.clone();
  group.position.set(0, 0, 0); group.quaternion.identity(); group.updateMatrixWorld(true);
  const touche = surfaces(group, l);
  const coin = (x, sens) => { const y = h * 0.4, z = touche(x, y, sens); return [x, y, (z !== null && Math.abs(z) > l * 0.3 ? z : sens * l / 2) + sens * 0.015]; };
  const droite = lampes([coin(-w * 0.41, 1), coin(-w * 0.41, -1)], w * 0.07, 0.07, AMBRE, 'cligno-droit-nino');
  const gauche = lampes([coin(w * 0.41, 1), coin(w * 0.41, -1)], w * 0.07, 0.07, AMBRE, 'cligno-gauche-nino');
  // Troisième feu stop : le plus haut point trouvé sur l'arrière (haut de lunette ou de hayon).
  let stopP = [0, h * 0.62, -l / 2];
  for (const k of [0.8, 0.74, 0.68, 0.62, 0.55]) { const z = touche(0, h * k, -1); if (z !== null && z < -l * 0.25) { /* pas le toit vu par-dessus le coffre */ stopP = [0, h * k, z - 0.025]; break; } }
  const stop = lampes([stopP], w * 0.18, 0.035, ROUGE, 'stop3-nino');
  group.position.copy(p); group.quaternion.copy(q); group.updateMatrixWorld(true);
  const tous = [droite, gauche, stop]; for (const m of tous) group.add(m);
  let sens = 0, reste = 0, t = 0;
  return {
    update(s, dt) {
      const on = s.engineOn !== false && !s.destroyed, steer = s.steer || 0;
      if (on && Math.abs(steer) > SEUIL_BRAQUAGE) { if (sens !== Math.sign(steer)) t = 0; sens = Math.sign(steer); reste = MAINTIEN; }
      else if ((reste -= dt) <= 0 || !on) sens = 0;
      t += dt;
      const allume = sens !== 0 && Math.floor(t * FREQUENCE * 2) % 2 === 0;
      droite.visible = allume && sens > 0; gauche.visible = allume && sens < 0;
      stop.visible = on && s.braking === true;
    },
    etat: () => ({ clignotant: sens > 0 ? 'droit' : sens < 0 ? 'gauche' : null, stop: stop.visible }),
    dispose() { for (const m of tous) { group.remove(m); m.geometry.dispose(); m.material.dispose(); } },
  };
}
