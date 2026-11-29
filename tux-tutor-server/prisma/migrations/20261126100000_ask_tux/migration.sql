-- Persist Ask Tux usage for the mission XP penalty and per-session validation proofs.
ALTER TABLE "UserMission"
  ADD COLUMN IF NOT EXISTS "ask_tux_used" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "validation_nonce" TEXT;
