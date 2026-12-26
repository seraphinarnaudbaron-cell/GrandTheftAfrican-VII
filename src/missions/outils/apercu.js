// Prévisualisation d'une mission existante à partir d'une étape (Da, demande d'Ava #608). Pur, testé.
/** Copie jouable : commence à l'étape n (1 = la première), sans prérequis, départ, récompense ni médailles. L'original n'est pas modifié. */
export function apercu(def, n = 1) {
  const total = def?.steps?.length ?? 0;
  if (!Number.isInteger(n) || n < 1 || n > total) throw new RangeError(`étape ${n} : choisir de 1 à ${total}`);
  const copie = { ...def, id: `apercu-${def.id}`, title: `[aperçu] ${def.title}`, repeatable: true, steps: def.steps.slice(n - 1) };
  for (const k of ['requires', 'trigger', 'depart', 'reward', 'medals', 'stats']) delete copie[k];
  return copie;
}
