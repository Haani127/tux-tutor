ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "suspicious_completion_count" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "suspicious_activity_flagged_at" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "MissionSecurityEvent" (
  "id" SERIAL NOT NULL,
  "user_id" INTEGER NOT NULL,
  "mission_id" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MissionSecurityEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MissionSecurityEvent_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MissionSecurityEvent_mission_id_fkey"
    FOREIGN KEY ("mission_id") REFERENCES "Mission"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "MissionSecurityEvent_user_id_created_at_idx"
  ON "MissionSecurityEvent"("user_id", "created_at");
CREATE INDEX IF NOT EXISTS "MissionSecurityEvent_reason_created_at_idx"
  ON "MissionSecurityEvent"("reason", "created_at");
