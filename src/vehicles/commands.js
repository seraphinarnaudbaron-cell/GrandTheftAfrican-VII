// Commandes de chat des véhicules (Dante) : /spawn et /types, pour le registre `game.commands` d'Ada (claude/ada, `src/core/commands.js`).
// Contrat du registre : `executer(args, game)` reçoit des chaînes et renvoie un texte (ou rien) ; une exception devient
// { ok: false, message } avec l'usage. Le registre peut être absent (pas encore fusionné) ou désactivé : on n'en dépend pas.
// Identifiants : les TYPES sont ceux de `game.vehicles.types` ; les MODÈLES importés viennent de `game.zinedine` (find, models) quand il existe.
const norm = (s) => String(s ?? "").trim().toLowerCase().replace(/-/g, "_");
const ENTER_WORDS = new Set(["monter", "m", "enter", "-m"]);

/** « jetta », « sport_coupe », « Executive-Sedan » -> { type, model } ou null. Un type seul n'impose aucun modèle. */
export function resolveVehicleName(game, raw) {
  const q = norm(raw), types = game.vehicles?.types || {};
  const type = Object.keys(types).find((k) => norm(k) === q);
  if (type) return { type, model: null };
  const found = game.zinedine?.find?.(String(raw ?? "").trim());
  if (found && found.type && types[found.type]) return { type: found.type, model: found.id ?? null };
  return null;
}

function suggestions(game, raw) {
  const q = norm(raw); if (!q) return [];
  const names = [...Object.keys(game.vehicles?.types || {}), ...((game.zinedine?.models?.() || []).map((m) => m.id))];
  return [...new Set(names)].filter((n) => norm(n).includes(q) || q.includes(norm(n))).slice(0, 6);
}

function modelsByType(game) {
  const out = {};
  for (const m of game.zinedine?.models?.() || []) (out[m.type] ||= []).push(m.id);
  return out;
}

/** Où poser le véhicule : devant le joueur (ou devant le véhicule où il se trouve). */
function placeAhead(game, size) {
  const inId = game.state?.get?.("inVehicle");
  const cur = inId != null ? game.vehicles.get(inId) : null;
  let x, z, heading, reach = 0;
  if (cur) { x = cur.state.x; z = cur.state.z; heading = cur.state.heading; reach = cur.params.size.l / 2; }
  else if (game.player?.position) { x = game.player.position.x; z = game.player.position.z; heading = game.player.heading || 0; }
  else throw new Error("position du joueur inconnue");
  const d = Math.max(6, reach + size.l / 2 + 2.5);
  return { x: x + Math.sin(heading) * d, z: z + Math.cos(heading) * d, heading, distance: d, inVehicle: !!cur };
}

export function registerVehicleCommands(game, { max = 150 } = {}) {
  const reg = game.commands;
  if (!reg || typeof reg.register !== "function") return () => {};
  const offs = [];
  offs.push(reg.register("spawn", {
    aide: "fait apparaître un véhicule devant toi (un type ou un modèle importé)",
    usage: "/spawn <type|modèle> [monter]   (liste : /types)",
    executer(args) {
      if (!args.length) throw new Error("indique un type ou un modèle");
      const want = resolveVehicleName(game, args[0]);
      if (!want) {
        const s = suggestions(game, args[0]);
        throw new Error(`« ${args[0]} » inconnu${s.length ? " ; essaie : " + s.join(", ") : ""}`); // l'usage (ajouté par le registre) renvoie déjà à /types
      }
      if (game.vehicles.list().length >= max) throw new Error(`trop de véhicules (${max}) : retire-en avant`);
      const enter = args.slice(1).some((a) => ENTER_WORDS.has(String(a).toLowerCase()));
      const size = game.vehicles.types[want.type].size;
      const at = placeAhead(game, size);
      const v = game.vehicles.spawn(want.type, { x: at.x, z: at.z, heading: at.heading, model: want.model });
      let tail = "";
      if (enter) tail = at.inVehicle ? " (tu es déjà au volant : sors d'abord pour monter)" : game.vehicles.enter(v.id, "player") ? " ; tu es monté" : " (montée impossible)";
      return `Apparu : ${want.type}${want.model ? `, modèle « ${want.model} »` : ""}, à ${Math.round(at.distance)} m devant toi${tail}`;
    },
  }, { replace: true }));
  offs.push(reg.register("types", {
    aide: "liste les types de véhicules, ou les modèles importés d'un type",
    usage: "/types [type]",
    executer(args) {
      const types = Object.keys(game.vehicles.types), by = modelsByType(game);
      if (!args.length) return `${types.length} types : ` + types.map((t) => `${t}${by[t] ? ` (${by[t].length})` : ""}`).join(", ") + " — /types <type> pour les modèles";
      const t = types.find((k) => norm(k) === norm(args[0]));
      if (!t) throw new Error(`type « ${args[0]} » inconnu (types : ${types.join(", ")})`);
      return by[t]?.length ? `${t} : ${by[t].join(", ")}` : `${t} : aucun modèle importé listé (maquette de remplacement)`;
    },
  }, { replace: true }));
  return () => { for (const off of offs) { try { off?.(); } catch { /* déjà retiré */ } } };
}
