# AI library

Bibliothèque en ligne d'outils tech, design et agents IA, d'API et de routeurs, d'hébergements, d'offres gratuites et étudiantes, de skills et de lectures : https://oradixx.github.io/AI-library/

## Organisation

- 8 rayons (Agents, Modèles, API et offres, Héberger, Construire, Design, Skills, Lire et apprendre), définis dans `data/rayons.json`. Chaque rayon regroupe des sous-thèmes.
- Page d'accueil : 3 coups de cœur par rayon (`"coeur": true` dans les données).
- Fiche par outil : description, cas d'usage, offre, liens d'accès, outils du même sous-thème. Lien direct : `#outil=<slug>`, ou la page de partage `outil/<slug>/` (aperçu avec image sur X, Slack…).
- Comparaison de deux outils : depuis une fiche, « Comparer avec » propose les outils du même thème (ou du même rayon) et les aligne ligne par ligne. Lien direct : `#outil=<slug>&avec=<slug>`.
- Rayons en chapitres : un rayon s'ouvre sur son sommaire (un chapitre par thème, ses trois meilleurs titres, « Ouvrir le chapitre »). L'onglet « Tout » (`#rayon=…&theme=*`) garde la liste complète ; une recherche ou un filtre affiche directement les résultats.
- Les modèles et services non censurés ou abliterated sont regroupés dans un thème à part, « IA non censurée (abliterated) », avec le tag `non censuré` (et `18+` pour les contenus adultes).
- Ma pile : « Mettre de côté » dans une fiche range l'outil dans une pile gardée dans le navigateur (localStorage, rien n'est envoyé). La pile se partage par lien (`#pile=a,b,c`, ouvert en lecture avec « Tout ajouter à ma pile ») et se copie en Markdown.
- Recherche : les noms qui correspondent passent en tête (« Meilleurs résultats ») ; tirets et points valent des espaces ; un mot de 1 ou 2 lettres ne compte qu'en début de mot.
- Fiche d'un outil payant ou freemium : « Alternatives gratuites » du même thème. « Signaler une erreur » ouvre un formulaire GitHub pré-rempli.
- Les outils écartés sont masqués par défaut (« Plus de filtres »).

## Collecte

- Source principale : les signets X, du plus récent au plus ancien déjà traité.
- Quand un signet cite un article, ou cite un post qui mène à un article, on lit aussi l'article et on en tire les outils et références.
- Images : bannière pour les articles et lectures, image du site ou carte GitHub pour les outils, jamais pour les skills (sauf coups de cœur).
- Aucune information personnelle dans les fiches.

## Données

- `data/outils.json` : un objet par outil (`slug`, `nom`, `theme`, `url`, `tarif`, `statut`, `description`, `accroche`, `usage`, `offre`, `licence`, `tags`, `source`, `post`, `coeur`, `image_post`, `liens` : liens complémentaires `[{"label", "url"}]` affichés en boutons dans la fiche, `notes` : réglages et remarques de travail, jamais affichés, `offre_fin` : date `AAAA-MM-JJ` de fin d'une offre temporaire (promotion, crédits de concours) ; passé cette date, `offre` n'est plus affichée et le contrôle signale qu'il faut la retirer, `annuaire` : `true` quand la fiche est une liste, un annuaire ou un panorama qui renvoie vers d'autres outils, fournisseurs ou modèles plutôt qu'un outil en soi ; elle garde le thème de son sujet, porte l'étiquette « Annuaire », passe après les outils dans les listes et n'est jamais proposée en alternative à un outil, `famille` : slug du produit dont la fiche est une offre, une extension ou une déclinaison ; elle est alors rangée sous ce produit dans les listes et réapparaît quand la recherche la vise).
  Règle des tarifs : `Gratuit` seulement si tout est gratuit, sans plafond ni offre payante ; gratuit avec quota ou formule payante = `Freemium` ; coupon ou crédits ponctuels = `Crédits` ; période d'essai = `Essai` ; licence libre = `Open source` en plus.
- `data/alias.json` : anciens slugs de fiches fusionnées → fiche gardée (liens de partage et `#outil=` continuent de marcher).
- `data/alias-themes.json` : anciens noms de chapitres → nouveau chapitre ("" = sommaire du rayon), pour que les vieux liens `#theme=` restent valides.
- `data/en.json` : version anglaise (bouton FR | EN de l'en-tête, `?lang=en`, sinon langue du navigateur). Le français reste l'identifiant partout (thèmes, tarifs, hash) ; ce fichier ne contient que des libellés d'affichage : noms des rayons, chapitres et tags, et par fiche `nom` (s'il diffère), `accroche`, `description`, `offre`, `usage`, libellés des `liens`, plus `_src`, l'empreinte du français traduit. Chargé seulement en anglais ; tout manque retombe sur le français.
- `scripts/verifier_donnees.py` : contrôle du catalogue (thèmes, slugs, tarifs, adresses, alias), lancé en tête du workflow ; une erreur bloque la publication.
- `data/medias.json` : état des liens, images de partage et logos, produits par `scripts/enrich.py`.
- `data/liens-en-echec.txt` : liens qui ne répondaient pas lors de la dernière vérification.

Les cas d'usage et les accroches ont été rédigés avec une IA à partir des notes : à relire avant de s'y fier.

## Pour les agents IA

- `llms.txt` et `llms-full.txt` (une ligne par outil) : la bibliothèque lisible par un modèle.
- `skills/chercher-library/` : skill qui apprend à un agent à chercher dans la bibliothèque, à installer avec `npx skills add Oradixx/AI-library --skill chercher-library -g` ou en `.zip` depuis `agents.html` (lien « Naviguer avec un agent » en haut de l'accueil).

## Scripts

- `python3 scripts/enrich.py` : vérifie les liens, récupère images et logos (bibliothèque standard Python uniquement).
- `python3 scripts/pages.py` : régénère les pages de partage `outil/<slug>/`, `llms.txt`, `llms-full.txt` et le zip de la skill.
- `python3 scripts/traduction.py etat|exporter DOSSIER|fusionner DOSSIER` : liste les fiches non traduites ou périmées (leur français a changé), les exporte par lots, puis valide et fusionne les lots traduits (mêmes champs, mêmes chiffres, rien de vidé).
- La GitHub Action `verifier.yml` lance les deux le 1er de chaque mois et à chaque modification des données.

## Développement local

```sh
python3 -m http.server
# puis http://localhost:8000
```

Pas d'étape de build : `index.html`, `style.css` et `app.js` suffisent.
