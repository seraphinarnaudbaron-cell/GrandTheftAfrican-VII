// Mission « Bijouterie » (Emma) : PROVISOIRE (lieu, textes et butin à remplacer). Enregistrée via game.missions.register.
export const LOOT = 10000; // butin brut provisoire, pas une valeur de GTA V

export const MISSION = {
  id: "bijouterie",
  title: "Bijouterie (exemple)",
  repeatable: true,
  steps: [
    { id: "lieu", text: "Rends-toi sur le lieu du coup", objective: { type: "goto", poi: { kind: "barber", index: 0 }, radius: 6 }, checkpoint: true },
    {
      id: "coup",
      text: "Braque la boutique",
      emit: [{ name: "crime:committed", data: { crime: "shop_robbery", characterId: "player", atPlayer: true } }],
      objective: { type: "any", of: [{ type: "wanted", goal: "reach", stars: 2 }, { type: "wait", seconds: 8 }] },
    },
    { id: "planque", text: "Rejoins la planque en véhicule", objective: { type: "deliver", poi: { kind: "garage-mods", index: 1 }, radius: 10 }, timeLimit: 240, checkpoint: true },
    { id: "fuite", text: "Sème la police", objective: { type: "any", of: [{ type: "wanted", goal: "lost" }, { type: "wanted", goal: "none" }] }, timeLimit: 300 },
  ],
};

/** Enregistre la mission et le partage du butin. Lancée sans équipe prête (menu), elle est abandonnée. */
export function registerMission(game, heistId) {
  if (!game.missions?.register) return;
  game.missions.register(MISSION);
  let replay = false;
  game.on("mission:started", (d) => {
    if (d?.id !== MISSION.id) return;
    replay = !!d.replay;
    if (!replay && !game.missions.heist(heistId)?.ready()) {
      queueMicrotask(() => {
        game.missions.abort();
        game.emit("dialogue:line", { speaker: "Braquage", text: "Prépare d’abord l’équipe (touche B)." });
      });
    }
  });
  game.on("mission:passed", (d) => {
    if (d?.id !== MISSION.id || replay) return;
    const plan = game.missions.heist(heistId);
    if (!plan?.ready()) return;
    const { player } = plan.split(LOOT);
    game.get?.("economy")?.addMoney?.(player, `heist:${heistId}`);
    plan.resolve({ survivors: plan.hired });
  });
}
