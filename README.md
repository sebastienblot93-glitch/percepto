# Percepto

Le défi quotidien de perception : dix tests par jour, les mêmes pour tout le monde, en deux à trois minutes.
Chaque test est noté de 0 à 100 (total sur 1000), et la page Profil suit le sens de tes erreurs au fil des jours
(trop tôt ou trop tard, trop ou trop peu).

Le jeu tourne dans le navigateur, sans compte ni dépendance : le profil reste dans le `localStorage` du joueur.
Un petit serveur facultatif (`server/`, stockage Upstash Redis) ajoute les réponses des autres joueurs
et le classement du jour. Sans lui, tout le reste fonctionne.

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
js/daily.js         numéro du défi, dates
js/sets.js          tirage des 10 tests du jour (graine = date), dimanche des illusions
js/api.js           appels au serveur (autres joueurs, classement)
js/crowd.js         histogramme des réponses des autres joueurs
js/defi.js          défi entre amis (tout tient dans le lien)
js/rng.js           hasard déterministe
js/score.js         courbe de score, titres, profil du jour
js/storage.js       sauvegarde locale, série, statistiques
js/share.js         texte de partage (carrés de couleur)
js/audio.js         sons générés (Web Audio) et effets sonores
js/fx.js            confettis
js/board.js         plateau canvas en coordonnées 0 à 1000 et outils de dessin
js/tests/           un fichier par test + index.js (le catalogue)
server/server.js    serveur Node sans dépendance (Upstash Redis via son API REST)
```

## Les 36 tests

| Famille | Tests |
| --- | --- |
| Ensemble | Compter, Proportion, Orientation moyenne, Battements |
| Espace et vision | Angle, La couleur, Le compas, Même surface, Le point d’équilibre, Le miroir, Lecture éclair |
| Temps | Tempo, Rythme vu, Durée remplie, Vitesse, Chrono caché |
| Physique intuitive | Collision, Remplissage, La lampe, L’ananas, La chute, Le lancer |
| Illusion | Cadre penché, Les rails, Le trait caché, Luminosité, Les flèches, Les satellites, Le T renversé |
| Attention | Le changement, La foule |
| Réflexes | Réflexe, Le funambule |
| Mémoire | Les étoiles |
| Clavier | Au clavier (recopier une phrase) |
| Géographie | Où est-ce ? (carte de France) |

Chaque jour, 10 tests sont tirés parmi ceux listés dans `js/config.js`, du plus facile au plus difficile.

## Choisir les jeux du défi du jour

Ouvre `js/config.js` : la liste `DAILY` contient les jeux qui peuvent tomber dans le défi quotidien.
Pour retirer un jeu du défi, ajoute `//` au début de sa ligne. Il reste jouable en Illimité, en Survie et en Entraînement.
La liste `ILLUSIONS` donne les jeux du **dimanche des illusions** (le dimanche, le défi ne pioche que là).
Le même fichier règle le mode Survie (nombre de vies, score minimum) et l'adresse du serveur (`API`).

## Modes de jeu

- **Défi du jour** : 10 jeux, les mêmes pour tout le monde.
- **Illimité** : 10 jeux tirés au hasard, autant de séries que tu veux.
- **Survie** : des jeux à la suite, de plus en plus durs ; un score sous 50 coûte une vie, 3 vies au départ.
- **Entraînement** : un jeu au choix, au niveau de ton choix.
- **Mode Seuil** (depuis Entraînement) : 8 essais sur un jeu ; la difficulté monte après une réussite (70 ou plus)
  et baisse après un échec (moins de 50). Résultat : un niveau sur 10 et une précision typique (écart médian).
- **Dimanche des illusions** : le défi du dimanche n'utilise que des jeux à illusion.
- **Multijoueur** (avec serveur) : de 2 à 8 joueurs. Un joueur crée une salle et donne son code
  de 4 caractères (ou le lien) ; il lance la partie quand tout le monde est là. Tous jouent les mêmes
  10 jeux en même temps. Après chaque jeu : classement du jeu et réponse de chacun sur le plateau, puis on
  passe au suivant ensemble (un joueur trop lent peut être laissé de côté après 12 secondes d'attente).
  À la fin : classement de la manche ; l'hôte peut relancer une manche (retour en salle d'attente).
  Un panneau à droite (un tiroir sur téléphone) montre en direct le classement de la manche,
  le bilan des manches jouées (manches gagnées, total cumulé) et un chat pour tous les joueurs de la salle.
  Les salles vivent en mémoire du serveur (3 heures au plus) : une mise à jour du serveur coupe les parties en cours.
- **Défi entre amis** : à la fin d'un défi ou d'une série, « Défier un ami » crée un lien qui rejoue
  exactement les mêmes plateaux, puis compare les scores jeu par jeu.
- **Les autres joueurs** (avec serveur) : après chaque test du défi du jour, l'histogramme des réponses de tous
  les joueurs, leur écart moyen et ton rang. À la fin, le classement du jour (première partie seulement).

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

## Calibrage des notes

Score d'un jeu : `100 / (1 + (x / 1,1)^2,5)` avec x = écart / tolérance (`js/score.js`).
Repères : écart nul 100 (réservé à une réponse exacte, sinon 99 au plus), demi-tolérance 88,
trois quarts 72, une tolérance 56, deux tolérances 18.

Chaque tolérance est calée sur l'écart typique d'un joueur attentif, qui obtient ainsi environ 60 : les jeux où la réponse se lit facilement à l'écran (La lampe, Le lancer, L'ananas…) sont plus exigeants, ceux qui reposent sur une illusion forte ou une estimation à l'aveugle (Les flèches, Luminosité, Compter…) plus généreux.

**Calibrage automatique** (en pause : `CALIBRAGE_AUTO` dans `js/config.js`, à activer quand il y aura assez de joueurs) : chaque réponse, dans tous les modes, envoie
anonymement son écart. Une fois par jour, le serveur calcule l'écart médian de chaque jeu sur ses
2 000 dernières réponses, et le site recale la tolérance vers 1,07 × cet écart médian (le joueur typique
obtient alors environ 60). Avec peu de réponses, la tolérance reste proche de celle du fichier du jeu
(la mesure pèse autant qu'elle à partir de 12 réponses), et elle ne s'en éloigne jamais de plus d'un
facteur 2. Au clavier et Réflexe gardent leur barème fixé à la main.

Les tolérances du tableau ci-dessous sont les réglages de départ. Pour décaler durablement un jeu,
change `tolerance:` dans son fichier (plus grand = plus facile).

| Jeu | Tolérance |
|---|---|
| L’ananas | 4,5 % |
| Angle | 5,5 ° |
| Battements | 13 % |
| Cadre penché | 5 ° |
| Où est-ce ? | 65 km |
| Le point d’équilibre | 20 px |
| Le changement | 6000 ms (temps pour trouver) |
| Chrono caché | 5 % |
| La chute | 110 ms |
| Au clavier | 30 (80 mots/min sans faute = 100) |
| Collision | 110 ms |
| Le compas | 4,5 % |
| Compter | 21 % |
| La couleur | 10 unités |
| Durée remplie | 10 % |
| Lecture éclair | 1,54 erreur |
| Les étoiles | 50 px en moyenne |
| Les flèches | 12 % |
| La foule | 5000 ms (temps pour trouver) |
| Le funambule | 26 % hors zone |
| La lampe | 5,5 ° |
| Le lancer | 27 px |
| Le T renversé | 8 % |
| Luminosité | 8,5 points de luminosité |
| Le miroir | 32 px |
| Orientation moyenne | 7,5 ° |
| Proportion | 6,5 % |
| Les rails | 7,5 % |
| Réflexe | 160 ms au-delà de 150 ms (150 ms ou moins = 100) |
| Remplissage | 8 % du volume |
| Rythme vu | 75 ms |
| Les satellites | 6,5 % |
| Même surface | 11 % |
| Tempo | 45 ms |
| Le trait caché | 27 px |
| Vitesse | 11 (écart de vitesse en %, échelle logarithmique) |

**Serveur (autres joueurs et classement)**

Un service web Node sur Render (offre gratuite possible), qui stocke dans Upstash Redis.

1. Render : New, puis Web Service, sur ce dépôt. Runtime Node, Build Command `echo ok`,
   Start Command `node server/server.js`.
2. Variables d'environnement du service :
   - `UPSTASH_REDIS_REST_URL` et `UPSTASH_REDIS_REST_TOKEN` (page de ta base sur console.upstash.com, onglet REST API) ;
   - `ALLOWED_ORIGIN` = `https://percepto.onrender.com` (facultatif, limite les appels à ton site).
3. Mettre l'adresse du service dans `API` (`js/config.js`).

Le serveur gratuit de Render s'endort après 15 minutes sans visite et met environ une minute à se réveiller :
le site le réveille dès l'arrivée sur l'accueil, et affiche les autres joueurs dès qu'il répond.

Le serveur ne fait confiance qu'à moitié : il vérifie la date, que le jeu fait bien partie du défi du jour,
et ne garde que la première réponse de chaque joueur. Le code du jeu étant public, un tricheur déterminé
peut toujours envoyer de fausses réponses.

Pour tester en local avec un autre serveur : dans la console du navigateur,
`localStorage['percepto.api'] = 'http://localhost:8791'`.
