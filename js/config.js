// Réglages du jeu.
//
// DÉFI DU JOUR : la liste des jeux qui peuvent tomber dans le défi quotidien.
// Pour sortir un jeu du défi, mets « // » devant sa ligne : il reste jouable
// en Illimité, en Survie et en Entraînement.
// Attention : modifier cette liste change aussi le tirage des défis passés (archive).
export const DAILY = [
  'compter', // Compter
  'proportion', // Proportion
  'orientation', // Orientation moyenne
  'angle', // Angle
  'peripherie', // Périphérie
  'tempo', // Tempo
  'rythme', // Rythme vu
  'duree', // Durée remplie
  'collision', // Collision
  'remplissage', // Remplissage
  'lampe', // La lampe
  'notes', // Intervalle
  'cadre', // Cadre penché
  'rails', // Les rails
  'changement', // Le changement
  'ananas', // L’ananas
  'villes', // Habitants
  'couleur', // La couleur
  'vitesse', // Vitesse
  'chrono', // Chrono caché
  'battements', // Battements
  'billard', // Le billard
  'clavier', // Au clavier
  'reflexe', // Réflexe
  'funambule', // Le funambule
  'compas', // Le compas
  'surface', // Même surface
  'traitcache', // Le trait caché
  'etoiles', // Les étoiles
  'foule', // La foule
  'centre', // Le point d’équilibre
  'luminosite', // Luminosité
  'carte', // Où est-ce ?
  'metronome', // Le métronome
  'chute', // La chute
  'miroir', // Le miroir
  'eclair', // Lecture éclair
];

// MODE SURVIE : nombre de vies, et score en dessous duquel on perd une vie.
export const SURVIE_VIES = 3;
export const SURVIE_SEUIL = 50;
