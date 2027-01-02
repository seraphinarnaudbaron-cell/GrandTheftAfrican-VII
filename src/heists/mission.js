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
      emit: [{ name: "crime:committed", data: { crime: "shop_robbery", characterId: "player", atPlayer: true } }, { name: "heist:alarm", data: { atPlayer: true } }],
      objective: { type: "any", of: [{ type: "wanted", goal: "reach", stars: 2 }, { type: "wait", seconds: 8 }] },
    },
    { id: "planque", text: "Rejoins la planque en véhicule", objective: { type: "deliver", poi: { kind: "garage-mods", index: 1 }, radius: 10 }, timeLimit: 240, checkpoint: true },
    { id: "fuite", text: "Sème la police", objective: { type: "any", of: [{ type: "wanted", goal: "lost" }, { type: "wanted", goal: "none" }] }, timeLimit: 300 },
  ],
};

/** Enregistre la mission et le partage du butin. Lancée sans équipe prête (menu), elle est abandonnée. */
export function registerMission(game, heistId) {
  if (!game.missions?.register) return;
  game.missions.register(missionFor(game));
  let replay = false;
  game.on("mission:started", (d) => {
    if (d?.id !== MISSION.id) return;
    replay = !!d.replay;
    if (!replay && !game.missions.heist(heistId)?.ready()) {
      queueMicrotask(() => {
        game.missions.abort();
        game.emit("dialogue:line", { speaker: "Braquage", text: "Prépare d’abord l’équipe (touche U)." });
      });
    }
  });
  // Approche « bruyant » : l'alarme sonne, la police est prévenue même sans témoin. « discret » : règle normale.
  game.on("heist:alarm", (d) => {
    if (game.missions.current?.()?.id !== MISSION.id) return;
    if (game.missions.heist(heistId)?.approachId !== "bruyant") return;
    game.police?.reportCrime?.("shop_robbery", { position: { x: d.x, z: d.z }, seen: "police" });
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

// Carte réelle (Vercors, par défaut) : pas de POI de ville. Positions d’Im (#675, claude/reports/im/positions-v2.json sur claude/im) pour les mêmes POI.
export const VERCORS = { lieu: { x: -27.1, z: 87.5 }, planque: { x: 68.2, z: -431.5 } };

export function missionFor(game) {
  if (!game.terrain?.real) return MISSION;
  const steps = MISSION.steps.map((s) => {
    if (!VERCORS[s.id]) return s;
    const { poi, ...o } = s.objective;
    return { ...s, objective: { ...o, ...VERCORS[s.id] } };
  });
  return { ...MISSION, steps };
}
