# Calcul automatique des régimes végétarien et végan

Le profil alimentaire d'une recette est calculé côté serveur à partir des
aliments CIQUAL associés à ses lignes d'ingrédients. Le moteur ne lit pas les
tables `Tag` ou `IngredientTag` et ne crée aucune association de tag.

## Fichiers

- `src/server/application/recipe-diet.ts` : classification d'un aliment CIQUAL
  et agrégation des résultats d'une recette.
- `src/shared/types/recipe-diet.types.ts` : contrat partagé des statuts.
- `src/server/infrastructure/prisma-recipe-repository.ts` : récupération des
  codes CIQUAL et calcul lors des lectures de recettes.
- `src/shared/types/recipe.types.ts` : exposition du résultat dans les DTO.
- `src/client/pages/RecipeDetailPage.tsx` et `RecipeListPage.tsx` : affichage.
- `tests/unit/recipe-diet-check.mjs` : tests unitaires du moteur.

## Statuts

Chaque régime possède trois états :

- `yes` : compatible selon les règles de groupe CIQUAL.
- `no` : présence d'une famille explicitement incompatible.
- `unknown` : groupe mixte, aliment non classé, ingrédient manuel sans code
  CIQUAL ou information insuffisante.

Une recette est `no` si au moins un ingrédient est `no`. Sinon, elle est
`unknown` si au moins un ingrédient est `unknown`. Elle est `yes` uniquement
si tous ses ingrédients sont `yes`. Une recette sans ingrédient est `unknown`.

## Règles principales actuelles

- Viandes, charcuteries, poissons, mollusques et crustacés : non végétariens
  et non végans.
- Œufs : végétariens, non végans.
- Produits laitiers et beurre : végétariens, non végans.
- Alternatives végétales aux charcuteries/fromages et desserts végétaux :
  végétariens et végans lorsque le sous-groupe CIQUAL le confirme.
- Miel, gelée royale et propolis repérés dans le libellé : végétariens,
  non végans.
- Plats CIQUAL explicitement classés comme plats de viande ou de poisson :
  non végétariens et non végans.
- Plats composés sans sous-groupe suffisamment précis : statut inconnu.
- Les codes d'omelettes CIQUAL sont traités individuellement : l'omelette aux
  lardons est non végétarienne ; les omelettes à base d'œufs sont végétariennes
  et non véganes ; le code « garnitures diverses » reste inconnu.

## Limites à connaître

Les groupes CIQUAL ne décrivent pas toujours la liste complète des ingrédients
ou auxiliaires technologiques d'un produit transformé. Par exemple, un biscuit
peut contenir du lait ou des œufs sans que son groupe CIQUAL le précise. Le
moteur applique donc les règles de groupes demandées, avec quelques détections
par libellé et des statuts `unknown` pour les familles ambiguës. Ce résultat
est une classification pratique, pas une certification réglementaire végane.

Un ingrédient créé manuellement sans code CIQUAL reste `unknown`. Pour le
classer, il faudra soit le rattacher à un aliment CIQUAL, soit ajouter plus tard
une saisie structurée de sa composition.

## Exécution des tests

```bash
npm run test:recipe:diet
```
