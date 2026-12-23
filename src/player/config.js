// Réglages du joueur à pied (Cleo). Tout est ici pour qu'on puisse ajuster en jouant.
// Unités : mètres, secondes, radians. Axe Y vers le haut.
// Les valeurs sont des réglages de départ (feeling arcade), pas des mesures du jeu original.

export const CONFIG = {
  // Vitesses cibles (m/s)
  speed: { walk: 2.0, run: 4.8, sprint: 7.6, crouch: 1.8, aim: 2.6, swim: 2.2, swimsprint: 3.6 },
  // En dessous de cette amplitude d'entrée (manette), on marche au lieu de courir
  walkThreshold: 0.45,
  // Accélérations (m/s²)
  accel: { ground: 38, groundStop: 46, air: 7 },
  turnRate: 13, // rad/s : vitesse de rotation du personnage vers sa direction de marche

  // Saut et gravité
  gravity: 24,
  terminalVelocity: 50,
  jumpSpeed: 7.4,
  coyoteTime: 0.1,  // on peut encore sauter 0,1 s après avoir quitté un bord
  jumpBuffer: 0.12, // un saut demandé 0,12 s avant l'atterrissage est mémorisé
  stepHeight: 0.45, // marche franchissable sans sauter
  snapDistance: 0.4, // on « colle » au sol en descente jusqu'à cette hauteur

  // Chute : vitesse de chute sans dégât (m/s), puis dégâts par m/s en trop
  fall: { safeSpeed: 12, damagePerMs: 6 },

  // Éjection d'un deux-roues (vehicle:exit { thrown: true }, Dante) : dégâts selon la vitesse au moment du choc
  thrown: { safeSpeed: 6, damagePerMs: 4, maxDamage: 70 },

  // Compétence de discrétion : +1 point tous les N mètres parcourus accroupi (réglage de départ)
  stealthMetersPerPoint: 150,

  // Changement de personnage (Michael / Franklin / Trevor). Chacun garde sa position, sa santé, son armure, ses
  // compétences et sa jauge spéciale ; l'argent et les armes sont chez Quentin et Iris (par `characterId`).
  characters: {
    order: ["michael", "franklin", "trevor"],
    transition: 0.45,   // s réelles entre la demande et l'échange (une interface peut fondre l'écran) ; 0 = immédiat
    // Quartier de la ville d'origine de chacun (api `game.city.getBuildings()` de Fidel) : réglage de départ
    homeQuarters: { michael: "heights", franklin: "modest", trevor: "village" },
    homeClearance: 1.4, // m devant la porte de la maison choisie
    homeRadius: 900, // carte réelle : distance maximale au départ, pour rester loin du bord (fenêtre de 2,4 km)
    // Compétences de départ hors endurance et capacité pulmonaire (0 pour tous). MECANIQUES §3 : Michael plus fort
    // en tir, Franklin en conduite, Trevor en pilotage. Réglages de départ, pas des mesures du jeu original.
    skills: {
      michael:  { shooting: 60, strength: 25, stealth: 20, flying: 10, driving: 25, special: 20 },
      franklin: { shooting: 25, strength: 25, stealth: 25, flying: 10, driving: 60, special: 20 },
      trevor:   { shooting: 40, strength: 40, stealth: 10, flying: 60, driving: 30, special: 20 },
    },
  },

  // Roues (armes, personnages) : tant qu'on en tient une, le temps ralentit (MECANIQUES §4 : « légèrement »).
  // Facteur demandé à Ada (game.requestTimeScale) ; 1 = pas de ralenti. Réglage de départ, à ajuster en jouant.
  wheelTimeScale: 0.5,

  // Capacité spéciale (MECANIQUES §2). La jauge va de 0 à 1 ; elle se vide en `duration` secondes réelles (à 0 de
  // compétence « special », plus longtemps ensuite). Réglages de départ, à ajuster en jouant.
  special: {
    minToActivate: 0.3,        // jauge minimale pour la déclencher
    skillBonus: 0.5,           // à 100 de compétence : +50 % de durée et de remplissage
    skillSecondsPerPoint: 12,  // +1 point de compétence par 12 s d'utilisation
    changeStep: 0.02,          // special:changed est émis quand la jauge varie d'au moins ce pas
    // Michael : ralenti du temps (game.requestTimeScale) pendant la visée, à pied
    michael:  { kind: "bulletTime", duration: 25, timeScale: 0.3, fill: { kill: 0.10, headshot: 0.08 } },
    // Franklin : ralenti du temps en conduisant (le meilleur contrôle de la voiture est à Dante)
    franklin: { kind: "driveSlow", duration: 20, timeScale: 0.5, fill: { driveSpeed: 25, perSecond: 0.012 } },
    // Trevor : rage, dégâts infligés ×2 (à lire par Iris : game.player.damageDealtMultiplier), reçus ×0,5
    trevor:   { kind: "rage", duration: 30, damageDealt: 2, damageTaken: 0.5, fill: { kill: 0.12, headshot: 0.05 } },
  },

  // Abris (MECANIQUES §5) : Iris détecte (`combat:cover`), le joueur se colle au mur et glisse le long. Réglages de départ.
  cover: {
    speed: 1.8,        // m/s le long du mur
    pull: 10,          // 1/s : rappel vers la ligne d'abri (0,4 m du mur)
    maxPull: 2.5,      // m/s : plafond du rappel
    slideLimit: 1.1,   // m : glissement maximal de part et d'autre de l'ancre (Iris sort de l'abri à 1,3 m)
  },

  // Escalade (Issue #304, J2) : saut face à un rebord à portée de main (haut d'un mur, d'un muret, d'un toit bas) =
  // on s'agrippe et on se hisse dessus. Réglages de départ.
  climb: {
    enabled: true,
    reach: 0.75,         // m : distance maximale entre la capsule et le mur pour s'y agripper
    minHeight: 0.7,      // m : en dessous, c'est un trottoir ou une marche (on enjambe ou on saute)
    maxHeight: 3.2,      // m : hauteur maximale du rebord au-dessus des pieds (bras tendus, avec un élan)
    chestHeight: 1.6,    // m : le bas du bloc ne doit pas être plus haut que ça (surplomb : rien à saisir)
    topDepth: 0.6,       // m : profondeur minimale du dessus pour s'y tenir debout
    headroom: 1.8,       // m : place libre exigée au-dessus du rebord à l'arrivée
    standOff: 0.36,      // m : distance entre le centre du joueur et la face du mur pendant la montée (≥ rayon de la capsule)
    inset: 0.45,         // m : on arrive à cette distance de l'arête sur le dessus
    duration: { base: 0.55, perMeter: 0.28 }, // s : durée de la montée = base + perMeter × hauteur
    cancelBefore: 0.7,   // part de la montée avant laquelle la touche accroupi (descendre) lâche prise
    strengthGain: 0.5,   // points de compétence « force » par escalade réussie
    supportMinHeight: 0.5, // m : au-dessus du terrain de cette hauteur seulement, on cherche un appui sur les blocs (toits…)
    supportMinAbove: 0.6,  // m : un bloc n'est un appui que si son dessus dépasse le terrain d'autant (pas un trottoir)
    queryRadius: 1.6,    // m : rayon de recherche des blocs autour du joueur
  },

  // Endurance (barre de sprint, 0..100)
  stamina: { max: 100, drain: 22, regen: 16, regenDelay: 0.8, recover: 25 },
  // Compétence d'endurance : +1 point tous les N mètres courus (« à confirmer », voir MECANIQUES.md §3)
  enduranceMetersPerPoint: 175,

  // Santé / armure (échelle 0..100)
  vitals: {
    maxHealth: 100,
    maxArmor: 100,
    regenCap: 0.5,   // la santé se régénère seulement jusqu'à 50 %
    regenDelay: 6,   // secondes sans dégât avant la régénération
    regenRate: 4,    // points par seconde
  },

  // Mort et arrestation
  respawnDelay: 3.5, // secondes de jeu entre « WASTED / BUSTED » et la réapparition
  // Pénalités (données, « à confirmer » pour les montants). Quentin les applique via l'événement player:respawn.
  penalties: {
    hospital: { fee: 5000 },
    police: { fee: 1000, confiscate: { armor: true, ammo: true } },
  },

  // Eau (niveau fourni par game.terrain.getWaterLevelAt). Réglages de départ.
  water: {
    wadeDepth: 0.35,   // au-delà de cette profondeur (m), on avance dans l'eau : plus lent
    wadeFactor: 0.7,   // facteur de vitesse à gué
    swimDepth: 1.3,    // au-delà de cette profondeur on nage (hystérésis de 0,3 m pour en ressortir)
    floatOffset: 1.0,  // en nageant, les pieds sont à `niveau - floatOffset` (tête hors de l'eau)
    surfaceRate: 8,    // vitesse (1/s) à laquelle le personnage rejoint la surface
    diveDepth: 2.8,    // plongée (touche accroupi dans l'eau) : pieds à `niveau - diveDepth`, tête à 1 m sous l'eau
    // Apnée : réserve d'air = base + perLung * capacité pulmonaire (0..100), en secondes
    breath: {
      base: 30, perLung: 0.3,
      regenFactor: 5,        // l'air revient 5 fois plus vite qu'il ne part, une fois la tête hors de l'eau
      drownTick: 0.5,        // à sec, une perte de santé toutes les 0,5 s
      drownDamage: 6,        //   de cette valeur (12 par seconde)
      secondsPerPoint: 45,   // la capacité pulmonaire gagne 1 point par 45 s passées sous l'eau
    },
  },

  // Capsule du personnage (m). Transmise à setCollisionResolver (3e argument) pour la physique de Nils.
  capsule: { radius: 0.35, height: 1.8, crouchHeight: 1.2 },

  // Manette (Gamepad API, disposition « standard »)
  gamepad: {
    deadzone: 0.18,   // zone morte radiale des sticks
    lookSpeed: 900,   // pixels de souris équivalents par seconde, stick droit à fond
    lookCurve: 1.6,   // >1 : précis près du centre, rapide au bord
    aimLookFactor: 0.6, // sensibilité réduite en visée
    rumble: true,       // vibration (dégâts, mort)
    rumbleScale: 1,     // 0..1 : intensité globale
  },

  interactRadius: 3.5, // portée de la touche d'interaction pour monter dans un véhicule
  steerRate: 5,        // vitesse de variation de la direction en conduite (1/s)

  // Souris : par défaut Boris gère la capture (pointer lock) et la rotation de caméra.
  // Mettre à true seulement si le rendu est initialisé avec { pointerLock: false }.
  mouseLook: false,
};
