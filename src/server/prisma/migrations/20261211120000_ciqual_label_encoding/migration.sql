-- Re-read the official workbook on the next sync if a previous import lost accents.
UPDATE "CiqualSyncState"
SET "classificationVersion" = NULL
WHERE EXISTS (
  SELECT 1 FROM "CiqualFood"
  WHERE "active" = 1 AND instr("rawData", char(65533)) > 0
);
