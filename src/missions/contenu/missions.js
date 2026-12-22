// Ava : cinq missions jouables (Issue #419). DONNÉES SEULEMENT, au format de src/missions/engine.js (Mona). Noms et textes originaux, provisoires.
// Les lieux sont des `poi` de la ville ({ kind, index }) ; le déclencheur aussi (résolu par index.js). Personnages adultes.
const say = (speaker, ...textes) => ({ type: 'say', lines: textes.map((text) => ({ speaker, text })) });
const poi = (kind, index = 0) => ({ kind, index });
const aller = (kind, index, radius = 8) => ({ type: 'goto', poi: poi(kind, index), radius });
const livrer = (kind, index, radius = 12) => ({ type: 'deliver', poi: poi(kind, index), radius });

export default [
  {
    id: 'ava-livraison', title: 'Livraison express', category: 'side',
    trigger: { poi: poi('garage-mods', 0), radius: 3 }, reward: { money: 600 },
    medals: { gold: [{ id: 'temps', type: 'time', seconds: 240, failureDisables: true }] },
    steps: [
      { id: 'brief', text: 'Écoute Samir', cutscene: true, objective: say('Samir', 'Une pièce moteur attend à l\'autre atelier. Trouve une voiture et ne traîne pas.') },
      { id: 'voiture', text: 'Prends un véhicule', objective: { type: 'inVehicle' } },
      { id: 'piece', text: 'Récupère la pièce à l\'autre atelier', objective: livrer('garage-mods', 1), timeLimit: 240, checkpoint: true },
      { id: 'retour', text: 'Rapporte la pièce à Samir', objective: livrer('garage-mods', 0), timeLimit: 240 },
    ],
  },
  {
    id: 'ava-tournee', title: 'La tournée de Camille', category: 'side',
    trigger: { poi: poi('barber', 0), radius: 3 }, reward: { money: 450 }, timeLimit: 600,
    steps: [
      { id: 'brief', text: 'Écoute Camille', objective: say('Camille', 'Trois colis, trois boutiques. Tu as dix minutes.') },
      { id: 'mode', text: 'Livre la boutique de vêtements', objective: livrer('clothes-store', 0), checkpoint: true },
      { id: 'coiffeur', text: 'Livre le second salon de coiffure', objective: livrer('barber', 1), checkpoint: true },
      { id: 'armurerie', text: 'Livre l\'armurerie', objective: livrer('ammunation', 0) },
    ],
  },
  {
    id: 'ava-ordonnance', title: 'L\'ordonnance oubliée', category: 'side',
    trigger: { poi: poi('clothes-store', 1), radius: 3 }, reward: { money: 250 },
    steps: [
      { id: 'brief', text: 'Écoute Inès', objective: say('Inès', 'J\'ai oublié mon ordonnance à l\'hôpital. Tu peux y passer pour moi ?') },
      { id: 'hopital', text: 'Va à l\'hôpital', objective: aller('hospital', 0), timeLimit: 420 },
      { id: 'accueil', text: 'Attends à l\'accueil', objective: { type: 'wait', seconds: 5 }, checkpoint: true },
      { id: 'retour', text: 'Rapporte l\'ordonnance à Inès', objective: aller('clothes-store', 1), timeLimit: 420 },
    ],
  },
  {
    id: 'ava-diversion', title: 'Diversion', category: 'main',
    trigger: { poi: poi('ammunation', 1), radius: 3 }, reward: { money: 800 }, clearWanted: true,
    steps: [
      { id: 'brief', text: 'Écoute Victor', cutscene: true, objective: say('Victor', 'Il me faut les patrouilles loin du port. Attire leur attention, puis disparais.') },
      { id: 'alerte', text: 'Fais-toi rechercher (2 étoiles)', objective: { type: 'wanted', goal: 'reach', stars: 2 }, timeLimit: 240, checkpoint: true },
      { id: 'fuite', text: 'Sème la police', objective: { type: 'wanted', goal: 'lost' }, timeLimit: 300 },
      { id: 'rapport', text: 'Rejoins Victor à l\'armurerie', objective: aller('ammunation', 1) },
    ],
  },
  {
    id: 'ava-visite', title: 'Visite guidée', category: 'side',
    trigger: { poi: poi('real-estate', 0), radius: 3 }, reward: { money: 350 },
    steps: [
      { id: 'brief', text: 'Écoute Morel', objective: say('Morel', 'Un client attend à notre seconde agence. Allez-y en voiture, et gardez-la jusqu\'au bout.') },
      { id: 'agence', text: 'Arrive en véhicule à la seconde agence', objective: { type: 'all', of: [{ type: 'inVehicle' }, aller('real-estate', 1, 14)] }, timeLimit: 300 },
      { id: 'attente', text: 'Attends le client', objective: { type: 'wait', seconds: 8 }, checkpoint: true },
      { id: 'garer', text: 'Descends du véhicule', objective: { type: 'notInVehicle' }, timeLimit: 120 },
    ],
  },
];
