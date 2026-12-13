// Liste des missions du jeu : une ligne par fichier de données (un fichier par mission).
import essai from "./essai.js";
import hopital from "./hopital.js";
import chasse from "./chasse.js";
import briefing from "./briefing.js";
// Didacticiel provisoire en 6 missions (Issue #184) : se débloquent dans l'ordre (requires).
import premiersPas from "./premiers-pas.js";
import auVolant from "./au-volant.js";
import equipement from "./equipement.js";
import premierCoup from "./premier-coup.js";
import surLesTalons from "./sur-les-talons.js";
import petitBraquage from "./petit-braquage.js";

export const MISSIONS = [essai, hopital, chasse, briefing, premiersPas, auVolant, equipement, premierCoup, surLesTalons, petitBraquage];
