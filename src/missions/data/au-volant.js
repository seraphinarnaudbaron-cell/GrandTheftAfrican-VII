// Mission 2/5 du didacticiel (Mona) — CONTENU PROVISOIRE (Issue #184).
export default {
  id: "au-volant",
  title: "Au volant",
  requires: ["premiers-pas"],
  reward: { money: 400 },
  steps: [
    { id: "vehicule", text: "Prends un véhicule", objective: { type: "inVehicle" } },
    {
      id: "garage",
      text: "Conduis jusqu'à l'atelier mécanique",
      objective: { type: "deliver", poi: { kind: "garage-mods", index: 0 }, radius: 10 },
      timeLimit: 300,
      checkpoint: true,
    },
  ],
};
