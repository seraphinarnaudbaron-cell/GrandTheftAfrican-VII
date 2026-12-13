// État global du jeu, lisible par tous. Les changements passent par set() pour émettre un événement.

export function createState(events) {
  const values = {
    paused: false,
    activeCharacter: "michael", // "michael" | "franklin" | "trevor" (géré par Cleo/Paco, stocké ici)
    inVehicle: false,
    mode: "boot",               // "boot" | "menu" | "playing" | "cutscene" (piloté par Rosa/Mona/chef)
  };

  return {
    get(key) { return values[key]; },
    /** Change une valeur ; émet "state:change" {key, value, previous} si elle a changé. */
    set(key, value) {
      const previous = values[key];
      if (previous === value) return false;
      values[key] = value;
      events.emit("state:change", { key, value, previous });
      events.emit(`state:${key}`, { value, previous });
      return true;
    },
    /** Copie en lecture seule de l'état (pour la sauvegarde ou le debug). */
    snapshot() { return { ...values }; },
  };
}
