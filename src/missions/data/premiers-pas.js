// Mission 1/5 du didacticiel (Mona) — CONTENU PROVISOIRE : personnages, textes et récompenses sont des réglages de
// départ à remplacer par le vrai scénario (Issue #184). Lancée par le menu / game.missions.start("premiers-pas").
export default {
  id: "premiers-pas",
  title: "Premiers pas",
  reward: { money: 150 }, // budget du didacticiel : 150 + 400 $ (mission 2) = de quoi acheter la première arme (500 $) à la mission 3
  steps: [
    {
      id: "scene",
      text: "Écoute Nadia",
      cutscene: true,
      objective: { type: "say", lines: [
        { speaker: "Nadia", text: "Bienvenue en ville. Avant tout, repère les environs : va jusqu'à la boutique de vêtements, à pied." },
        { speaker: "Nadia", text: "Je t'expliquerai la suite quand tu y seras." },
      ] },
    },
    { id: "boutique", text: "Rejoins la boutique de vêtements à pied", objective: { type: "goto", poi: { kind: "clothes-store", index: 0 }, radius: 8 } },
  ],
};
