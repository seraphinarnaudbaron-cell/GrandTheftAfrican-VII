// Mission 6/6 du didacticiel (Mona) — CONTENU PROVISOIRE (Issue #184, validé par le propriétaire le 2026-12-12 : noms,
// textes et récompenses restent à remplacer par le vrai scénario). Solo : l'équipe de braquage (game.missions.heist) n'est pas utilisée ici.
//
// Police (Jules, src/ai/police) : `crime:committed { crime: "shop_robbery", characterId: "player", x, z }`. Un crime sans témoin ni
// agent ne donne AUCUNE étoile : les étapes 3 et 5 ne doivent donc jamais dépendre d'une recherche garantie.
export default {
  id: "petit-braquage",
  title: "Petit braquage",
  requires: ["sur-les-talons"],
  reward: { money: 500 },
  medals: { gold: [{ id: "time", type: "time", seconds: 420, failureDisables: true }] },
  steps: [
    {
      id: "scene",
      text: "Écoute le plan",
      cutscene: true,
      objective: { type: "say", lines: [
        { speaker: "Nadia", text: "Un petit coup, sans prétention : le salon de coiffure du quartier garde sa recette du jour en caisse." },
        { speaker: "Théo", text: "Tu entres, tu prends la caisse, tu ressors. Ensuite tu rejoins la planque en voiture et tu sèmes tout le monde." },
      ] },
    },
    { id: "commerce", text: "Rends-toi au salon de coiffure", objective: { type: "goto", poi: { kind: "barber", index: 0 }, radius: 6 }, checkpoint: true },
    {
      id: "braquage",
      text: "Braque le commerce",
      // Le crime part à l'arrivée dans l'étape, à la position du joueur. L'étape se termine dès que la police s'en émeut (2 étoiles)
      // ou, sans témoin, après 8 s.
      emit: [{ name: "crime:committed", data: { crime: "shop_robbery", characterId: "player", atPlayer: true } }],
      objective: { type: "any", of: [{ type: "wanted", goal: "reach", stars: 2 }, { type: "wait", seconds: 8 }] },
    },
    {
      id: "planque",
      text: "Rejoins la planque en véhicule",
      objective: { type: "deliver", poi: { kind: "garage-mods", index: 1 }, radius: 10 },
      timeLimit: 240,
      checkpoint: true,
    },
    {
      id: "fuite",
      text: "Sème la police",
      // Pas recherché (aucun témoin) ou recherche perdue : dans les deux cas l'étape est faite.
      objective: { type: "any", of: [{ type: "wanted", goal: "lost" }, { type: "wanted", goal: "none" }] },
      timeLimit: 300,
    },
  ],
};
