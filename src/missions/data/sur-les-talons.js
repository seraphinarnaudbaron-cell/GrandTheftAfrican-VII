// Mission 5/5 du didacticiel (Mona) — CONTENU PROVISOIRE (Issue #184).
// Ne pas être recherché à temps est un échec (step-timeout) : la mission demande bien de se faire poursuivre.
export default {
  id: "sur-les-talons",
  title: "Sur les talons",
  requires: ["premier-coup"],
  reward: { money: 300 },
  medals: { gold: [{ id: "time", type: "time", seconds: 240, failureDisables: true }] },
  steps: [
    { id: "alerte", text: "Attire l'attention de la police (2 étoiles)", objective: { type: "wanted", goal: "reach", stars: 2 }, timeLimit: 180, checkpoint: true },
    { id: "fuite", text: "Sème la police", objective: { type: "wanted", goal: "lost" }, timeLimit: 240 },
  ],
};
