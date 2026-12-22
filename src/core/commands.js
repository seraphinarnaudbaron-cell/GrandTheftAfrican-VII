// Registre de commandes de jeu (Issue #487) : `game.commands`.
//
// Chaque module déclare SES commandes ; le noyau ne connaît aucune commande métier et n'a aucun DOM.
//   game.commands.register("spawn", { aide: "fait apparaître un véhicule", usage: "/spawn <type>", executer(args, game) { ... } });
//   game.commands.run("/spawn sport_coupe")  ->  { ok, name, message }
// `executer` reçoit les arguments en chaînes (le module les convertit) et renvoie un texte (ou rien) ; une exception
// devient { ok: false, message }. Garde-fou : tant que `enabled` est faux (défaut), `run` refuse tout sauf rien :
// c'est le point d'entrée (src/ui/ ou main.js, via `?dev`) qui décide de l'activer, pas le noyau.

const NAME = /^[a-z][a-z0-9_-]*$/;

/** Découpe une ligne en mots ; les guillemets simples ou doubles regroupent (« /say "bonjour tout le monde" »). */
export function tokenize(line) {
  const out = []; let cur = ""; let quote = null; let has = false;
  for (const ch of String(line)) {
    if (quote) { if (ch === quote) quote = null; else cur += ch; continue; }
    if (ch === '"' || ch === "'") { quote = ch; has = true; continue; }
    if (/\s/.test(ch)) { if (has || cur) { out.push(cur); cur = ""; has = false; } continue; }
    cur += ch; has = true;
  }
  if (quote) throw new Error("guillemet non fermé");
  if (has || cur) out.push(cur);
  return out;
}

export class CommandRegistry {
  constructor(game, { enabled = false } = {}) {
    this.game = game; this.enabled = !!enabled; this._cmds = new Map(); this._alias = new Map();
  }

  /** Déclare une commande. Lève une erreur si le nom est invalide ou déjà pris (sauf `replace: true`). Renvoie un désabonnement. */
  register(name, def, { replace = false } = {}) {
    const n = String(name ?? "").toLowerCase();
    if (!NAME.test(n)) throw new Error(`commande « ${name} » : nom invalide (minuscules, chiffres, - et _)`);
    if (!def || typeof def.executer !== "function") throw new Error(`commande « ${n} » : executer(args, game) manquant`);
    const aliases = (def.alias ?? []).map((a) => String(a).toLowerCase());
    for (const k of [n, ...aliases]) {
      if (!NAME.test(k)) throw new Error(`commande « ${n} » : alias « ${k} » invalide`);
      if (!replace && (this._cmds.has(k) || this._alias.has(k))) throw new Error(`commande « ${k} » déjà déclarée`);
    }
    const entry = { name: n, aide: def.aide ?? "", usage: def.usage ?? `/${n}`, executer: def.executer, alias: aliases };
    this._cmds.set(n, entry); for (const a of aliases) this._alias.set(a, n);
    return () => this.unregister(n);
  }

  unregister(name) {
    const n = String(name).toLowerCase(); const e = this._cmds.get(n);
    if (!e) return false;
    this._cmds.delete(n); for (const a of e.alias) this._alias.delete(a);
    return true;
  }

  has(name) { const n = String(name).toLowerCase(); return this._cmds.has(n) || this._alias.has(n); }

  /** Liste triée { name, aide, usage } (pour /aide et l'affichage de Kira). */
  list() { return [...this._cmds.values()].sort((a, b) => a.name.localeCompare(b.name)).map(({ name, aide, usage }) => ({ name, aide, usage })); }

  /** Noms (et alias) commençant par `prefix`, pour la complétion à la saisie. */
  complete(prefix = "") {
    const p = String(prefix).replace(/^\//, "").toLowerCase();
    return [...this._cmds.keys(), ...this._alias.keys()].filter((k) => k.startsWith(p)).sort();
  }

  /** Exécute une ligne. Ne lève jamais : renvoie { ok, name, message }. Émet `core:command` sauf si le registre est désactivé. */
  run(line) {
    const text = String(line ?? "").trim();
    if (!this.enabled) return { ok: false, name: null, message: "Commandes désactivées" };
    if (!text.startsWith("/")) return { ok: false, name: null, message: "Une commande commence par /" };
    let words;
    try { words = tokenize(text.slice(1)); } catch (err) { return this._done({ ok: false, name: null, message: err.message }, text); }
    if (!words.length) return this._done({ ok: false, name: null, message: "Commande vide : tape /aide" }, text);
    const asked = words[0].toLowerCase(); const name = this._cmds.has(asked) ? asked : this._alias.get(asked);
    if (!name) return this._done({ ok: false, name: asked, message: `Commande inconnue : /${asked} (tape /aide)` }, text);
    const e = this._cmds.get(name);
    try {
      const res = e.executer(words.slice(1), this.game);
      return this._done({ ok: true, name, message: res == null ? "" : String(res) }, text);
    } catch (err) {
      return this._done({ ok: false, name, message: `/${name} : ${err?.message ?? err} (usage : ${e.usage})` }, text);
    }
  }

  _done(result, line) { this.game.events.emit("core:command", { ...result, line }); return result; }
}
