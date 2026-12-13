// Compétence de conduite (Issue #239) : le joueur gagne des points de `driving` en roulant sans accident.
// Source (claude/MECANIQUES.md §1) : la conduite progresse en « roulant sans accident, wheelies, sauts réussis sur quatre roues,
// conduite à contresens » ; pédaler fait progresser l'endurance, pas la conduite. La source ne donne AUCUN rythme chiffré :
// les montants ci-dessous sont de la conception de Dante, à régler avec Cleo (compétences de 0 à 100 par personnage).
// Non implémenté faute de mécanique : wheelies, sauts réussis, conduite à contresens (demanderait les voies de la ville).
// Les dérapages contrôlés (suggestion de D4) ne figurent pas dans la source : volontairement absents.
export const DRIVING_SKILL = {
  perMeter: 0.0005,   // 0,05 point par 100 m, soit environ 1 point par 2 km
  minSpeed: 5,        // m/s vers l'avant : pas de gain en poussant la voiture, ni en marche arrière
  emitAt: 0.1,        // points accumulés avant d'émettre un skill:gain (évite d'inonder le bus d'événements)
  flushMin: 0.01,     // à la sortie du véhicule, on émet le reste s'il atteint ce seuil
  crashPause: 5,      // « sans accident » : après un choc qui fait des dégâts, plus aucun gain pendant 5 s et le cumul non émis est perdu
  // Qui gagne : les personnages humains. Le trafic et les PNJ (identifiants quelconques) ne gagnent rien.
  humans: ["player", "michael", "franklin", "trevor"],
};
