# Sprint 03 — Backlog et suivi des issues

## Statut de publication

Préparation initiale du 4 novembre 2026. États GitHub relevés le 12 décembre 2026.

## Cinq issues demandées

| Issue                                                                            | Périmètre retenu                                    | État GitHub | Charge proposée |
| -------------------------------------------------------------------------------- | --------------------------------------------------- | ----------- | --------------- |
| [#29](https://github.com/Amine845/Processus-du-developpement-logiciel/issues/29) | Bibliothèque cohérente et recherche titre           | Fermée      | 3 points / 4 h  |
| [#71](https://github.com/Amine845/Processus-du-developpement-logiciel/issues/71) | Tags persistés des ingrédients                      | Fermée      | 3 points / 5 h  |
| [#27](https://github.com/Amine845/Processus-du-developpement-logiciel/issues/27) | Filtres ingrédients et tags                         | Fermée      | 5 points / 7 h  |
| [#72](https://github.com/Amine845/Processus-du-developpement-logiciel/issues/72) | Photo, extension partagée avec #51                  | Fermée      | 5 points / 8 h  |
| [#65](https://github.com/Amine845/Processus-du-developpement-logiciel/issues/65) | Préparation, portions et restitution nutritionnelle | Fermée      | 5 points / 8 h  |

Les titres initiaux de #29 et #65 ne correspondent plus clairement aux responsabilités des écrans. Le nouveau découpage évite que bibliothèque, filtres et fiche soient trois fois décrits comme une « page recette détaillée ».

## Tâches du parcours CIQUAL

| Référence locale | Besoin manquant                                    | Issue et état                                                                            | Dépendances                |
| ---------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------- |
| S3-T01           | Classification CIQUAL aliments/plats               | [#75](https://github.com/Amine845/Processus-du-developpement-logiciel/issues/75) fermée  | Pipeline d'import          |
| S3-T02           | Choix CIQUAL persisté, quantités, manuel et étapes | [#76](https://github.com/Amine845/Processus-du-developpement-logiciel/issues/76) fermée  | T01 pour filtre par défaut |
| S3-T03           | Calcul des macros, masses et couverture            | [#78](https://github.com/Amine845/Processus-du-developpement-logiciel/issues/78) fermée  | T02                        |
| S3-T04           | Vérification du parcours et review                 | [#77](https://github.com/Amine845/Processus-du-developpement-logiciel/issues/77) ouverte | Parcours sélectionné       |

## Issues voisines à coordonner

- **#74 — ingrédient utilisateur :** existe, description vide à la lecture. Conserver la responsabilité du CRUD manuel global ici. S3-T02 inclut seulement le mode manuel du formulaire nécessaire au parcours ; pas de doublon de modèle.
- **#51 — photo :** périmètre déjà stockage/compression/nom aléatoire/photo/OpenGraph. Réalisation commune avec #72 ; OpenGraph ne devient pas Done par l'upload seul.
- **#70 — page recette complète :** description vide. Peut servir de suivi de #65 et du matériel ; éviter un deuxième développement de fiche.
- **#33/#44/#69 :** fermées ; réutiliser les composants et imports disponibles. S3-T02 est une consolidation des lacunes observées sur Front, pas une réouverture automatique.
- **#73 — Sprint 3 :** parent existant des cinq issues demandées. [#73](https://github.com/Amine845/Processus-du-developpement-logiciel/issues/73).

## Reliquats explicites, à découper avant clôture des suivis larges

| Besoin original                         | Suivi actuel proposé      | Précondition et décision                                                                               |
| --------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------ |
| Gourmand/Rapide                         | #27 et suivi #73          | Tags propres aux recettes ; pas déductibles des tags d'ingrédients                                     |
| Recherche/filtre matériel               | #29/#27 et #31, suivi #73 | Matériel persisté et exposé ; règle de correspondance à définir                                        |
| Matériel sur fiche                      | #65/#70, suivi #73        | Extension estimée 3 points / 5 h ; migration, création, lecture et rendu                               |
| Allergènes et régimes                   | #27/#29, suivi #73        | Source dédiée, statut inconnu, règles séparant lait/lactose/régime ; aucune certification de ce sprint |
| Fibres/vitamines/minéraux               | #65/#70, suivi #73        | Couverture par constituant, unités et valeurs particulières ; pas inclus dans les quatre macros        |
| OpenGraph                               | #51                       | Métadonnées et routage à traiter séparément de #72                                                     |
| Édition avancée/administration manuelle | #74 et backlog produit    | Ne pas inclure implicitement dans S3-T02                                                               |

Ce tableau maintient la trace des exigences ; il ne crée pas de sous-issues distantes. Ne pas clore une issue large avant d'avoir fait accepter son découpage et créé/lié les reliquats nécessaires.

La [review](sprint-03-review.md) regroupe les vérifications restantes et les décisions de clôture.
