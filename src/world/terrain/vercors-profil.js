// Profil des routes du Vercors (Issue #515, Elsa) : UNE seule règle de largeur de chaussée, utilisée par le ruban dessiné (`vercors-mesh.js`),
// le graphe routier (`vercors-roads.js`, donc le trafic de Gaia) et le contrôle de pose (`vercors-placement.js`). Pur : ni Three.js ni DOM.
//
// Pourquoi : la `largeur_de_chaussee` de la BD TOPO vaut 4,0 m pour 409 des 812 tronçons (2 voies), y compris sur la D531 et l'avenue du Général
// de Gaulle que le propriétaire a photographiées (Street View : 8 à 10 m). 4,0 m pour deux voies est une valeur par défaut de la base, pas une mesure.
//
// RÈGLE (chaussée seule, trottoirs et stationnement non compris : voir `terrain.real.routes[i].largeurJeu`) :
//   - hors routes goudronnées (empierrée, chemin, sentier, escalier) et tronçons à une voie : la largeur BD si elle existe, sinon la largeur par nature (inchangé) ;
//   - tronçons goudronnés à 2 voies (ou voies inconnues) : max(largeur BD, plancher), le plancher dépendant de la classe et de la zone :
//         route principale (départementale, autoroute, ou importance BD ≤ 4) : 8,0 m en zone urbaine, 7,0 m ailleurs ;
//         autre route (rue, route communale) : 6,5 m en zone urbaine, 5,5 m ailleurs.
//     Une largeur BD plus grande (7,0 m, 10 m…) l'emporte donc toujours. Plafond 20 m.
// Les planchers sont une HYPOTHÈSE de l'auteur, calée sur les 10 points photographiés (tous urbains, 2 voies, dont 8 sur D531 / D215), pas sur une
// mesure : ils sont ici, nulle part ailleurs, et un test les compare aux données. Les avenues à 9 ou 10 m (Street View) restent plus larges que 8,0 m.

/** Largeurs par défaut (m) par nature quand la BD n'en donne pas : mêmes valeurs que ROUTE_STYLE de `vercors-mesh.js` (un test les compare). */
export const LARGEUR_DEFAUT = {
  "Route à 1 chaussée": 6, "Route à 2 chaussées": 12, "Type autoroutier": 14, "Rond-point": 6, "Route empierrée": 4, Chemin: 3, Sentier: 1.2, Escalier: 1.5,
};
const LARGEUR_AUTRE = 5, PLAFOND = 20;
/** Planchers de chaussée (m) pour les routes goudronnées à 2 voies. */
export const PLANCHER = { principaleUrbain: 8.0, principaleRural: 7.0, autreUrbain: 6.5, autreRural: 5.5 };
const GOUDRONNEES = new Set(["Route à 1 chaussée", "Rond-point"]);

/** Route « principale » : classement administratif départemental / autoroute / nationale, ou importance BD ≤ 4. */
export const estPrincipale = (r) => /^(D[ée]partementale|Autoroute|Nationale)/.test(r.classe ?? "") || (Number(r.importance) > 0 && Number(r.importance) <= 4);

/** Largeur de chaussée (m) d'un tronçon de `terrain.real.routes`. */
export function largeurChaussee(r) {
  const bd = r.largeur > 0 ? Math.min(r.largeur, PLAFOND) : 0, parNature = LARGEUR_DEFAUT[r.nature] ?? LARGEUR_AUTRE;
  if (!GOUDRONNEES.has(r.nature) || r.voies === 1) return bd > 0 ? bd : parNature;
  const urbain = r.urbain === 1 || r.urbain === true;
  const plancher = estPrincipale(r) ? (urbain ? PLANCHER.principaleUrbain : PLANCHER.principaleRural) : urbain ? PLANCHER.autreUrbain : PLANCHER.autreRural;
  return Math.min(PLAFOND, Math.max(bd, plancher));
}

/** Pose `largeurJeu` sur chaque tronçon (crochet pour les trottoirs de Mia et les marquages de Ty : axe = `pts`, largeur = `largeurJeu`). Renvoie `routes`. */
export function annoterLargeurs(routes) { for (const r of routes) r.largeurJeu = largeurChaussee(r); return routes; }
