// Braquages du jeu (données). EXEMPLE PROVISOIRE : sert à fixer le format (voir heist.js) ; les pourcentages et
// compétences sont des réglages de départ, pas des valeurs de GTA V (les sources divergent). Les missions de
// préparation citées sont des missions de test existantes.
export const HEISTS = [
  {
    id: "bijouterie",
    title: "Bijouterie (exemple)",
    approaches: [
      { id: "discret", name: "Discret", prep: ["essai"], slots: [{ role: "shooter", count: 1 }, { role: "driver", count: 1 }] },
      { id: "bruyant", name: "Bruyant", prep: ["essai", "hopital"], slots: [{ role: "shooter", count: 2 }, { role: "driver", count: 1 }] },
    ],
    crewPool: [
      { id: "tireur-a", name: "Tireur A", role: "shooter", skill: 0.3, cut: 6 },
      { id: "tireur-b", name: "Tireur B", role: "shooter", skill: 0.7, cut: 12 },
      { id: "pilote-a", name: "Pilote A", role: "driver", skill: 0.4, cut: 7 },
      { id: "pilote-b", name: "Pilote B", role: "driver", skill: 0.8, cut: 13 },
    ],
    progression: { skillGain: 0.05, maxSkill: 1 },
  },
];
