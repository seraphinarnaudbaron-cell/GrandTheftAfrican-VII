// Répliques de la mission `premiers-pas` (Lana, #740). Format proposé en #87 : { speaker, text, duration }.
// Une variante par personnage actif ; les clés sont les identifiants actuels du code (renommage confié à Cleo, #611).
const ligne = (speaker, text, duration = 3.5) => ({ speaker, text, duration });
const nadia = (t, d) => ligne('Nadia', t, d);
const marc = (t, d) => ligne('Marc', t, d);
const yanis = (t, d) => ligne('Yanis', t, d);
const bruno = (t, d) => ligne('Bruno', t, d);

export default {
  michael: {
    depart: [nadia('Marc. On m’avait dit que tu avais raccroché.'), marc('J’ai raccroché. Je fais juste un tour.'), nadia('Alors fais-le jusqu’à la boutique. À pied.')],
    arrivee: [marc('J’y suis. Ne me dis pas que c’est pour un costume.')],
  },
  franklin: {
    depart: [nadia('Tu veux du travail ? Commence par connaître le quartier.'), yanis('Je le connais au volant.'), nadia('Découvre-le à pied. La boutique, maintenant.')],
    arrivee: [yanis('Devant la boutique. C’était ça, le grand test ?')],
  },
  trevor: {
    depart: [nadia('Bruno, aujourd’hui, personne ne crie et rien ne brûle.', 4), bruno('Tu me vexes avant même que j’aie commencé.'), nadia('La boutique de vêtements. Marche.', 2.5)],
    arrivee: [bruno('J’y suis. Personne n’a crié. Pas même moi.')],
  },
};
