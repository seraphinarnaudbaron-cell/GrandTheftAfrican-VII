// Registre des modules : ordonne les modules selon leurs dépendances.

const HOOKS = ["init", "fixedUpdate", "update", "lateUpdate", "serialize", "deserialize"];
const hasHooks = (m) => !!m && (typeof m === "object" || typeof m === "function") && HOOKS.some((h) => typeof m[h] === "function");

/**
 * `main.js` enregistre l'espace de noms ES du module (`import * as mod`). Un module qui n'a que `export default { init, update }`
 * y apparaît sans aucun hook : le noyau ne l'appellerait jamais (le module ne tournerait pas, sans la moindre erreur).
 * Si l'espace de noms n'a aucun hook mais que son `default` en a, on utilise le `default`.
 * Renvoie { module, fromDefault }.
 */
export function normalizeModule(module) {
  if (!hasHooks(module) && hasHooks(module?.default)) return { module: module.default, fromDefault: true };
  return { module, fromDefault: false };
}

export class ModuleRegistry {
  constructor() {
    this._entries = new Map(); // nom -> { name, module, order, deps, pausable }
    this.warnings = [];        // [{ name, kind: "default-export" | "no-hooks" }] : modules suspects à l'enregistrement
    this._sorted = null;
  }

  /**
   * @param {string} name  nom du module (ex. "player")
   * @param {object} module objet avec init(game) et éventuellement fixedUpdate(dt), update(dt), lateUpdate(dt)
   * @param {{order?: number, deps?: string[], pausable?: boolean}} opts
   *   order    : priorité (plus petit = plus tôt) à dépendances égales, défaut 0 (alias : priority)
   *   deps     : modules devant être initialisés/mis à jour avant celui-ci
   *   pausable : false pour un module qui continue pendant la pause (rendu, UI, menu), défaut true
   */
  register(name, module, { order = 0, priority, deps = [], pausable = true } = {}) {
    if (priority !== undefined) order = priority; // alias : src/modules.js parle de "priority"
    if (!name || typeof name !== "string") throw new TypeError("register : nom de module invalide");
    if (this._entries.has(name)) throw new Error(`Module déjà enregistré : "${name}"`);
    if (!module || (typeof module !== "object" && typeof module !== "function")) throw new TypeError(`register("${name}") : module invalide`);
    const norm = normalizeModule(module);
    if (norm.fromDefault) {
      this.warnings.push({ name, kind: "default-export" });
      console.warn(`[core] module "${name}" : ses fonctions (init, update...) sont dans \`export default\` ; utilisation du default. Pour une forme standard, exporter init/update/... en exports nommés.`);
    } else if (!hasHooks(module)) {
      this.warnings.push({ name, kind: "no-hooks" });
      console.warn(`[core] module "${name}" : aucun hook (init, update, fixedUpdate, lateUpdate, serialize) : il ne fera rien.`);
    }
    module = norm.module;
    // Clés du profileur précalculées : construire `${name}.${phase}` à chaque appel allouait ~60 chaînes par image.
    const keys = { fixedUpdate: `${name}.fixedUpdate`, update: `${name}.update`, lateUpdate: `${name}.lateUpdate` };
    this._entries.set(name, { name, module, order, deps: [...deps], pausable, keys });
    this._sorted = null;
  }

  has(name) { return this._entries.has(name); }
  get(name) { return this._entries.get(name)?.module; }
  get names() { return [...this._entries.keys()]; }

  /** Liste triée (tri topologique stable, ordre puis ordre d'enregistrement). Lève si cycle. */
  sorted() {
    if (this._sorted) return this._sorted;
    const entries = [...this._entries.values()];
    const index = new Map(entries.map((e, i) => [e.name, i]));
    const result = [];
    const state = new Map(); // nom -> 1 (en cours) | 2 (fait)
    const visit = (e, path) => {
      if (state.get(e.name) === 2) return;
      if (state.get(e.name) === 1) throw new Error(`Cycle de dépendances : ${[...path, e.name].join(" -> ")}`);
      state.set(e.name, 1);
      for (const dep of e.deps) {
        const d = this._entries.get(dep);
        if (!d) continue; // dépendance absente : module pas encore mergé, on tolère
        visit(d, [...path, e.name]);
      }
      state.set(e.name, 2);
      result.push(e);
    };
    const roots = entries.slice().sort((a, b) => a.order - b.order || index.get(a.name) - index.get(b.name));
    for (const e of roots) visit(e, []);
    return (this._sorted = result);
  }
}
