# Percepto

Le défi quotidien de perception : dix tests par jour, les mêmes pour tout le monde, en deux à trois minutes.
Chaque partie mesure trois choses :

- **Précision** : l'écart entre ta réponse et la vérité, de 0 à 100 par test (total sur 1000).
- **Lucidité** : après chaque réponse, tu paries sur ta marge d'erreur (± une demi, une ou deux tolérances).
- **Biais** : le sens de tes erreurs, suivi dans le temps sur la page Profil.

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
js/engine.js        déroulé d'un test : consigne, réponse, pari, révélation, verdict
js/daily.js         numéro du défi, tirage des 10 tests du jour (graine = date)
js/rng.js           hasard déterministe
js/score.js         score en cloche, marges du pari, titres, profil du jour
js/storage.js       sauvegarde locale, série, statistiques
js/share.js         texte de partage (carrés de couleur)
js/audio.js         sons générés (Web Audio)
js/board.js         plateau canvas en coordonnées 0 à 1000 et outils de dessin
js/tests/           un fichier par test + index.js (le catalogue)
```

## Les 15 tests

| Famille | Tests |
| --- | --- |
| Ensemble | Compter, Proportion, Orientation moyenne |
| Espace et vision | Angle, Périphérie |
| Temps | Tempo, Rythme vu, Durée remplie |
| Physique intuitive | Collision, Remplissage, La lampe |
| Son | Intervalle |
| Illusion | Cadre penché, Les rails |
| Attention | Le changement |

Chaque jour, 10 tests sont tirés parmi les 15, du plus facile au plus difficile.

## Ajouter un test

1. Créer `js/tests/montest.js` qui exporte un objet :

```js
export default {
  id: 'montest', name: 'Mon test', family: 'Espace', tagline: 'Une ligne pour la liste',
  brief: 'Consigne affichée avant Go.',
  tolerance: 10,                         // erreur qui donne 61/100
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
