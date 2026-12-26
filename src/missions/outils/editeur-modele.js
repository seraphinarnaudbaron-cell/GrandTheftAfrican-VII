// Formulaire -> mission (pur, testé). Les champs arrivent en texte ; un champ vide est omis (le vérificateur dira s'il est obligatoire).
export const TYPES = {
  say: { nom: 'Dialogue', champs: ['lignes'] },
  inVehicle: { nom: 'Monter dans un véhicule', champs: [] },
  notInVehicle: { nom: 'Descendre du véhicule', champs: [] },
  goto: { nom: 'Aller à un lieu (à pied ou en voiture)', champs: ['lieu', 'numero', 'rayon'] },
  deliver: { nom: 'Livrer le véhicule à un lieu', champs: ['lieu', 'numero', 'rayon'] },
  wait: { nom: 'Attendre', champs: ['secondes'] },
  kill: { nom: 'Éliminer des cibles', champs: ['nombre'] },
  wanted: { nom: 'Police', champs: ['but', 'etoiles'] },
};
export const BUTS = { reach: 'Atteindre un niveau de recherche', lost: 'Semer la police (hors de vue)', cleared: 'Ne plus être recherché', none: 'Rester non recherché' };

export function identifiant(titre) {
  return String(titre).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
const nombre = (v) => (String(v ?? '').trim() === '' ? undefined : Number(String(v).replace(',', '.')));
const propre = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

/** « Nom : phrase » par ligne ; sans « : », la personne s'appelle « Contact ». */
export function dialogue(texte) {
  return String(texte ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const i = l.indexOf(':');
    return i > 0 ? { speaker: l.slice(0, i).trim(), text: l.slice(i + 1).trim() } : { speaker: 'Contact', text: l };
  });
}
function objectif(e) {
  const o = { type: e.type };
  if (e.type === 'say') o.lines = dialogue(e.lignes);
  if ((e.type === 'goto' || e.type === 'deliver') && e.lieu?.startsWith('repere:')) Object.assign(o, propre({ repere: e.lieu.slice(7), radius: nombre(e.rayon) }));
  else if (e.type === 'goto' || e.type === 'deliver') Object.assign(o, propre(e.lieu === 'point' ? { x: nombre(e.x), z: nombre(e.z), radius: nombre(e.rayon) }
    : { poi: e.lieu ? { kind: e.lieu, index: nombre(e.numero) ?? 0 } : undefined, radius: nombre(e.rayon) }));
  if (e.type === 'wait') Object.assign(o, propre({ seconds: nombre(e.secondes) }));
  if (e.type === 'kill') Object.assign(o, propre({ count: nombre(e.nombre) }));
  if (e.type === 'wanted') Object.assign(o, propre({ goal: e.but || undefined, stars: nombre(e.etoiles) }));
  return o;
}
/** etat = { titre, argent, rejouable, depart, departNumero, etapes: [{ type, texte, duree, sauvegarde, …champs }] } */
export function versMission(etat) {
  const argent = nombre(etat.argent);
  return propre({
    id: identifiant(etat.titre ?? ''),
    title: String(etat.titre ?? '').trim(),
    repeatable: etat.rejouable ? true : undefined,
    carte: etat.carte || undefined,
    depart: !etat.depart ? undefined : etat.depart.startsWith('repere:') ? { repere: etat.depart.slice(7) } : etat.depart === 'point' ? propre({ x: nombre(etat.departX), z: nombre(etat.departZ) })
      : { kind: etat.depart, index: nombre(etat.departNumero) ?? 0 },
    reward: argent === undefined ? undefined : { money: argent },
    steps: (etat.etapes ?? []).map((e, i) => propre({
      id: `etape-${i + 1}`, text: String(e.texte ?? '').trim() || TYPES[e.type]?.nom, objective: objectif(e),
      timeLimit: nombre(e.duree), checkpoint: e.sauvegarde ? true : undefined,
    })),
  });
}
