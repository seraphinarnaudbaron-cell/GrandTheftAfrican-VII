// Mission « Chasse » (écrite par le chef pour #106, CONTENU PROVISOIRE) : sert à tester les objectifs `kill`,
// `deliver` et `wanted`. Lancée à la main : game.missions.start("chasse").
export default {
  id: "chasse",
  title: "Chasse à la cible",
  trigger: null,
  repeatable: true,
  timeLimit: 600,
  reward: { money: 300 },
  steps: [
    { id: "cible", text: "Élimine un piéton", objective: { type: "kill", victimKind: "ped" } },
    { id: "police", text: "Fais-toi rechercher par la police", objective: { type: "wanted", goal: "reach", stars: 1 } },
    { id: "fuite", text: "Sème la police", objective: { type: "wanted", goal: "lost" }, timeLimit: 300 },
    { id: "livraison", text: "Livre un véhicule au point d'arrivée", objective: { type: "deliver", x: 94, z: 40, radius: 8 }, checkpoint: true },
  ],
};
