// Persistance du module menu (Rosa) : emplacements de sauvegarde et réglages.
// Aucun accès au DOM. Le stockage est injectable (tests) ; par défaut localStorage, et à défaut
// la mémoire (navigation privée, stockage bloqué) : `persistent` vaut alors false.

export const SLOT_COUNT = 3;
export const AUTO_SLOT = "auto";   // sauvegarde automatique, à part des emplacements du joueur
const PREFIX = "gta-wish:";
const slotKey = (n) => `${PREFIX}save:${n}`;
const SETTINGS_KEY = `${PREFIX}settings`;

export const SENSITIVITIES = [0.5, 0.75, 1, 1.5, 2];   // multiplicateur de la sensibilité d'origine
export const PIXEL_RATIOS = [2, 1.5, 1, 0.75];   // plafond de résolution proposé (2 = défaut du rendu)

export const DEFAULT_SETTINGS = Object.freeze({ postProcessing: true, shadows: true, bindings: {}, volumes: {}, pixelRatioMax: 2, sensitivity: 1, subtitles: true });

function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}

function browserStorage() {
  try {
    const s = globalThis.window?.localStorage;
    if (!s) return null;
    s.setItem(`${PREFIX}probe`, "1");
    s.removeItem(`${PREFIX}probe`);
    return s;
  } catch { return null; }
}

function checkSlot(n) {
  if (n !== AUTO_SLOT && (!Number.isInteger(n) || n < 1 || n > SLOT_COUNT)) throw new RangeError(`emplacement invalide : ${n}`);
}

export function createStorage(backend) {
  const found = backend ?? browserStorage();
  const store = found ?? memoryStorage();

  const read = (key) => {
    try { return store.getItem(key); } catch { return null; }
  };

  /** { slot, empty } | { slot, corrupted:true } | { slot, savedAt, data } */
  function readSlot(slot) {
    checkSlot(slot);
    const raw = read(slotKey(slot));
    if (raw == null) return { slot, empty: true };
    try {
      const { savedAt, data } = JSON.parse(raw);
      if (data?.version !== 1) throw new Error("version inconnue");
      return { slot, empty: false, savedAt, data };
    } catch { return { slot, empty: false, corrupted: true }; }
  }

  return {
    persistent: !!found,
    readSlot,
    list: () => Array.from({ length: SLOT_COUNT }, (_, i) => readSlot(i + 1)),
    /** Lève si le stockage refuse (quota, données non sérialisables). */
    writeSlot(slot, data, savedAt = Date.now()) {
      checkSlot(slot);
      store.setItem(slotKey(slot), JSON.stringify({ savedAt, data }));
    },
    deleteSlot(slot) {
      checkSlot(slot);
      store.removeItem(slotKey(slot));
    },
    readSettings() {
      let saved = {};
      try { saved = JSON.parse(read(SETTINGS_KEY)) ?? {}; } catch { /* réglages illisibles : défauts */ }
      const bindings = {};
      for (const [action, codes] of Object.entries(saved.bindings ?? {})) {
        if (Array.isArray(codes) && codes.every((c) => typeof c === "string")) bindings[action] = codes;
      }
      const volumes = {};
      for (const [bus, v] of Object.entries(saved.volumes ?? {})) {
        if (Number.isFinite(v) && v >= 0 && v <= 1) volumes[bus] = v;
      }
      return {
        postProcessing: typeof saved.postProcessing === "boolean" ? saved.postProcessing : DEFAULT_SETTINGS.postProcessing,
        shadows: typeof saved.shadows === "boolean" ? saved.shadows : DEFAULT_SETTINGS.shadows,
        bindings,
        volumes,
        subtitles: typeof saved.subtitles === "boolean" ? saved.subtitles : DEFAULT_SETTINGS.subtitles,
        sensitivity: SENSITIVITIES.includes(saved.sensitivity) ? saved.sensitivity : DEFAULT_SETTINGS.sensitivity,
        pixelRatioMax: PIXEL_RATIOS.includes(saved.pixelRatioMax) ? saved.pixelRatioMax : DEFAULT_SETTINGS.pixelRatioMax,
      };
    },
    writeSettings(settings) {
      try { store.setItem(SETTINGS_KEY, JSON.stringify(settings)); return true; } catch { return false; }
    },
  };
}
