// Le catalogue : ajouter un test = créer un fichier et l'ajouter ici.
import compter from './compter.js';
import proportion from './proportion.js';
import orientation from './orientation.js';
import angle from './angle.js';
import peripherie from './peripherie.js';
import tempo from './tempo.js';
import rythme from './rythme.js';
import duree from './duree.js';
import collision from './collision.js';
import remplissage from './remplissage.js';
import lampe from './lampe.js';
import notes from './notes.js';
import cadre from './cadre.js';
import rails from './rails.js';
import changement from './changement.js';
import ananas from './ananas.js';
import villes from './villes.js';
import couleur from './couleur.js';
import vitesse from './vitesse.js';
import chrono from './chrono.js';
import battements from './battements.js';
import billard from './billard.js';
import clavier from './clavier.js';

export const TESTS = [
  compter,
  proportion,
  orientation,
  angle,
  peripherie,
  tempo,
  rythme,
  duree,
  collision,
  remplissage,
  lampe,
  notes,
  cadre,
  rails,
  changement,
  ananas,
  villes,
  couleur,
  vitesse,
  chrono,
  battements,
  billard,
  clavier,
];

export const REG = Object.fromEntries(TESTS.map((t) => [t.id, t]));
