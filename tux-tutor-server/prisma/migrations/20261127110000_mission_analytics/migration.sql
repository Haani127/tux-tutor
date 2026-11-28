ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "role" TEXT NOT NULL DEFAULT 'user';

CREATE TABLE IF NOT EXISTS "MissionEvent" (
  "id" SERIAL NOT NULL,
  "user_id" INTEGER NOT NULL,
  "mission_id" INTEGER NOT NULL,
  "event" TEXT NOT NULL,
  "metadata" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MissionEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MissionEvent_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MissionEvent_mission_id_fkey"
    FOREIGN KEY ("mission_id") REFERENCES "Mission"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "MissionEvent_mission_id_event_created_at_idx"
  ON "MissionEvent"("mission_id", "event", "created_at");
CREATE INDEX IF NOT EXISTS "MissionEvent_user_id_created_at_idx"
  ON "MissionEvent"("user_id", "created_at");
