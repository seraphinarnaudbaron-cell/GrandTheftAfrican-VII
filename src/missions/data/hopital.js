// Mission « Course à l'hôpital » (Mona) : première mission jouable, CONTENU PROVISOIRE (pas du scénario).
// Elle vise le premier hôpital désigné par la ville (game.city.getPOIs("hospital")).
// Lancée à la main : game.missions.start("hopital") ou l'événement mission:start-request { id: "hopital" }.
export default {
  id: "hopital",
  title: "Course à l'hôpital",
  trigger: null,
  repeatable: true,
  timeLimit: 300,
  medals: { gold: { time: 120 } },
  reward: { money: 250 },
  steps: [
    { id: "vehicule", text: "Prends un véhicule", objective: { type: "inVehicle" } },
    {
      id: "hopital",
      text: "Conduis jusqu'à l'hôpital",
      objective: { type: "goto", poi: { kind: "hospital", index: 0 }, radius: 12 },
      timeLimit: 240,
      checkpoint: true,
    },
    { id: "descente", text: "Descends du véhicule", objective: { type: "notInVehicle" } },
  ],
};
