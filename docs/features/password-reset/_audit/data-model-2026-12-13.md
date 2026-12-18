# Audit — data-model password-reset (2026-12-13)

**Migrations sind gestaged — noch nicht im Live-Verzeichnis `backend/src/migrations/`; `implement` promotet sie.**

## Staged files

- `docs/features/password-reset/migrations/01_add_password_reset_to_users.up.sql`
- `docs/features/password-reset/migrations/01_add_password_reset_to_users.down.sql`

## Promote-time hint

TypeORM-CLI, Dateiname `<timestamp>-<PascalName>.ts` mit `name`-Feld (architecture-map.md §Conventions). Letzte Migration im Repo: `1793880000000-CreateNotifications.ts`; der neue Timestamp muss größer sein — `implement` vergibt ihn bei der Promotion. Ziel: `backend/src/migrations/<timestamp>-AddPasswordResetToUsers.ts`, je SQL-Statement ein `runner.query`, `down` in umgekehrter Reihenfolge; Eintrag in `backend/migrations.txt` (nicht in `backend/src/migrations.txt`, die seit `1741500000000` nicht mehr gepflegt ist).

## Convention deviations

- **`timestamptz` statt `timestamp`:** Die bestehenden Migrationen nutzen `timestamp` ohne Zeitzone; sad.md §8 (Time) legt für dieses Feature `timestamptz` fest. Gefolgt wird der Architektur; die Fristen (6 h, 7 Tage) sind damit unabhängig von der Zeitzone der DB-Session.
- **Benannte CHECK-Constraints (`CHK_…`):** Das Repo nutzt CHECK-Constraints, bisher unbenannt inline in `CREATE TABLE`. Bei `ALTER TABLE` auf einer bestehenden Tabelle sind Namen nötig, damit `down` sie gezielt entfernen kann.
- **Index nicht `CONCURRENTLY`:** TypeORM wrappt Migrationen in eine Transaktion; `users` ist klein und die neue Spalte beim Anlegen überall NULL. Die kurze Sperre ist vertretbar; sonst bräuchte die Migration `transaction = false`.
- **Idempotenz:** `ADD COLUMN`, `CREATE INDEX`, alle `DROP …` mit `IF [NOT] EXISTS`. `ADD CONSTRAINT` kennt in PostgreSQL 15 kein `IF NOT EXISTS`; ein teilweise angewendeter Lauf wird von der TypeORM-Transaktion ohnehin zurückgerollt.

## Breaking-change decomposition

Keine: nur nullable Spalten auf einer bestehenden Tabelle, kein NOT NULL, kein Rename, kein Drop. Deploy-Reihenfolge Migration → Backend → Frontend (sad.md §7); ein Backend-Rollback lässt die Spalten unbenutzt stehen.

## Drift

Domain-Layer: `backend/src/user/user.entity.ts`. Alle bestehenden Felder (`id`, `username`, `email`, `role`, `image`, `password`) entsprechen den Spalten; kein Drift. Die vier neuen Spalten fehlen in der Entity erwartungsgemäß — `implement` ergänzt sie mit `select: false` (sad.md §8). Keine `_drift/`-Dateien.

## Self-check

| Check | Ergebnis |
|---|---|
| Naming nach Repo-Konvention (camelCase in Anführungszeichen, `IDX_`-Präfix) | ok |
| Down-Reversibilität (jede ADD COLUMN / ADD CONSTRAINT / CREATE INDEX hat ihr DROP) | ok |
| FK-Indizes | n/a — keine neuen FKs |
| Konventionstreue | ok, Abweichungen oben begründet |

Die SQL wurde **nicht** gegen eine Datenbank ausgeführt (kein laufender PostgreSQL-Container); die Prüfung erfolgt bei der Promotion bzw. im Integrationstest.

## Open / TBD

- Spec §8, fällig vor `data-model`: Prüfabfrage auf Produktion nach Accounts, deren E-Mails sich nur in der Groß-/Kleinschreibung unterscheiden — noch nicht beantwortet. Kein Einfluss auf dieses Schema (kein UNIQUE auf `email`); AC-05 behandelt den Fall.
- Kein Seed nötig (keine Bootstrap- oder Lookup-Daten).
