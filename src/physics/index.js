// Module Physique et collisions (Nils). Point d'entrée : init(game).
// API documentée dans claude/nils.md (section « Infos pour les autres »).
//
// Étape 1 (Issue #22) : raycast contre le terrain, les bâtiments et les véhicules.
// Étape 2 : résolveur de capsule (joueur).  Étape 3 : véhicules contre décor.  Étape 4 : véhicule contre
// véhicule (les deux dans fixedUpdate).  #66 : poses précédente / interpolée des véhicules (interp.js).
// Rien n'est réécrit : on LIT game.terrain (Elsa), game.city (Fidel), game.vehicles (Dante) au moment
// de l'appel, jamais à l'init. Ainsi aucune dépendance d'initialisation n'est créée et l'ordre des
// modules du manifeste reste celui d'avant.

import { rayAabb, rayVehicle, rayTerrain } from "./raycast.js";
import { resolveCapsule as resolveCapsuleIn } from "./capsule.js";
import { stepVehicleCollisions } from "./vehicles.js";
import { stepVehiclePairs } from "./pairs.js";
import { createInterpolation } from "./interp.js";
import { getColliderIndex, queryInto, invalidateColliderIndex, setColliderEnabled as setCollEnabled, replaceCollider as replaceColl, setTreeColliders as setTrees, TREE_ID0, newObjectBuffer } from "./colliders.js";
import { bodyOf, refreshBodies, clearBodies } from "./body.js";

const CHUNK = 24;      // m : longueur des tranches de rayon interrogées dans l'index des bâtiments
const DEFAULT_MAX = 100;
// Tampons PARTAGÉS (RAY_BUF, CAP_BUF, NORM ci-dessous, plus ceux de vehicles.js et pairs.js) : une fonction de la physique
// n'est pas réentrante. Aucune d'elles n'appelle de code extérieur avant d'avoir fini (pas de rappel, pas d'événement émis
// au milieu d'un raycast ou d'une capsule), donc un raycastHit ne peut pas être rappelé depuis un raycastHit ; si on en
// ajoutait un, le résultat du premier serait écrasé. Le résultat d'un raycastHit est un objet neuf, pas un tampon.
const RAY_BUF = newObjectBuffer();       // colliders d'une tranche de raycast
const EMPTY = [];
const CAP_BUF = newObjectBuffer();       // colliders d'un appel de resolveCapsule

let state = null;

const NORM = { x: 0, y: 0, z: 0 };   // direction normalisée, réutilisée (raycastHit n'est pas réentrant)
/** Direction normalisée dans NORM (sans allocation) ; null si la direction est nulle. */
function norm(d) {
  const l = Math.hypot(d.x, d.y, d.z);
  if (!(l > 1e-9)) return null;
  NORM.x = d.x / l; NORM.y = d.y / l; NORM.z = d.z / l;
  return NORM;
}

function createPhysics(game) {
  /**
   * Premier impact le long du rayon.
   * @param {{x,y,z}} origin  point de départ (Vector3 accepté)
   * @param {{x,y,z}} dir     direction (normalisée ici si besoin)
   * @param {number} maxDist  portée en m (défaut 100)
   * @param {{terrain?:boolean, buildings?:boolean, vehicles?:boolean, ignoreVehicleId?:number}} [opts]
   * @returns {{distance:number, kind:'terrain'|'building'|'vehicle', id:number|null, point:{x,y,z}}|null}
   */
  function raycastHit(origin, dir, maxDist = DEFAULT_MAX, opts = {}) {
    const d = norm(dir);
    if (!d || !(maxDist > 0)) return null;
    const dx = d.x, dy = d.y, dz = d.z;
    const ox = origin.x, oy = origin.y, oz = origin.z;
    let bestT = Number.isFinite(maxDist) ? maxDist : DEFAULT_MAX;
    let kind = null, id = null;

    // Terrain (game.terrain.getHeightAt d'Elsa).
    const heightAt = game.terrain?.getHeightAt;
    if (opts.terrain !== false && typeof heightAt === "function") {
      const t = rayTerrain(ox, oy, oz, dx, dy, dz, heightAt, bestT);
      if (t !== null && t < bestT) { bestT = t; kind = "terrain"; }
    }

    // Bâtiments : index de la physique (colliders de game.city, Fidel), tranches de CHUNK m le long du rayon.
    // Repli sur game.city.getCollidersNear si la ville n'expose pas getColliders().
    if (opts.buildings !== false && game.city) {
      const idx = getColliderIndex(game);
      const near = game.city.getCollidersNear;
      if (idx || typeof near === "function") {
        const seen = idx ? null : new Set();
        for (let t0 = 0, first = true; t0 < bestT; t0 += CHUNK, first = false) {
          const t1 = Math.min(t0 + CHUNK, bestT), tm = (t0 + t1) / 2;
          const list = idx
            ? queryInto(idx, ox + dx * tm, oz + dz * tm, (t1 - t0) / 2 + 1, RAY_BUF, first)
            : near.call(game.city, ox + dx * tm, oz + dz * tm, (t1 - t0) / 2 + 1);
          for (let i = 0; i < list.length; i++) {
            const c = list[i];
            if (seen) { if (seen.has(c.id)) continue; seen.add(c.id); }
            const t = rayAabb(ox, oy, oz, dx, dy, dz, c, bestT);
            if (t !== null && t < bestT) { bestT = t; kind = c.id >= TREE_ID0 ? "tree" : "building"; id = c.id; }
          }
        }
      }
    }

    // Véhicules (game.vehicles.list() de Dante) : boîte orientée de v.params.size.
    const list = game.vehicles?.list;
    if (opts.vehicles !== false && typeof list === "function") {
      for (const v of list.call(game.vehicles)) {
        if (v.id === opts.ignoreVehicleId) continue;
        const t = rayVehicle(ox, oy, oz, dx, dy, dz, v.state, bodyOf(v), bestT);
        if (t !== null && t < bestT) { bestT = t; kind = "vehicle"; id = v.id; }
      }
    }

    if (kind === null) return null;
    return { distance: bestT, kind, id, point: { x: ox + dx * bestT, y: oy + dy * bestT, z: oz + dz * bestT } };
  }

  /**
   * Contrat demandé par Boris (`render.setCameraCollisionProbe(fn)`) :
   * `(origin, dirNormalisée, maxDist) => distance | null`, bâtiments et véhicules (le sol reste à la
   * sonde d'Elsa, que Boris chaîne ; on n'appelle PAS setCameraCollisionProbe pour ne pas l'écraser).
   */
  function raycast(origin, dir, maxDist = DEFAULT_MAX, opts = {}) {
    const h = raycastHit(origin, dir, maxDist, opts);
    return h ? h.distance : null;
  }

  /**
   * Monde vu par le résolveur de capsule : lu à l'appel (city de Fidel, vehicles de Dante). Les tableaux renvoyés
   * sont des tampons réutilisés, valables jusqu'au prochain appel (resolveCapsule les consomme tout de suite).
   */
  const vpool = newObjectBuffer(), vout = newObjectBuffer();
  const world = {
    boxes: (x, z, r) => {
      const idx = getColliderIndex(game);
      if (idx) return queryInto(idx, x, z, r, CAP_BUF);
      return game.city?.getCollidersNear ? game.city.getCollidersNear(x, z, r) : EMPTY;
    },
    // Seuls les véhicules proches sont convertis (objets d'un pool réutilisé) : coût indépendant du nombre total.
    vehicles: (cx, cz, r) => {
      while (vout.length) vout.pop();   // pas de `length = 0` : il réalloue le stockage à chaque appel
      const list = game.vehicles?.list ? game.vehicles.list() : null;
      if (!list) return vout;
      for (let i = 0; i < list.length; i++) {
        const v = list[i], s = v.state, z = bodyOf(v);
        const reach = r + 0.5 * Math.hypot(z.w, z.l);
        if (Math.abs(s.x - cx) > reach || Math.abs(s.z - cz) > reach) continue;
        const o = vpool[vout.length] ?? (vpool[vout.length] = { x: 0, y: 0, z: 0, heading: 0, w: 0, h: 0, l: 0 });
        o.x = s.x; o.y = s.y; o.z = s.z; o.heading = s.heading; o.w = z.w; o.h = z.h; o.l = z.l;
        vout.push(o);
      }
      return vout;
    },
  };

  /**
   * Collision du personnage (capsule de Cleo). `from`/`to` = pieds avant le pas et voulus ; `capsule` =
   * { radius, height }. Renvoie { x, y, z } corrigé : glissement le long des murs et des véhicules,
   * plafond. Bordures de moins de `opts.stepHeight` (0,35 m) et surplombs sont franchissables.
   */
  function resolveCapsule(from, to, capsule, opts) {
    return resolveCapsuleIn(from, to, capsule, world, opts);
  }

  /**
   * Interpolation du rendu des véhicules (#66). `getPreviousPose(id)` : pose en fin du pas précédent ;
   * `interpolateVehicle(v, alpha = game.alpha, out)` : pose à afficher ({x,y,z,heading}). Voir interp.js.
   */
  const interp = createInterpolation();
  function interpolateVehicle(v, alpha = game.alpha, out) { return interp.interpolate(v, alpha, out); }

  /**
   * Oublie l'index de colliders : à appeler après avoir déplacé, agrandi, rétréci, abaissé ou retiré un collider de
   * game.city.getColliders() EN PLACE (même tableau, même longueur), car l'index sert des copies prises à la construction.
   * Le prochain appel reconstruit (~0,6 ms, ~500 Ko pour 586 colliders). Inutile si le tableau change d'instance ou de
   * longueur : c'est détecté seul.
   */
  function invalidateColliders() { invalidateColliderIndex(game); }

  /**
   * Colliders dynamiques (#199, proposition de Nils pour la destruction du décor ; rien n'appelle ces fonctions pour l'instant).
   * `setColliderEnabled(id, enabled)` : retire / remet un collider de la ville (id de `city.getColliders()`) du raycast, de la
   * capsule et des véhicules ; sans allocation ; true si l'id est connu. `replaceCollider(id, boxes)` : remplace ce collider par
   * des boîtes ({ minX, maxX, minY, maxY, minZ, maxZ }, mètres, repère monde ; [] = retrait) ; renvoie leurs ids ou null.
   * Ne modifient pas `game.city` : `city.getCollidersNear` (Fidel) ne les voit pas. Voir colliders.js.
   */
  function setColliderEnabled(id, enabled) { return setCollEnabled(game, id, enabled !== false); }
  function replaceCollider(id, boxes) { return replaceColl(game, id, boxes); }

  /**
   * Troncs d'arbres (#199) : un collider par arbre de `game.city.getTrees()`, actifs par défaut (rayon de tronc 0,3 m, du pied à la
   * hauteur de l'arbre ; la couronne `r` ne bloque pas). `treeColliderId(i)` : id du collider de l'arbre d'indice `i` de getTrees()
   * (pour `setColliderEnabled`, p. ex. un arbre abattu). `setTreeColliders(false)` les coupe tous. Le raycast les renvoie avec
   * `kind: "tree"` (les autres bâtiments : `kind: "building"`).
   */
  function treeColliderId(i) { return TREE_ID0 + i; }
  function setTreeColliders(enabled) { return setTrees(game, enabled !== false); }

  return { raycast, raycastHit, resolveCapsule, getPreviousPose: interp.getPrevious, interpolateVehicle, invalidateColliders, setColliderEnabled, replaceCollider, treeColliderId, setTreeColliders, _interp: interp };
}

export function init(game) {
  dispose();
  const api = createPhysics(game);
  state = { game, api, unsub: [], player: null };
  game.physics = api;
  // Branche la capsule sur le joueur de Cleo. player.init remet son résolveur à zéro : on rebranche donc
  // maintenant, puis à chaque module prêt (même schéma que le terrain d'Elsa), sans toucher à ses `deps`.
  const wire = () => {
    getColliderIndex(game);   // construit la grille dès que la ville existe (sinon : 0,6 ms et ~500 Ko au premier pas avec un véhicule)
    const pl = game.player;
    if (!state || !pl || typeof pl.setCollisionResolver !== "function") return;
    pl.setCollisionResolver((from, to, capsule) => api.resolveCapsule(from, to, capsule));
    state.player = pl;
  };
  state.wire = wire;
  wire();
  if (typeof game.on === "function") {
    const off = game.on("core:module-ready", wire);
    if (typeof off === "function") state.unsub.push(off);
  }
  return api;
}

/** Pas fixe : collisions véhicule contre décor, avant vehicles.fixedUpdate (ordre des `deps`). */
export function fixedUpdate(dt) {
  if (!state) return;
  const vm = state.game.vehicles;
  const list = vm && typeof vm.list === "function" ? vm.list() : null;   // une seule liste par pas, partagée
  if (list) { state.api._interp.snapshot(list); refreshBodies(list); }   // copie de pose avant toute correction ; enregistrements de taille et de masse
  stepVehicleCollisions(state.game, dt, undefined, list ?? undefined);   // décor
  stepVehiclePairs(state.game, dt, undefined, list ?? undefined);        // véhicule contre véhicule
}

export function dispose() {
  clearBodies();
  if (state) {
    for (const off of state.unsub) off();
    if (state.player?.setCollisionResolver) state.player.setCollisionResolver(null);
    if (state.game.physics === state.api) state.game.physics = null;
  }
  state = null;
}

export { createPhysics };
