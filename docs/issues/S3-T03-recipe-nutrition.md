# S3-T03 · Estimation nutritionnelle (#78)

`POST /api/recipes/nutrition` accepte les champs `servings` et `ingredients` du contrat recette. Il renvoie le même `NutritionDTO` que le champ `nutrition` du détail (GET, POST, PUT), sans écrire. La liste reste légère.

Pour une quantité en ml, l ou pièces, `edibleMassG` est la masse comestible **de toute la ligne**, facultative, finie et strictement positive. Une ligne en g ou kg fournit directement sa masse. Lors d’un PUT, renvoyer la masse correspondant à la nouvelle quantité ou l’omettre pour la supprimer.

Les clés CIQUAL 2025 sont 328 (énergie UE en kcal), 25003 (protéines N × 6,25), 31000 (glucides) et 40000 (lipides), ces trois dernières en g. La contribution est la masse divisée par la quantité de base en g, multipliée par la valeur exacte. Chaque macro expose le total de référence, sa valeur par portion, le sous-total calculable, les nombres de lignes calculées et présentes et les exclusions par position. Un total incomplet et sa portion valent null. Le sous-total des contributions connues peut valoir zéro même si aucune ligne n’est calculable. Une somme non représentable exclut la contribution concernée avec le motif overflow.

Le calcul utilise les données locales au moment de la requête. Chaque ligne liée identifie sa source, sa version, l’empreinte de son import et son état actif. Les liens retirés restent consultables et sont exclus du calcul. Les portions du sélecteur sont un réglage d’affichage. La couverture porte sur les lignes. Le calcul ignore les effets de cuisson et de rendement.

Validation : `npm run build:server && node --test tests/unit/recipe-nutrition-check.mjs`, puis `npm run test:recipe:ciqual` pour la prévisualisation HTTP et la persistance SQLite.
