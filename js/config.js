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
  'tempo', // Tempo
  'rythme', // Rythme vu
  'duree', // Durée remplie
  'collision', // Collision
  'remplissage', // Remplissage
  'lampe', // La lampe
  'cadre', // Cadre penché
  'rails', // Les rails
  'changement', // Le changement
  'ananas', // L’ananas
  'couleur', // La couleur
  'vitesse', // Vitesse
  'chrono', // Chrono caché
  'battements', // Battements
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
  'chute', // La chute
  'lancer', // Le lancer
  'miroir', // Le miroir
  'eclair', // Lecture éclair
  'fleches', // Les flèches
  'satellites', // Les satellites
  'letT', // Le T renversé
];

// DIMANCHE DES ILLUSIONS : le dimanche, le défi ne pioche que dans cette liste
// (complétée par la liste DAILY s'il y a moins de 10 jeux).
export const ILLUSIONS = [
  'cadre', // Cadre penché
  'rails', // Les rails (Ponzo)
  'luminosite', // Luminosité (contraste simultané)
  'traitcache', // Le trait caché (Poggendorff)
  'fleches', // Les flèches (Müller-Lyer)
  'satellites', // Les satellites (Ebbinghaus)
  'letT', // Le T renversé (verticale-horizontale)
  'remplissage', // Remplissage (forme trompeuse)
  'duree', // Durée remplie
  'changement', // Le changement (cécité au changement)
];

// MODE SURVIE : nombre de vies, et score en dessous duquel on perd une vie.
export const SURVIE_VIES = 3;
export const SURVIE_SEUIL = 50;

// SERVEUR (foule et classement). Laisser vide pour jouer sans serveur.
export const API = 'https://percepto-api.onrender.com';

// CALIBRAGE AUTOMATIQUE des notes d'après les vraies réponses (voir js/calib.js).
// En pause tant qu'il y a peu de joueurs : les écarts sont collectés, mais les tolérances restent celles des fichiers.
export const CALIBRAGE_AUTO = false;
