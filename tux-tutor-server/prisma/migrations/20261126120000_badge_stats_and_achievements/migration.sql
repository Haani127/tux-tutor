ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "sudo_count" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "failure_count" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "night_owl" BOOLEAN NOT NULL DEFAULT FALSE;

-- Achievement IDs are written by clients as badges unlock. Keep the table
-- idempotent so refreshes and concurrent requests cannot duplicate awards.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'Achievement' AND column_name = 'userId'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'Achievement' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE "Achievement" RENAME COLUMN "userId" TO "user_id";
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'Achievement' AND column_name = 'earnedAt'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'Achievement' AND column_name = 'earned_at'
  ) THEN
    ALTER TABLE "Achievement" RENAME COLUMN "earnedAt" TO "earned_at";
  END IF;
END $$;

DELETE FROM "Achievement" a
USING "Achievement" b
WHERE a."user_id" = b."user_id"
  AND a."badge" = b."badge"
  AND a."id" > b."id";

CREATE UNIQUE INDEX IF NOT EXISTS "Achievement_user_id_badge_key"
  ON "Achievement"("user_id", "badge");
