// Mission « Briefing d'essai » (Mona) : montre un dialogue en cinématique (objectif « say », étape « cutscene »)
// puis un objectif normal. CONTENU PROVISOIRE (noms et textes inventés pour tester Kira #98). Lancée à la main :
// game.missions.start("briefing").
export default {
  id: "briefing",
  title: "Briefing d'essai",
  trigger: null,
  repeatable: true,
  reward: { money: 50 },
  steps: [
    {
      id: "scene",
      text: "Écoute le briefing",
      cutscene: true,
      objective: { type: "say", lines: [
        { speaker: "Nadia", text: "Le colis est prêt. Tu le déposes au point de rendez-vous, sans t'arrêter en route." },
        { speaker: "Théo", text: "Je te couvre depuis le toit. Si la police s'en mêle, tu ne t'occupes que de la route.", duration: 4 },
      ] },
    },
    { id: "rdv", text: "Rejoins le point de rendez-vous", objective: { type: "goto", x: 60, z: 0, radius: 6 } },
  ],
};
