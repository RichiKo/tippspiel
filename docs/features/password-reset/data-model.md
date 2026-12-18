---
status: Draft
owner: "Richard Kolyadko"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-12-13"
feature_size: "M"
---

# Data model — password-reset

> **Spec:** [spec.md](./spec.md) · **SAD:** [sad.md](./sad.md) §4, §5, §6, §8 · **ADRs:** [0002](adr/0002-random-token-stored-as-sha256-hash.md), [0003](adr/0003-reset-state-as-columns-on-users.md), [0004](adr/0004-conditional-update-and-read-time-deadlines.md)

Keine neue Tabelle: Der Reset-Stand liegt als vier nullable Spalten an der bestehenden Tabelle `users` (ADR-0003), je Account nur der aktuelle Stand, ohne Historie (Spec §6.1). Fristen werden beim Lesen gegen eine injizierbare Uhr geprüft, es gibt keinen Scheduler und kein Aufräumen (ADR-0004).

## ER diagram

```mermaid
erDiagram
    users {
        integer id PK
        varchar username
        varchar email
        enum role
        varchar image
        varchar password
        timestamptz resetFirstRequestedAt "neu, nullable"
        timestamptz resetLastRequestedAt "neu, nullable"
        varchar resetTokenHash UK "neu, nullable, SHA-256 hex"
        timestamptz resetTokenExpiresAt "neu, nullable"
    }
```

## Entities

### `users` (bestehend, erweitert)

Nur die neuen Spalten; die bestehenden (`id`, `username`, `email`, `role`, `image`, `password`) bleiben unverändert.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `resetFirstRequestedAt` | timestamptz | NULL | Zeitpunkt der ersten Anfrage der aktuellen Reset-Anfrage; bleibt bei einer erneuten Anfrage erhalten, solange die Anfrage offen ist (AC-06) |
| `resetLastRequestedAt` | timestamptz | NULL | Zeitpunkt der letzten Anfrage; Grundlage für „offen“ und „linkfähig“ (≤ 7 Tage, AC-07, AC-09, AC-10) und für die Sortierung der Übersicht |
| `resetTokenHash` | varchar(64) | NULL, UNIQUE | `SHA-256(token)` als Hex-String (64 Zeichen); der Klartext-Token wird nie gespeichert (ADR-0002, Spec §6) |
| `resetTokenExpiresAt` | timestamptz | NULL | Erzeugung + 6 h (AC-09); ein gültiger Link hält die Anfrage über die 7 Tage hinaus offen (AC-10) |

**Aggregate root:** `users` — der Reset-Stand gehört zum Account und hat keine eigene Identität (ADR-0003).

**Access patterns:**
- Reset-Anfrage stellen (Ablauf 1): Suche per `lower("email")` — ohne Index, bei der Teilnehmerzahl unkritisch (sad.md §7).
- Übersicht der offenen Anfragen (Ablauf 2): `resetLastRequestedAt IS NOT NULL AND (resetLastRequestedAt >= now − 7 d OR resetTokenExpiresAt > now) ORDER BY resetLastRequestedAt DESC` — Full Scan über eine kleine Tabelle, kein Index.
- Link prüfen und einlösen (Ablauf 3): Suche bzw. bedingtes UPDATE per `resetTokenHash` → `IDX_users_reset_token_hash`.
- Link erzeugen (Ablauf 2) und Anfrage verwerfen (Ablauf 7): bedingtes UPDATE per `id` (Primärschlüssel).

**Constraints:**
- UNIQUE auf `resetTokenHash` (über den Index; NULL-Werte kollidieren in PostgreSQL nicht).
- `CHECK "CHK_users_reset_request_pair"`: `resetFirstRequestedAt` und `resetLastRequestedAt` sind beide NULL oder beide gesetzt, und die erste Anfrage liegt nicht nach der letzten.
- `CHECK "CHK_users_reset_token_pair"`: `resetTokenHash` und `resetTokenExpiresAt` sind beide NULL oder beide gesetzt.
- `CHECK "CHK_users_reset_token_needs_request"`: ein Link existiert nur mit Anfrage (`resetTokenHash IS NULL OR resetLastRequestedAt IS NOT NULL`) — strukturelle Absicherung von „Link nur bei Anfrage“; die 7-Tage-Bedingung prüft der Service beim Schreiben (ADR-0004).

**Zustandsübergänge (alle im `PasswordResetService`):**

| Ereignis | Schreibt |
|---|---|
| Anfrage, keine offene Anfrage (AC-01) | `resetFirstRequestedAt = resetLastRequestedAt = now`; Link-Spalten unberührt, ein noch gültiger Link bleibt erhalten |
| Anfrage, offene Anfrage vorhanden (AC-06) | nur `resetLastRequestedAt = now` |
| Link erzeugen, Anfrage linkfähig (AC-09, AC-11) | `resetTokenHash`, `resetTokenExpiresAt = now + 6 h`; überschreibt einen vorherigen Link |
| Anfrage verwerfen (AC-12) | alle vier Spalten NULL, nur wenn die Anfrage offen ist |
| Einlösen (AC-13) | `password` (bcrypt) und alle vier Spalten NULL, in einem bedingten UPDATE nur bei passendem Hash und `resetTokenExpiresAt > now` (ADR-0004) |

**Data exposure:** Alle vier Spalten sind in der `UserEntity` `select: false` (sad.md §8), damit `buildUserResponse` sie nie ausliefert.

## Indexes

| Index | Columns | Query it serves |
|---|---|---|
| `IDX_users_reset_token_hash` (UNIQUE) | `resetTokenHash` | Ablauf 3: Link prüfen und bedingtes UPDATE beim Einlösen per Token-Hash (AC-13, AC-15, AC-17); erzwingt zugleich die Eindeutigkeit des Hashes (ADR-0002) |

Bewusst ohne Index: `lower("email")` (Ablauf 1) und `resetLastRequestedAt` (Ablauf 2) — kleine Tabelle, siehe sad.md §7.

## Test fixtures

Das Repo hat keine Factory- oder Builder-Konvention; Specs bauen Entities inline. Für die Tests der Reset-Logik genügen Objektliterale nach diesem Muster (nur `example.test`):

- Account ohne Reset-Stand: `{ id: 1, username: 'Test User', email: 'user-1@example.test', role: UserRole.USER }`.
- Account mit offener, linkfähiger Anfrage: zusätzlich `resetFirstRequestedAt` und `resetLastRequestedAt` relativ zur fixierten Uhr (z. B. `now − 1 d`).
- Account mit Anfrage nur noch über den Link offen: `resetLastRequestedAt = now − 7 d − 1 h`, `resetTokenHash = sha256Hex('test-token')`, `resetTokenExpiresAt = now + 5 h`.
- Zwei Accounts mit `User@example.test` und `user@example.test` für AC-05.

## Migrations (staged)

| Ordinal | Files | Inhalt |
|---|---|---|
| 01 | [`migrations/01_add_password_reset_to_users.up.sql`](migrations/01_add_password_reset_to_users.up.sql) · [`.down.sql`](migrations/01_add_password_reset_to_users.down.sql) | vier Spalten, drei CHECK-Constraints, UNIQUE-Index |

Bei der Promotion durch `implement` wird daraus `backend/src/migrations/<timestamp>-AddPasswordResetToUsers.ts` (Klasse `AddPasswordResetToUsers<timestamp>` mit `name`-Feld, je Statement ein `runner.query`) plus Eintrag in `backend/migrations.txt`.
