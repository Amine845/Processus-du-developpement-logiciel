ALTER TABLE "RecipeIngredient" ADD COLUMN "edibleMassG" REAL
  CHECK ("edibleMassG" IS NULL OR (
    "unit" IN ('ml', 'l', 'piece') AND typeof("edibleMassG") = 'real'
    AND "edibleMassG" > 0 AND "edibleMassG" <= 1.7976931348623157e308
  ));
