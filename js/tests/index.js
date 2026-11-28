// Le catalogue : ajouter un test = créer un fichier et l'ajouter ici.
import compter from './compter.js';
import proportion from './proportion.js';
import orientation from './orientation.js';
import angle from './angle.js';
import tempo from './tempo.js';
import rythme from './rythme.js';
import duree from './duree.js';
import collision from './collision.js';
import remplissage from './remplissage.js';
import lampe from './lampe.js';
import cadre from './cadre.js';
import rails from './rails.js';
import changement from './changement.js';
import ananas from './ananas.js';
import couleur from './couleur.js';
import vitesse from './vitesse.js';
import chrono from './chrono.js';
import battements from './battements.js';
import clavier from './clavier.js';
import reflexe from './reflexe.js';
import funambule from './funambule.js';
import compas from './compas.js';
import surface from './surface.js';
import traitcache from './traitcache.js';
import etoiles from './etoiles.js';
import foule from './foule.js';
import centre from './centre.js';
import luminosite from './luminosite.js';
import carte from './carte.js';
import chute from './chute.js';
import lancer from './lancer.js';
import fleches from './fleches.js';
import satellites from './satellites.js';
import letT from './letT.js';
import miroir from './miroir.js';
import eclair from './eclair.js';

export const TESTS = [
  compter,
  proportion,
  orientation,
  angle,
  tempo,
  rythme,
  duree,
  collision,
  remplissage,
  lampe,
  cadre,
  rails,
  changement,
  ananas,
  couleur,
  vitesse,
  chrono,
  battements,
  clavier,
  reflexe,
  funambule,
  compas,
  surface,
  traitcache,
  etoiles,
  foule,
  centre,
  luminosite,
  carte,
  chute,
  lancer,
  fleches,
  satellites,
  letT,
  miroir,
  eclair,
];

export const REG = Object.fromEntries(TESTS.map((t) => [t.id, t]));
