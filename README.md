# AI library

Bibliothèque en ligne d'outils tech, design et agents IA, d'API et de routeurs, d'hébergements, d'offres gratuites et étudiantes, de skills et de lectures : https://oradixx.github.io/AI-library/

## Organisation

- 8 rayons (Agents, Modèles, API et offres, Héberger, Construire, Design, Skills, Lire et apprendre), définis dans `data/rayons.json`. Chaque rayon regroupe des sous-thèmes.
- Page d'accueil : 3 coups de cœur par rayon (`"coeur": true` dans les données).
- Fiche par outil : description, cas d'usage, offre, liens d'accès, outils du même sous-thème. Lien direct : `#outil=<slug>`, ou la page de partage `outil/<slug>/` (aperçu avec image sur X, Slack…).
- Comparaison de deux outils : depuis une fiche, « Comparer avec » propose les outils du même thème (ou du même rayon) et les aligne ligne par ligne. Lien direct : `#outil=<slug>&avec=<slug>`.
- Rayons en chapitres : un rayon s'ouvre sur son sommaire (un chapitre par thème, ses trois meilleurs titres, « Ouvrir le chapitre »). L'onglet « Tout » (`#rayon=…&theme=*`) garde la liste complète ; une recherche ou un filtre affiche directement les résultats.
- Les modèles et services non censurés ou abliterated sont regroupés dans le thème « Modèles sans censure (abliterated) », avec le tag `non censuré` (et `18+` pour les contenus adultes).
- « Mettre de côté » dans une fiche ajoute l’outil à « Ma pile », conservée dans ce navigateur. La recherche et les filtres s’appliquent aux fiches de la pile, présentées par défaut dans l’ordre d’ajout. Le lien de partage (`#pile=a,b,c`), la copie en Markdown et « Tout ajouter à ma pile » portent toujours sur la pile entière, même si un filtre masque certaines fiches.
- Recherche : les noms qui correspondent passent en tête (« Meilleurs résultats ») ; tirets et points valent des espaces ; un mot de 1 ou 2 lettres ne compte qu'en début de mot.
- Une fiche payante ou freemium distingue les alternatives gratuites des offres sous conditions dans le même thème. « Signaler une erreur » ouvre un formulaire GitHub pré-rempli.
- Les outils écartés sont masqués par défaut (« Plus de filtres »). Une pile conserve toutes les fiches qui y ont été ajoutées, même celles écartées depuis.
- Intégrations pour agents : un outil qui fournit aussi une skill, un serveur MCP ou un plugin (Claude Code, Codex, Hermes…)
  l'affiche dans sa ligne (« MCP · Skill ») et dans sa fiche ; la recherche « mcp », « skill » ou « plugin » le retrouve.
- Annuaires : une fiche qui renvoie vers d'autres outils (liste, annuaire, panorama) porte l'étiquette « Annuaire », reste dans le thème de son sujet, passe après les outils et n'est jamais proposée en alternative à un outil.

## Ajouter des fiches

Une seule commande, qui écrit le français et l'anglais ensemble et refuse d'écrire tant qu'il manque quelque chose :

```sh
python3 scripts/ajouter.py lot.json --nouveau-lot --essai   # contrôle seulement
python3 scripts/ajouter.py lot.json --nouveau-lot           # écrit data/outils.json et data/en.json, régénère les pages, vérifie
```

`lot.json` est une liste de fiches : les champs français, un bloc `"en"` (accroche, description, offre, usage, libellés
des liens, et `nom` seulement s'il change en anglais) et `"tags_en"` pour un tag jamais vu. `{"maj": "<slug>", …}` met à
jour une fiche existante. Le format complet est en tête de `scripts/ajouter.py`. Avant d'écrire, le script vérifie :

1. **Les deux langues** : le bloc anglais est obligatoire, avec les mêmes listes et les mêmes chiffres que le français.
2. **Le bon endroit** : thème existant (il propose le plus proche en cas de faute), tarifs connus, statut connu.
3. **Les tags** : 1 à 6, ramenés à leur forme habituelle (`agents` → `agent`) ; un tag nouveau demande sa traduction.
4. **Les doublons** : même adresse ou même nom qu'une fiche existante → il propose de compléter l'existante (`maj`).
5. **La fiche parente** : si un produit du même site ou du même nom existe, il faut trancher : `"famille": "<slug>"`
   pour une offre, une extension ou une déclinaison de ce produit, sinon `"famille": null`.
6. **Annuaire ou outil** : si le texte parle de liste ou d'annuaire, il faut trancher : `"annuaire": true` ou `false`.
7. **Les intégrations pour agents** : si le texte parle de MCP, de skill ou de plugin, il faut dire ce que l'outil fournit
   pour se brancher à un agent : `"integrations": ["skill", "mcp", "plugin"]` (une partie suffit), ou `[]`. Inutile pour une
   fiche qui est elle-même une skill ou un serveur MCP (rayon Skills, thème des connecteurs MCP).
8. **Les offres datées** : une offre « jusqu'au … » sans `offre_fin` est signalée.

Le lot (« Nouveautés » montre le plus grand) se choisit à chaque fois : `--nouveau-lot` pour un nouvel import (les signets du jour), `--lot N` pour compléter le lot en cours (un site ajouté à la demande). Une mise à jour seule (`maj`) n'en demande pas. Le contrôle (`verifier_donnees.py`) refuse aussi une fiche sans version anglaise, même ajoutée à la main.

## Collecte

- Source principale : les signets X, du plus récent au plus ancien déjà traité.
- Quand un signet cite un article, ou cite un post qui mène à un article, on lit aussi l'article et on en tire les outils et références.
- Images : bannière pour les articles et lectures, image du site ou carte GitHub pour les outils, jamais pour les skills (sauf coups de cœur).
- Aucune information personnelle dans les fiches.

## Données

- `data/outils.json` : un objet par outil (`slug`, `nom`, `theme`, `url`, `tarif`, `statut`, `description`, `accroche`, `usage`, `offre`, `licence`, `tags`, `source`, `post`, `coeur`, `image_post`, `liens` : liens complémentaires `[{"label", "url"}]` affichés en boutons dans la fiche, `notes` : réglages et remarques de travail, jamais affichés, `offre_fin` : date `AAAA-MM-JJ` de fin d'une offre temporaire (promotion, crédits de concours), jour inclus en UTC, `annuaire` : `true` quand la fiche est une liste, un annuaire ou un panorama qui renvoie vers d'autres outils, fournisseurs ou modèles plutôt qu'un outil en soi ; elle garde le thème de son sujet, porte l'étiquette « Annuaire », passe après les outils dans les listes et n'est jamais proposée en alternative à un outil, `integrations` : liste parmi `skill`, `mcp`, `plugin` : ce que l'outil fournit pour se brancher à un agent IA en plus de son produit principal (les liens d'installation vont dans `liens`), `famille` : slug du produit dont la fiche est une offre, une extension ou une déclinaison ; elle est alors rangée sous ce produit dans les listes et réapparaît quand la recherche la vise).
  Règle des tarifs : `Gratuit` seulement si tout est gratuit, sans plafond ni offre payante ; gratuit avec quota ou formule payante = `Freemium` ; coupon ou crédits ponctuels = `Crédits` ; période d'essai = `Essai` ; licence libre = `Open source` en plus.
  Le filtre « Crédits ou essai » conserve les deux libellés sur les fiches. Une licence seule donne « Tarif à vérifier ».
  Après l’échéance, le catalogue retire la promotion au chargement. En l’absence de tarif permanent connu, la fiche indique « Offre à revérifier ». Le champ facultatif `tarif_apres` donne les tarifs connus après échéance. Les pages de partage et l’index statique reflètent la date de leur dernière génération. Vérifier les prix et les textes dans les deux langues avant de retirer ou renouveler une date.
- `data/alias.json` : anciens slugs de fiches fusionnées → fiche gardée (liens de partage et `#outil=` continuent de marcher).
- `data/alias-themes.json` : anciens noms de chapitres → nouveau chapitre ("" = sommaire du rayon), pour que les vieux liens `#theme=` restent valides.
- `data/en.json` : version anglaise (bouton FR | EN de l'en-tête, `?lang=en`, sinon langue du navigateur). Le français reste l'identifiant partout (thèmes, tarifs, hash) ; ce fichier ne contient que des libellés d'affichage : noms des rayons, chapitres et tags, et par fiche `nom` (s'il diffère), `accroche`, `description`, `offre`, `usage`, libellés des `liens`, plus `_src`, l'empreinte du français traduit. Chargé seulement en anglais ; tout manque retombe sur le français.
- `scripts/verifier_donnees.py` : contrôle du catalogue (thèmes, slugs, tarifs, adresses, alias), lancé en tête du workflow ; une erreur bloque la publication.
- `data/medias.json` : état des liens, images de partage et logos, produits par `scripts/enrich.py`.
- `data/liens-en-echec.txt` : liens qui ne répondaient pas lors de la dernière vérification.

Les cas d'usage et les accroches ont été rédigés avec une IA à partir des notes : à relire avant de s'y fier.

## Pour les agents IA

- `llms.txt` et `llms-full.txt` (une ligne par outil) : la bibliothèque lisible par un modèle.
- `skills/search-ai-library/` : skill qui apprend à un agent à chercher dans la bibliothèque, à installer avec `npx skills add Oradixx/AI-library --skill search-ai-library -g` ou en `.zip` depuis `agents.html` (lien « Naviguer avec un agent » en haut de l'accueil).

## Scripts

- `python3 scripts/enrich.py` : vérifie les liens et récupère les images et logos. Les succès de moins de 14 jours sont réutilisés si l’URL et le besoin en médias restent identiques. Les échecs sont retentés à chaque passage. Utiliser `--jours N` pour ajuster la durée ou `--tout` pour ignorer le cache.
- `python3 scripts/ajouter.py lot.json --nouveau-lot | --lot N [--essai]` : ajoute ou met à jour des fiches en français et en anglais, avec tous les contrôles ci-dessus.
- `python3 scripts/pages.py` : met à jour les pages de partage `outil/<slug>/`, les redirections, les index, le sitemap et le zip de la skill. Les fichiers identiques ne sont pas réécrits.
- `python3 scripts/traduction.py etat|exporter DOSSIER|fusionner DOSSIER` : liste les fiches non traduites ou périmées (leur français a changé), les exporte par lots, puis valide et fusionne les lots traduits (mêmes champs, mêmes chiffres, rien de vidé).
- La GitHub Action `verifier.yml` régénère et teste les pages chaque jour pour retirer les promotions échues. Le contrôle des liens est intégral le 1er du mois et sur lancement manuel. Les envois Git qui déclenchent le workflow utilisent le cache. Les autres exécutions quotidiennes ne sollicitent aucun site externe.

## Développement local

```sh
python3 -m http.server
# puis http://localhost:8000
```

Le site fonctionne sans étape de build.

### Maintenir les deux éditions

- `index.html` et `style.css` servent l’accueil par défaut. La clé ouvre `reserve.html`, qui charge seule `reserve/style.css`, `reserve/meuble.js` et `logo.js`. Le meuble reprend celui de `e5a55d0` décrit dans `DESIGN.md`. Les motifs et les textures sont locaux. La fonte du logo est Alfa Slab One Latin 400 (Fontsource, licence OFL dans `reserve/`).
- Modifier les recherches, tarifs, listes, fiches, comparaisons et partages dans `app.js`, commun aux deux pages. Conserver les mêmes identifiants pour les contrôles des filtres. Les deux éditions lisent les mêmes fichiers de `data/` et les mêmes clés locales `lang` et `ai-library-pile`.
- Les liens de passage reprennent la langue éventuelle et le fragment courant. Pour tout nouveau filtre, compléter `readHash` et `hashFor`, puis tester un aller-retour via la clé et via l’historique. Une fiche partagée depuis La Réserve utilise `reserve.html#outil=…`. L’accueil par défaut garde les pages `outil/…/`.

### Vérifier les parcours

- Après génération des pages, lancer `node --test tests/offres.mjs` pour contrôler les tarifs, les échéances et les données structurées.
- Sur chacune des deux pages chargées, sans fiche ouverte, exécuter `await import("./tests/pile.js").then(m => m.verifier())` dans la console du navigateur. Le test vérifie les actions, le filtrage des piles et la navigation. Rejouer à 720 et 721 px en français et en anglais.
- Dans les mêmes conditions, lancer `await import("./tests/comparaison.js").then(m => m.verifier())` pour contrôler la recherche et la comparaison.
