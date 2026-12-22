// Bus d'événements du moteur. Convention de noms : "module:action" (ex. "vehicle:enter").
// Un écouteur qui plante n'empêche pas les autres de s'exécuter.

export class EventBus {
  constructor() {
    this._listeners = new Map(); // nom -> Set<fn>
    this._wildcard = new Set();  // écouteurs de "*" : fn(nom, données)
  }

  /** S'abonne à un événement. Renvoie une fonction de désabonnement.
   *  `on("*", fn)` reçoit tous les événements sous la forme fn(nom, données). */
  on(name, fn) {
    if (typeof fn !== "function") throw new TypeError(`events.on("${name}") : fn doit être une fonction`);
    if (name === "*") {
      this._wildcard.add(fn);
    } else {
      let set = this._listeners.get(name);
      if (!set) this._listeners.set(name, (set = new Set()));
      set.add(fn);
    }
    return () => this.off(name, fn);
  }

  /** S'abonne pour un seul déclenchement. Renvoie une fonction de désabonnement. */
  once(name, fn) {
    // (...args) : un écouteur "*" reçoit (nom, données), un écouteur nommé reçoit (données) (Issue #546).
    const off = this.on(name, (...args) => {
      off();
      fn(...args);
    });
    return off;
  }

  off(name, fn) {
    if (name === "*") return void this._wildcard.delete(fn);
    const set = this._listeners.get(name);
    if (!set) return;
    set.delete(fn);
    if (set.size === 0) this._listeners.delete(name);
  }

  /** Émet un événement de façon synchrone. Renvoie le nombre d'écouteurs appelés. */
  emit(name, data) {
    let count = 0;
    const set = this._listeners.get(name);
    if (set) {
      for (const fn of [...set]) { // copie : on peut se désabonner pendant l'émission
        count++;
        try { fn(data); } catch (err) { console.error(`[events] erreur dans un écouteur de "${name}"`, err); }
      }
    }
    for (const fn of [...this._wildcard]) {
      count++;
      try { fn(name, data); } catch (err) { console.error(`[events] erreur dans un écouteur "*" (${name})`, err); }
    }
    return count;
  }

  /** Nombre d'écouteurs pour un événement (utile pour les tests et le debug). */
  listenerCount(name) {
    return name === "*" ? this._wildcard.size : (this._listeners.get(name)?.size ?? 0);
  }

  /** Nombre total d'écouteurs (tous événements + joker) : sert à détecter les fuites (abonnements jamais retirés). */
  totalListeners() {
    let n = this._wildcard.size;
    for (const set of this._listeners.values()) n += set.size;
    return n;
  }

  clear() {
    this._listeners.clear();
    this._wildcard.clear();
  }
}
