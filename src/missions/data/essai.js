// Mission d'essai (Mona) : sert à tester le moteur, pas une vraie mission de l'histoire.
// Lancée à la main : game.missions.start("essai"). Coordonnées provisoires (mètres, repère du monde), vérifiées hors bâtiment avec game.city (test « cibles fixes »).
export default {
  id: "essai",
  title: "Livraison d'essai",
  trigger: null,
  repeatable: true,
  timeLimit: 180,
  medals: { gold: { time: 45 } },
  reward: { money: 100 },
  steps: [
    { id: "point-a", text: "Rejoins le point A", objective: { type: "goto", x: 40, z: 0, radius: 6 }, checkpoint: true },
    { id: "signal", text: "Attends le signal", objective: { type: "wait", seconds: 3 } },
    { id: "point-b", text: "Rejoins le point B avant la fin du temps", objective: { type: "goto", x: 94, z: 40, radius: 6 }, timeLimit: 90 },
  ],
};
