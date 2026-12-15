// Collisions véhicule contre décor (Nils, Issue #22 étape 3).
//
// S'exécute dans physics.fixedUpdate, AVANT vehicles.fixedUpdate (l'ordre d'initialisation vient des
// `deps` : vehicles dépend de physics). Pour chaque véhicule en mouvement :
//   a) si la pose actuelle pénètre un bâtiment, on la repousse (setState x, z) ;
//   b) on PRÉDIT la pose après ce pas (vitesse et rotation actuelles) : si elle pénétrerait, on
//      supprime la vitesse entrante avant que Dante ne fasse avancer le véhicule (rebond faible,
//      frottement le long de la paroi) ; il n'entre donc pas dans le mur.
// Un choc est signalé par game.vehicles.applyImpact(id, { speed, zone }) : c'est Dante qui calcule
// les dégâts et émet `vehicle:crash`. Aucun événement n'est inventé ici.
//
// Lecture à l'appel : game.city.getCollidersNear (Fidel), game.vehicles.list / setState / applyImpact
// (Dante), v.state (x, y, z, heading, vx, vz, yawRate), v.params.size { w, h, l }, v.asleep, s.destroyed.
// Limites : tangage et roulis ignorés ; véhicule contre véhicule = étape 4 ; pas de couple de rotation
// au choc (la vitesse de lacet est seulement amortie).

import { obbVsAabb } from "./sat.js";
import { getColliderIndex, queryInto, newObjectBuffer } from "./colliders.js";
import { bodyOf } from "./body.js";

export const TUNING = {
  stepHeight: 0.3,      // m : un volume dont le haut est à moins de 0,3 m des roues (bordure) est ignoré
  restitution: 0.2,     // part de la vitesse entrante renvoyée
  scrape: 0.99,         // vitesse le long de la paroi conservée à chaque pas en contact
  yawDamping: 0.7,      // facteur appliqué à yawRate lors d'un choc
  impactMin: 1.0,       // m/s : en dessous, pas d'applyImpact (appui contre le mur)
  pushEps: 0.01,        // m : marge ajoutée à la repousse
  pairRestitution: 0.3, // véhicule contre véhicule : part de la vitesse relative renvoyée
  pairPasses: 4,        // passes de relaxation sur toutes les paires (amas de véhicules) ; 1 = comportement de la première version
};

export function zoneOf(heading, nx, nz) {
  // direction de l'obstacle vu du véhicule = -n
  const s = Math.sin(heading), c = Math.cos(heading);
  const f = -nx * s + -nz * c;        // composante sur « avant »
  const l = -nx * -c + -nz * s;       // composante sur « droite »
  if (Math.abs(f) >= Math.abs(l)) return f > 0 ? "front" : "rear";
  return l > 0 ? "right" : "left";
}

// Tableaux de travail réutilisés (le pas n'est pas réentrant) : aucune allocation hors contact.
const nearBuf = newObjectBuffer(), candBuf = newObjectBuffer();
const hitTmp = { nx: 0, nz: 0, depth: 0 };        // résultat de chaque test SAT
const contactBuf = { nx: 0, nz: 0, depth: 0 };    // pire contact de la pose actuelle
const predBuf = { nx: 0, nz: 0, depth: 0 };       // meilleur contact de la pose prédite

/** `list` : véhicules (game.vehicles.list()), passée par physics.fixedUpdate pour ne l'obtenir qu'une fois par pas. */
export function stepVehicleCollisions(game, dt, tuning = TUNING, list) {
  const city = game.city, vm = game.vehicles;
  if (!city || typeof city.getCollidersNear !== "function" || !vm || typeof vm.list !== "function") return;
  const idx = getColliderIndex(game);   // index de la physique (sans allocation) ; null : repli sur city.getCollidersNear
  const vehicles = list ?? vm.list();
  for (let vi = 0; vi < vehicles.length; vi++) {
    const v = vehicles[vi];
    const s = v.state;
    if (s.destroyed || v.asleep) continue;
    const sp = Math.hypot(s.vx, s.vz);
    if (sp < 0.02 && Math.abs(s.yawRate) < 1e-3) continue;
    const body = bodyOf(v), w = body.w, h = body.h, l = body.l, hw = w / 2, hl = l / 2;
    const reach = Math.hypot(hw, hl) + sp * dt + 1;
    const near = idx ? queryInto(idx, s.x, s.z, reach, nearBuf) : city.getCollidersNear(s.x, s.z, reach);
    const cands = candBuf;
    while (cands.length) cands.pop();   // pas de `length = 0` : il réalloue le stockage à chaque appel
    for (let i = 0; i < near.length; i++) { const c = near[i]; if (s.y + tuning.stepHeight < c.maxY && s.y + h > c.minY) cands.push(c); }
    if (!cands.length) continue;

    // a) pose actuelle : repousser hors des bâtiments
    let px = s.x, pz = s.z, pushed = false, contact = null;
    for (let it = 0; it < 3; it++) {
      let found = false, wn = 0, wz = 0, wd = 0;
      for (let ci = 0; ci < cands.length; ci++) {
        const hit = obbVsAabb(px, pz, s.heading, hw, hl, cands[ci], hitTmp);
        if (hit && (!found || hit.depth > wd)) { found = true; wn = hit.nx; wz = hit.nz; wd = hit.depth; }
      }
      if (!found) break;
      px += wn * (wd + tuning.pushEps);
      pz += wz * (wd + tuning.pushEps);
      pushed = true;
      contact = contactBuf;                    // copie du pire contact (hitTmp est réécrit à chaque test)
      contact.nx = wn; contact.nz = wz; contact.depth = wd;
    }

    // b) pose prédite après ce pas
    let predicted = null;
    {
      const hd = s.heading + s.yawRate * dt, ax = px + s.vx * dt, az = pz + s.vz * dt;
      for (let ci = 0; ci < cands.length; ci++) {
        const hit = obbVsAabb(ax, az, hd, hw, hl, cands[ci], hitTmp, s.vx, s.vz);
        if (hit && (!predicted || hit.depth > predBuf.depth)) { predBuf.nx = hit.nx; predBuf.nz = hit.nz; predBuf.depth = hit.depth; predicted = predBuf; }
      }
    }

    const n = predicted || contact;
    if (!n && !pushed) continue;                           // aucun contact : rien à corriger, aucune allocation
    let patch = null, impactSpeed = 0;
    if (n) {
      const vn = -(s.vx * n.nx + s.vz * n.nz);               // vitesse d'approche vers l'obstacle
      if (vn > 0) {
        const tx = s.vx + vn * n.nx, tz = s.vz + vn * n.nz;   // partie tangentielle (le long de la paroi)
        patch = {
          vx: tx * tuning.scrape + tuning.restitution * vn * n.nx,
          vz: tz * tuning.scrape + tuning.restitution * vn * n.nz,
          yawRate: s.yawRate * tuning.yawDamping,
        };
        if (vn > tuning.impactMin) impactSpeed = vn;
      }
    }
    if (pushed) { if (!patch) patch = {}; patch.x = px; patch.z = pz; }
    if (impactSpeed > 0) vm.applyImpact(v.id, { speed: impactSpeed, zone: zoneOf(s.heading, n.nx, n.nz) });
    if (patch) vm.setState(v.id, patch);
  }
}
