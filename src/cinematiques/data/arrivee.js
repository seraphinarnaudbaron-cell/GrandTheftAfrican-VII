// Scène PROVISOIRE (texte écrit par Di, à remplacer par une scène de Lana) : 20 s, deux travellings et deux plans.
export default {
  id: 'arrivee',
  plans: [
    { duree: 6, de: { pos: [8, 22, -28], vise: [0, 0, 10], fov: 60 }, a: { pos: [3, 10, -14], vise: [0, -0.5, 6], fov: 55 } },
    { duree: 5, de: { pos: [3.8, 1.7, 4.6], vise: [0, 0.55, 0], fov: 44 }, a: { pos: [1.8, 1.7, 4], vise: [0, 0.6, 0], fov: 42 } },
    { duree: 4, de: { pos: [-1.2, 1.9, -4.4], vise: [1.5, -1.9, 13.5], fov: 55 } },
    { duree: 5, de: { pos: [-3, 3, -5], vise: [0, -1, 6], fov: 55 }, a: { pos: [-6, 18, -18], vise: [0, -4, 15], fov: 62 } },
  ],
  sousTitres: [
    { t: 0.8, duree: 4.5, qui: 'Narrateur', texte: 'La montagne ne pose pas de questions. La ville, si.' },
    { t: 6.5, duree: 4, qui: 'Narrateur', texte: 'Un nouveau départ, sans un sou en poche.' },
    { t: 11.5, duree: 3.2, qui: 'Narrateur', texte: 'Il faut bien commencer quelque part.' },
    { t: 16, duree: 3.5, qui: 'Narrateur', texte: 'Autant commencer ici.' },
  ],
};
