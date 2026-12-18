-- Rollback: entfernt den gesamten Reset-Stand (offene Anfragen und gültige Links gehen verloren).
DROP INDEX IF EXISTS "IDX_users_reset_token_hash";
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "CHK_users_reset_token_needs_request";
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "CHK_users_reset_token_pair";
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "CHK_users_reset_request_pair";
ALTER TABLE "users" DROP COLUMN IF EXISTS "resetTokenExpiresAt";
ALTER TABLE "users" DROP COLUMN IF EXISTS "resetTokenHash";
ALTER TABLE "users" DROP COLUMN IF EXISTS "resetLastRequestedAt";
ALTER TABLE "users" DROP COLUMN IF EXISTS "resetFirstRequestedAt";
