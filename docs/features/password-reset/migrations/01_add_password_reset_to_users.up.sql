-- password-reset: Reset-Stand als Spalten an users (ADR-0003). Alle Spalten nullable,
-- daher kein expand/backfill/contract nötig; bestehende Zeilen bleiben unverändert.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "resetFirstRequestedAt" timestamptz;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "resetLastRequestedAt" timestamptz;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "resetTokenHash" varchar(64);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "resetTokenExpiresAt" timestamptz;

ALTER TABLE "users" ADD CONSTRAINT "CHK_users_reset_request_pair" CHECK (
  ("resetFirstRequestedAt" IS NULL AND "resetLastRequestedAt" IS NULL)
  OR ("resetFirstRequestedAt" IS NOT NULL AND "resetLastRequestedAt" IS NOT NULL
      AND "resetFirstRequestedAt" <= "resetLastRequestedAt")
);
ALTER TABLE "users" ADD CONSTRAINT "CHK_users_reset_token_pair" CHECK (
  ("resetTokenHash" IS NULL) = ("resetTokenExpiresAt" IS NULL)
);
ALTER TABLE "users" ADD CONSTRAINT "CHK_users_reset_token_needs_request" CHECK (
  "resetTokenHash" IS NULL OR "resetLastRequestedAt" IS NOT NULL
);

-- Nicht CONCURRENTLY: TypeORM führt Migrationen in einer Transaktion aus, die Spalte ist
-- beim Anlegen überall NULL und users klein; die Sperre dauert nur Millisekunden.
CREATE UNIQUE INDEX IF NOT EXISTS "IDX_users_reset_token_hash" ON "users" ("resetTokenHash");
