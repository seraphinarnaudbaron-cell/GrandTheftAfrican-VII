// Abris (Iris) : le joueur se colle à un mur ou un obstacle proche, tire à l'aveugle ou en visant par-dessus.
// Ce module détecte l'abri (rayons de `game.physics.raycastHit`) et tient l'état ; il ne déplace personne :
// Cleo (déplacement le long du mur, touche) et Boris (décalage de caméra) lisent `combat:cover` et `game.combat.cover`.
// Fonctions pures et rayons : testable sous Node.
import { normalize } from "./ballistics.js";

export const COVER = {
  reach: 1.3,            // distance maximale d'un mur pour s'y mettre à l'abri (m)
  chestY: 1.0,           // hauteur du rayon « poitrine » au-dessus des pieds (m)
  headY: 1.75,           // hauteur du rayon « tête » : s'il passe, l'abri est bas (m)
  standOff: 0.4,         // distance entre le mur et le centre du joueur à l'abri (m)
  leaveDistance: 1.3,    // si le joueur s'éloigne de son point d'abri de plus que ça, il en sort (m)
  blindSpreadMul: 2.5,   // dispersion multipliée quand on tire à l'aveugle (sans viser)
  kinds: ["building", "vehicle"],
};

export function createCover({ game, emit, activeId, isPlayerShooter }) {
  const states = new Map();     // characterId -> { point, normal, anchor, height, wallId, wallKind, since }

  const cast = (o, d, range) => {
    const hit = game.physics?.raycastHit?.(o, d, range, { ignoreVehicleId: game.player?.inVehicle || undefined });
    return hit && COVER.kinds.includes(hit.kind) ? hit : null;
  };

  /** Cherche l'abri le plus proche autour de `pos` (pieds du personnage) : { point, normal, anchor, height, distance } ou null. */
  function find(pos) {
    if (!pos) return null;
    const o = { x: pos.x, y: pos.y + COVER.chestY, z: pos.z };
    let best = null;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, d = { x: Math.sin(a), y: 0, z: Math.cos(a) };
      const hit = cast(o, d, COVER.reach);
      if (hit && (!best || hit.distance < best.hit.distance)) best = { hit, d };
    }
    if (!best) return null;
    const P = best.hit.point;
    // normale du mur : deux rayons de part et d'autre du point touché donnent la tangente
    const t = { x: best.d.z, y: 0, z: -best.d.x };
    const aim = (s) => normalize({ x: P.x + t.x * s - o.x, y: 0, z: P.z + t.z * s - o.z });
    const h1 = cast(o, aim(0.5), COVER.reach + 1), h2 = cast(o, aim(-0.5), COVER.reach + 1);
    let n = { x: -best.d.x, y: 0, z: -best.d.z };   // repli : à l'opposé du rayon
    if (h1 && h2) {
      const tx = h1.point.x - h2.point.x, tz = h1.point.z - h2.point.z, l = Math.hypot(tx, tz);
      if (l > 1e-6) {
        let nx = tz / l, nz = -tx / l;
        if (nx * best.d.x + nz * best.d.z > 0) { nx = -nx; nz = -nz; }   // tournée vers le joueur
        n = { x: nx, y: 0, z: nz };
      }
    }
    const headHit = cast({ x: o.x, y: pos.y + COVER.headY, z: o.z }, best.d, COVER.reach + 0.5);
    return {
      point: { x: P.x, y: pos.y, z: P.z }, normal: n,
      anchor: { x: P.x + n.x * COVER.standOff, y: pos.y, z: P.z + n.z * COVER.standOff },
      height: headHit ? "high" : "low", distance: best.hit.distance, wallId: best.hit.id ?? null, wallKind: best.hit.kind,
    };
  }

  const key = (id) => (id && id !== "player" ? id : activeId());
  const pub = (s) => (s ? { point: { ...s.point }, normal: { ...s.normal }, anchor: { ...s.anchor }, height: s.height, wallId: s.wallId } : null);

  function enter(characterId) {
    const id = key(characterId);
    if (id !== activeId() || states.has(id)) return null;           // l'abri ne concerne que le personnage du joueur
    if (game.player?.inVehicle || (game.player?.status && game.player.status !== "alive")) return null;
    const f = find(game.player?.position);
    if (!f) return null;
    const s = { ...f, since: 0 };
    states.set(id, s);
    emit("combat:cover", { characterId: id, state: "enter", ...pub(s) });
    return pub(s);
  }

  function leave(characterId, reason = "request") {
    const id = key(characterId), s = states.get(id);
    if (!s) return false;
    states.delete(id);
    emit("combat:cover", { characterId: id, state: "leave", reason });
    return true;
  }

  const toggle = (characterId) => (states.has(key(characterId)) ? (leave(characterId), null) : enter(characterId));
  const get = (characterId) => pub(states.get(key(characterId)));
  const active = (characterId) => states.has(key(characterId));

  /** À chaque pas fixe : sortie si le joueur meurt, monte en voiture ou s'éloigne de son abri. */
  function update(dt) {
    for (const [id, s] of [...states]) {
      s.since += dt;
      if (game.player?.inVehicle) { leave(id, "vehicle"); continue; }
      if (game.player?.status && game.player.status !== "alive") { leave(id, "dead"); continue; }
      const p = game.player?.position;
      if (p && Math.hypot(p.x - s.anchor.x, p.z - s.anchor.z) > COVER.leaveDistance) leave(id, "moved");
    }
  }

  function clear() { states.clear(); }
  return { find, enter, leave, toggle, get, active, update, clear };
}
