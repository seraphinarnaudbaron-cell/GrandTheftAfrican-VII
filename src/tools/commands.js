// Commandes de debug du module tools (Tess), pour le registre `game.commands` d'Ada (src/core/commands.js, Issue #487) :
//   /perf [n]            photographie de performance (le texte de l'overlay F3), n modules au plus
//   /modules [n]         les n mesures les plus coûteuses du profileur (module.phase), de la plus lourde à la plus légère
//   /evenements [n|reset] derniers événements du bus et les plus fréquents ; `reset` remet le journal à zéro
//   /overlay [perf|evenements|tout|rien]  affiche ou masque les panneaux (sans argument : bascule l'overlay F3)
//
// Le registre est désactivé par défaut (`game.commands.enabled`) : c'est le point d'entrée (`?dev`) qui l'active, pas ce module.
// Sans `game.commands`, `registerToolsCommands` ne fait rien et renvoie une fonction vide.
import { formatLines, formatEventLines } from "./format.js";

const MAX_N = 50;

/** Entier de 1 à MAX_N, ou erreur lisible (les arguments d'une commande arrivent en chaînes). */
function parseCount(arg, def, what) {
  if (arg == null) return def;
  const n = Number(arg);
  if (!Number.isInteger(n) || n < 1 || n > MAX_N) throw new Error(`${what} : un nombre entier de 1 à ${MAX_N} (reçu « ${arg} »)`);
  return n;
}

/**
 * @param {object} game  jeu portant `game.commands` (sinon aucun effet)
 * @param {object} api   `game.tools` de ce module
 * @param {import("./format.js").EventLog} log  journal d'événements du module
 * @returns {() => void} retire les commandes
 */
export function registerToolsCommands(game, api, log) {
  const reg = game.commands;
  if (!reg || typeof reg.register !== "function") return () => {};
  const offs = [];
  const add = (name, def) => offs.push(reg.register(name, def, { replace: true }));

  add("perf", {
    aide: "photographie de performance : FPS, appels de dessin, triangles, mémoire GPU, coût par module",
    usage: "/perf [nombre de modules]",
    executer(args) { return formatLines(api.snapshot(parseCount(args[0], 8, "nombre de modules"))).join("\n"); },
  });

  add("modules", {
    aide: "les mesures les plus coûteuses du profileur (module.phase, ms par image), de la plus lourde à la plus légère",
    usage: "/modules [nombre]",
    executer(args) {
      const rows = api.snapshot(parseCount(args[0], 5, "nombre de lignes")).top;
      if (!rows.length) return "aucune mesure du profileur (désactivé, ou pas encore d'image)";
      return rows.map((r) => `${r.key} ${Number(r.avgMs).toFixed(2)} ms`).join("\n");
    },
  });

  add("evenements", {
    aide: "derniers événements du bus (hors bruit) et les plus fréquents, pour repérer un spam",
    usage: "/evenements [reset]",
    alias: ["events"],
    executer(args) {
      if (String(args[0] ?? "").toLowerCase() === "reset") { api.resetEvents(); return "journal d'événements remis à zéro"; }
      if (args.length) throw new Error(`argument « ${args[0]} » inconnu : /evenements ou /evenements reset`);
      return formatEventLines(log).join("\n");
    },
  });

  add("overlay", {
    aide: "affiche ou masque l'overlay de performances et le journal d'événements (comme F3 et F4)",
    usage: "/overlay [perf|evenements|tout|rien]",
    executer(args) {
      const what = String(args[0] ?? "perf").toLowerCase();
      if (what === "perf") api.toggle();
      else if (what === "evenements" || what === "events") api.toggleEvents();
      else if (what === "tout") { api.show(); api.showEvents(); }
      else if (what === "rien") { api.hide(); api.hideEvents(); }
      else throw new Error(`« ${args[0]} » inconnu : perf, evenements, tout ou rien`);
      return `overlay : performances ${api.visible ? "affichées" : "masquées"}, événements ${api.eventsVisible ? "affichés" : "masqués"}`;
    },
  });

  return () => { for (const off of offs) off?.(); };
}
