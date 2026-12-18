import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPasswordResetToUsers1794000000000
  implements MigrationInterface
{
  name = 'AddPasswordResetToUsers1794000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "resetFirstRequestedAt" timestamptz`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "resetLastRequestedAt" timestamptz`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "resetTokenHash" varchar(64)`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "resetTokenExpiresAt" timestamptz`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "CHK_users_reset_request_pair" CHECK (
        ("resetFirstRequestedAt" IS NULL AND "resetLastRequestedAt" IS NULL)
        OR ("resetFirstRequestedAt" IS NOT NULL AND "resetLastRequestedAt" IS NOT NULL
            AND "resetFirstRequestedAt" <= "resetLastRequestedAt")
      )`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "CHK_users_reset_token_pair" CHECK (
        ("resetTokenHash" IS NULL) = ("resetTokenExpiresAt" IS NULL)
      )`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "CHK_users_reset_token_needs_request" CHECK (
        "resetTokenHash" IS NULL OR "resetLastRequestedAt" IS NOT NULL
      )`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_users_reset_token_hash" ON "users" ("resetTokenHash")`,
    );
  }

  // Rollback: entfernt den gesamten Reset-Stand (offene Anfragen und gueltige Links gehen verloren).
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_users_reset_token_hash"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "CHK_users_reset_token_needs_request"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "CHK_users_reset_token_pair"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "CHK_users_reset_request_pair"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN IF EXISTS "resetTokenExpiresAt"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN IF EXISTS "resetTokenHash"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN IF EXISTS "resetLastRequestedAt"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN IF EXISTS "resetFirstRequestedAt"`,
    );
  }
}
