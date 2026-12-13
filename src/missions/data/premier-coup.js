// Mission 4/5 du didacticiel (Mona) — CONTENU PROVISOIRE (Issue #184).
// Éliminer une cible peut passer inaperçu : l'étape suivante se termine à la première étoile OU après 20 s.
export default {
  id: "premier-coup",
  title: "Premier coup de feu",
  requires: ["equipement"],
  reward: { money: 200 },
  steps: [
    { id: "cible", text: "Élimine une cible", objective: { type: "kill", victimKind: "ped", count: 1 }, checkpoint: true },
    { id: "reaction", text: "Attends la réaction de la police", objective: { type: "any", of: [
      { type: "wanted", goal: "reach", stars: 1 }, { type: "wait", seconds: 20 },
    ] } },
  ],
};
