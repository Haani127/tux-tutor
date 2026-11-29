-- Streak freeze: users earn one freeze per week (max 2 banked). A freeze is
-- spent automatically when a missed day would otherwise reset the streak.

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "streak_freezes" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "last_freeze_granted_at" TIMESTAMP(3);
