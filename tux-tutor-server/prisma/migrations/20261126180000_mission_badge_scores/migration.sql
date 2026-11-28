ALTER TABLE "UserMission"
  ADD COLUMN IF NOT EXISTS "score" INTEGER;

UPDATE "UserMission"
SET "score" = 100
WHERE "status" = 'completed' AND "score" IS NULL;
