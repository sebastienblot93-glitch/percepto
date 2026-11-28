# Percepto

Le défi quotidien de perception : dix tests par jour, les mêmes pour tout le monde, en deux à trois minutes.
Chaque test est noté de 0 à 100 (total sur 1000), et la page Profil suit le sens de tes erreurs au fil des jours
(trop tôt ou trop tard, trop ou trop peu).

Le site tourne entièrement dans le navigateur : pas de serveur, pas de compte, aucune dépendance.
Les données restent dans le `localStorage` du joueur.

## Lancer en local

Les modules JavaScript ne se chargent pas en ouvrant `index.html` directement (protocole `file://`).
Il faut un petit serveur, depuis le dossier du projet :

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Organisation

```
index.html          page unique, navigation par #/...
css/style.css       tout le style
js/main.js          pages : accueil, défi, illimité, archive, entraînement, profil, résultats
js/engine.js        déroulé d'un test : consigne, réponse, révélation, verdict
js/daily.js         numéro du défi, tirage des 10 tests du jour (graine = date)
js/rng.js           hasard déterministe
js/score.js         courbe de score, titres, profil du jour
js/storage.js       sauvegarde locale, série, statistiques
js/share.js         texte de partage (carrés de couleur)
js/audio.js         sons générés (Web Audio) et effets sonores
js/fx.js            confettis
js/board.js         plateau canvas en coordonnées 0 à 1000 et outils de dessin
js/tests/           un fichier par test + index.js (le catalogue)
```

## Les 37 tests

| Famille | Tests |
| --- | --- |
| Ensemble | Compter, Proportion, Orientation moyenne, Battements |
| Espace et vision | Angle, Périphérie, La couleur, Le compas, Même surface, Le point d’équilibre, Le miroir, Lecture éclair |
| Temps | Tempo, Rythme vu, Durée remplie, Vitesse, Chrono caché |
| Physique intuitive | Collision, Remplissage, La lampe, L’ananas, Le billard, La chute |
| Son | Intervalle, Le métronome |
| Illusion | Cadre penché, Les rails, Le trait caché, Luminosité |
| Attention | Le changement, La foule |
| Réflexes | Réflexe, Le funambule |
| Mémoire | Les étoiles |
| Clavier | Au clavier (recopier une phrase) |
| Géographie | Où est-ce ? (carte de France), Habitants (les 42 communes de plus de 100 000 habitants, chiffres Insee 2023) |

Chaque jour, 10 tests sont tirés parmi ceux listés dans `js/config.js`, du plus facile au plus difficile.

## Choisir les jeux du défi du jour

Ouvre `js/config.js` : la liste `DAILY` contient les jeux qui peuvent tomber dans le défi quotidien.
Pour retirer un jeu du défi, ajoute `//` au début de sa ligne. Il reste jouable en Illimité, en Survie et en Entraînement.
Le même fichier règle le mode Survie (nombre de vies, score minimum).

## Modes de jeu

- **Défi du jour** : 10 jeux, les mêmes pour tout le monde.
- **Illimité** : 10 jeux tirés au hasard, autant de séries que tu veux.
- **Survie** : des jeux à la suite, de plus en plus durs ; un score sous 50 coûte une vie, 3 vies au départ.
- **Entraînement** : un jeu au choix, au niveau de ton choix.

## Ajouter un test

1. Créer `js/tests/montest.js` qui exporte un objet :

```js
export default {
  id: 'montest', name: 'Mon test', family: 'Espace', tagline: 'Une ligne pour la liste',
  brief: 'Consigne affichée avant Go.',
  tolerance: 10,                         // erreur qui donne 63/100
  format: (v) => `${v} px`,              // unité affichée
  labels: { neg: 'trop court', pos: 'trop long', personaNeg: 'Le …', personaPos: 'Le …' },
  generate(rng, level) { return { /* la vérité, tirée avec rng */ }; },
  async run(ctx, truth) { /* dessiner, attendre la réponse */ return answer; },
  error: (answer, truth) => answer - truth.value,   // erreur signée
  reveal(ctx, truth, answer) { /* dessiner la vérité et la réponse */ },
};
```

2. L'ajouter dans `js/tests/index.js`.

Attention : ajouter ou retirer un test change le tirage des défis passés.

## Mettre en ligne

**GitHub**

Créer un dépôt vide nommé `percepto` sur GitHub, puis depuis le dossier du projet :

```bash
git init
git add .
git commit -m "Percepto : première version"
git branch -M main
git remote add origin https://github.com/<ton-compte>/percepto.git
git push -u origin main
```

**Render** (site statique, gratuit)

1. Sur Render : New, puis Static Site, et connecter le dépôt GitHub.
2. Build Command : `echo "Aucune étape de build"`. Publish Directory : `.`
3. Ou bien New, puis Blueprint : Render lit directement `render.yaml`.

Chaque `git push` redéploie le site automatiquement.

## Plus tard

- Serveur pour la foule (histogramme des réponses) et le classement.
- Mode Seuil, jour des illusions, défi entre amis.
