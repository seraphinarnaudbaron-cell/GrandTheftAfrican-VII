// Format de sauvegarde : migration et validation (fonctions pures, sans dépendance).
// v1 (noyau) : { version: 1, time, state, modules: { nom: data } }
// v2 (PROPOSÉ, pas encore écrit par le jeu) : { version: 2, savedAt, game: { time, state }, modules: { nom: { v, data } } }
export const CURRENT = 2;

const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);

/** v1 -> v2. La version d'un module est celle qu'il déclare dans ses données, sinon 1. */
export function toV2(save, savedAt = null) {
  validate(save, 1);
  const modules = {};
  for (const [name, data] of Object.entries(save.modules)) modules[name] = { v: data?.version ?? 1, data };
  return { version: 2, savedAt, game: { time: save.time, state: save.state ?? {} }, modules };
}

/**
 * Ramène une sauvegarde à l'enveloppe v1 que `Game.load()` sait lire.
 * `migrations` : { nom: { 1: (data) => dataEnV2, ... } }, appliquées en chaîne depuis la version du bloc.
 * Lève une erreur sur une version inconnue ou une forme invalide : l'appelant n'a alors rien modifié.
 */
export function toV1(save, migrations = {}) {
  if (save?.version === 1) return validate(save, 1);
  if (save?.version > CURRENT) throw new Error(`sauvegarde v${save.version} plus récente que ce jeu`);
  validate(save, 2);
  const modules = {};
  for (const [name, block] of Object.entries(save.modules)) {
    let { v, data } = block;
    for (let step = migrations[name]?.[v]; step; step = migrations[name]?.[++v]) data = step(data);
    modules[name] = data;
  }
  return { version: 1, time: save.game.time, state: save.game.state ?? {}, modules };
}

export function validate(save, version) {
  if (!isObj(save) || save.version !== version) throw new Error(`sauvegarde : version ${version} attendue`);
  if (!isObj(save.modules)) throw new Error("sauvegarde : « modules » absent ou invalide");
  if (version === 2) {
    if (!isObj(save.game)) throw new Error("sauvegarde : « game » absent ou invalide");
    for (const [name, b] of Object.entries(save.modules)) {
      if (!isObj(b) || !Number.isInteger(b.v)) throw new Error(`sauvegarde : bloc « ${name} » sans version`);
    }
  }
  return save;
}
