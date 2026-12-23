// Scène PROVISOIRE (texte écrit par Di, à remplacer par une scène de Lana) : 20 s, deux travellings et deux plans.
export default {
  id: 'arrivee',
  plans: [
    { duree: 6, de: { pos: [8, 22, -28], vise: [0, 4, 10], fov: 60 }, a: { pos: [3, 10, -14], vise: [0, 2, 6], fov: 55 } },
    { duree: 5, de: { pos: [3.5, 1.7, 4], vise: [0, 1.05, 0], fov: 42 }, a: { pos: [1.5, 1.7, 3], vise: [0, 1.15, 0], fov: 38 } },
    { duree: 4, de: { pos: [-1, 2.1, -3], vise: [0.5, 1.6, 20], fov: 55 } },
    { duree: 5, de: { pos: [-3, 3, -5], vise: [0, 1.5, 6], fov: 55 }, a: { pos: [-6, 18, -18], vise: [0, 3, 15], fov: 62 } },
  ],
  sousTitres: [
    { t: 0.8, duree: 4.5, qui: 'Narrateur', texte: 'La montagne ne pose pas de questions. La ville, si.' },
    { t: 6.5, duree: 4, qui: 'Narrateur', texte: 'Un nouveau départ, sans un sou en poche.' },
    { t: 11.5, duree: 3.2, qui: 'Narrateur', texte: 'Il faut bien commencer quelque part.' },
    { t: 16, duree: 3.5, qui: 'Narrateur', texte: 'Autant commencer ici.' },
  ],
};
