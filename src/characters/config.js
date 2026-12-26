// Constantes du module personnages (Paco). Unités : mètres, radians, secondes.
// Repère de Boris et de Dante : devant = +Z dans le modèle, `heading` autour de Y, position = pieds.

export const CONFIG = {
  refHeight: 1.84, // taille du modèle de référence (m), base du paramètre `height`
  // Proportions d'un adulte de 1,8 m, cohérentes avec la capsule du joueur (Cleo : height 1.8)
  body: { thigh: 0.43, shin: 0.43, torso: 0.52, neck: 0.06, foot: 0.07, head: 0.22, upperArm: 0.30, foreArm: 0.28, shoulderHalf: 0.21, hipHalf: 0.10 },
  // Fréquence de pas = vitesse / longueur de foulée (m par cycle complet)
  gait: { strideWalk: 0.548, strideRun: 1.105, strideSprint: 1.412, strideCrouch: 1.5, minRate: 0.0 },
  // Lissage des articulations : plus grand = plus rapide (1/s)
  blendRate: 14,
  // Seuils de vitesse (m/s) pour choisir marche / course quand l'état est inconnu
  speeds: { walk: 0.3, run: 4.0, sprint: 6.5 },
  // Couleurs par défaut (hex)
  colors: { skin: 0xd9a77e, shirt: 0x3a7bd5, pants: 0x2b2f3a, shoes: 0x1b1b1b, hair: 0x2a1b12 },
  // Tenue du joueur par personnage actif (`game.state.activeCharacter`) : haut CLAIR (valeur de gris ~180–205) et bas
  // sombre, pour se détacher de l'asphalte en niveaux de gris (audit D5, constat A2 : l'ancien torse bleu 0x3a7bd5
  // avait la même valeur que la route) ; teintes différentes pour reconnaître le personnage au premier coup d'œil.
  outfits: {
    michael:  { skin: 0xe0b490, shirt: 0x9fc4ec, pants: 0x2b2f3a, shoes: 0x1b1b1b, hair: 0x8a8a90 }, // chemise bleu clair, cheveux gris
    franklin: { skin: 0x8d5a3b, shirt: 0xf4a640, pants: 0x1f2430, shoes: 0xe8e8e8, hair: 0x15100d }, // t-shirt ambre, baskets blanches
    trevor:   { skin: 0xe6b89a, shirt: 0xd8cfa0, pants: 0x4a3f33, shoes: 0x2a2018, hair: 0x3a2f24 }, // kaki clair, pantalon brun
  },
  // Palette de piétons (utilisée par createPed quand aucune couleur n'est donnée)
  pedShirts: [0xc0392b, 0x27ae60, 0xf1c40f, 0x8e44ad, 0xe67e22, 0x16a085, 0xecf0f1, 0x34495e],
};
