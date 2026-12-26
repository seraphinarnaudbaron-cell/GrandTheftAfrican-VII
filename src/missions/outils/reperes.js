// Repères nommés (Da, demande d'Ava #608) : missions/reperes.json = { "col": { "x": 12, "z": -40, "carte": "vercors" } }.
// Une mission écrit « repere »: "col" à la place de x et z (objectifs goto / deliver, et départ). Pur, testé.
export function resoudre(def, reperes = {}) {
  const erreurs = [];
  if (!def || typeof def !== 'object') return { def, erreurs };
  const copie = structuredClone(def);
  const remplacer = (o, ou) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o.of)) o.of.forEach((c) => remplacer(c, ou));
    if (o.repere === undefined) return;
    const r = Object.hasOwn(reperes, o.repere) ? reperes[o.repere] : null;
    if (!r || !Number.isFinite(r.x) || !Number.isFinite(r.z)) erreurs.push(`${ou} : repère inconnu « ${o.repere} »`);
    else if (copie.carte !== r.carte) erreurs.push(`${ou} : le repère « ${o.repere} » est sur la carte « ${r.carte} » ; mettre "carte": "${r.carte}" dans la mission`);
    else { o.x = r.x; o.z = r.z; delete o.repere; }
  };
  remplacer(copie.depart, 'depart');
  if (Array.isArray(copie.steps)) copie.steps.forEach((s, i) => remplacer(s?.objective, `étape ${i + 1}`));
  return { def: copie, erreurs };
}
