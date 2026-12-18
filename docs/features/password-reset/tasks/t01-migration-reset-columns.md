---
id: T1
title: "Reset-Spalten an users per Migration anlegen und in der UserEntity abbilden"
layer: "migration"
deps: []
blocks: ["T3"]
acs: ["AC-06", "AC-11"]
files_hint: ["docs/features/password-reset/migrations/01_add_password_reset_to_users.up.sql", "docs/features/password-reset/migrations/01_add_password_reset_to_users.down.sql", "backend/migrations.txt", "backend/src/user/user.entity.ts", "backend/src/user/user.service.spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
context_budget: "M"   # measured: 58 inlined lines
status: "done"
step: "COMMIT"
---

# T1 — Reset-Spalten an users per Migration anlegen und in der UserEntity abbilden

## Place in the sequence

- **Blocked by:** — (kann sofort starten)
- **Blocks:** T3 — Reset-Anfrage stellen und Admin-Kontaktadresse liefern im PasswordResetService
- **Wave:** 1 — keine Vorgänger; startet parallel zu T2 und T9
- **Lane:** eigene Lane; `layer: migration` wird von `implement` immer serialisiert.

## Why (user story)

> **As a** Teilnehmer
> **I want** über „Passwort vergessen?“ auf dem Login meine E-Mail eingeben und sehen, wie ich den Admin erreiche
> **So that** der Admin weiß, dass ich einen Passwort-Reset brauche
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

> **As a** Admin
> **I want** für einen Account mit linkfähiger Reset-Anfrage einen Reset-Link erzeugen und kopieren
> **So that** ich ihn dem Teilnehmer per Direktnachricht schicken kann
>
> — `spec.md §4, US-03, verbatim` · full text: [spec.md](../spec.md)

Diese Aufgabe legt den Speicherort für den Reset-Stand an: Ohne die vier Spalten kann weder eine Reset-Anfrage (US-01) noch ein Reset-Link (US-03) gespeichert werden. Die Höchstens-eins-Invarianten (AC-06, AC-11) sind durch „eine Zeile je Account“ strukturell erfüllt.

## Inlined context

> **Chosen:** Option 2. Sie ist die kleinste Änderung, erfüllt alle funktionalen Akzeptanzkriterien (AC-01 bis AC-17) und macht die beiden Höchstens-eins-Invarianten strukturell unbrechbar.
>
> — `adr/0003-reset-state-as-columns-on-users.md §Decision outcome, Chosen, abridged` · full text: [ADR-0003](../adr/0003-reset-state-as-columns-on-users.md)

> | Data exposure | Alle Reset-Spalten an `users` sind `select: false`, damit `buildUserResponse` (Spread der Entity) sie nie ausliefert; der Klartext-Token erscheint nur einmal in der Antwort an den Admin (AC-09) |
>
> — `sad.md §8, Crosscutting concepts, row Data exposure, verbatim` · full text: [sad.md](../sad.md)

> - **Migrations:** TypeORM-CLI. Dateien liegen in `backend/src/migrations/<timestamp>-<PascalName>.ts` mit `name`-Feld (`backend/src/migrations/1741000000003-AddBonusPointsToRankings.ts`). […] Die Regel verlangt, `migrations.txt` zu pflegen (`.ai/rules/be-architecture.md`).
>
> — `docs/architecture-map.md §Conventions, Migrations, abridged` · full text: [architecture-map.md](../../../architecture-map.md)

> Bei der Promotion durch `implement` wird daraus `backend/src/migrations/<timestamp>-AddPasswordResetToUsers.ts` (Klasse `AddPasswordResetToUsers<timestamp>` mit `name`-Feld, je Statement ein `runner.query`) plus Eintrag in `backend/migrations.txt`.
>
> — `data-model.md §Migrations (staged), verbatim` · full text: [data-model.md](../data-model.md)

> - Reihenfolge des Deploys: Migration → Backend → Frontend. Die neuen Spalten sind nullable, ein Rollback des Backends lässt sie unbenutzt stehen.
>
> — `sad.md §7, Release-Reihenfolge, verbatim` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) ·
[openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

Staged pair (promoted by `implement` into `backend/src/migrations/`): [`01_add_password_reset_to_users.up.sql`](../migrations/01_add_password_reset_to_users.up.sql) · [`01_add_password_reset_to_users.down.sql`](../migrations/01_add_password_reset_to_users.down.sql).

| Column | Type | Constraints | Change |
|---|---|---|---|
| `resetFirstRequestedAt` | timestamptz | NULL | added |
| `resetLastRequestedAt` | timestamptz | NULL | added |
| `resetTokenHash` | varchar(64) | NULL, UNIQUE (`IDX_users_reset_token_hash`) | added |
| `resetTokenExpiresAt` | timestamptz | NULL | added |

- `CHECK "CHK_users_reset_request_pair"`: `resetFirstRequestedAt` und `resetLastRequestedAt` sind beide NULL oder beide gesetzt, und die erste Anfrage liegt nicht nach der letzten.
- `CHECK "CHK_users_reset_token_pair"`: `resetTokenHash` und `resetTokenExpiresAt` sind beide NULL oder beide gesetzt.
- `CHECK "CHK_users_reset_token_needs_request"`: ein Link existiert nur mit Anfrage (`resetTokenHash IS NULL OR resetLastRequestedAt IS NOT NULL`).

— `data-model.md §Entities, users (bestehend, erweitert) + Constraints + Indexes, abridged` · full text: [data-model.md](../data-model.md)

## API contract

Internal — no API surface.

## Acceptance criteria

### AC-06 (US-01) — domain invariant

> **Given** für den Account gibt es bereits eine offene Reset-Anfrage
> **When** der Teilnehmer erneut eine Reset-Anfrage für dieselbe E-Mail absendet
> **Then** das System legt keine zweite Anfrage an (höchstens eine offene Reset-Anfrage je Account), setzt den Zeitpunkt der letzten Anfrage auf jetzt, behält den Zeitpunkt der ersten Anfrage bei und zeigt dieselbe Bestätigung wie bei einer neuen Anfrage; ein bereits erzeugter, noch gültiger Reset-Link bleibt gültig
>
> — `spec.md §5, AC-06, verbatim` · full text: [spec.md](../spec.md)

### AC-11 (US-03) — domain invariant

> **Given** für einen Account mit linkfähiger Reset-Anfrage wurde bereits ein noch gültiger Reset-Link erzeugt
> **When** der Admin für denselben Account einen neuen Reset-Link erzeugt
> **Then** der vorherige Link ist sofort ungültig (höchstens ein gültiger Reset-Link je Account), und nur der neue funktioniert
>
> — `spec.md §5, AC-11, verbatim` · full text: [spec.md](../spec.md)

Diese Aufgabe deckt den strukturellen Teil ab (eine Zeile je Account, ein Hash-Feld). Das Verhalten prüfen T3 und T4.

## Checklist

- [ ] Staged-Paar unverändert übernehmen: `backend/src/migrations/<timestamp>-AddPasswordResetToUsers.ts`, Klasse `AddPasswordResetToUsers<timestamp>` mit `name`-Feld, `up` = je Statement aus der `.up.sql` ein `queryRunner.query`, `down` = je Statement aus der `.down.sql` (Vorbild `backend/src/migrations/1741000000003-AddBonusPointsToRankings.ts`).
- [ ] Eintrag in `backend/migrations.txt` nach dem bestehenden Muster.
- [ ] `backend/src/user/user.entity.ts`: vier Spalten `resetFirstRequestedAt`, `resetLastRequestedAt` (`timestamptz`, nullable), `resetTokenHash` (`varchar`, length 64, nullable), `resetTokenExpiresAt` (`timestamptz`, nullable), **alle** mit `select: false`; TS-Typ `Date | null` bzw. `string | null`. Kein `@Index` in der Entity (der Index kommt aus der Migration).
- [ ] Prüfen, dass `buildUserResponse` (`backend/src/user/user.service.ts:129-135`) und alle `find*`-Aufrufe in `user.service.ts` die Spalten ohne explizites `addSelect` nicht liefern.

## Edge cases

| Case | Behaviour |
|---|---|
| Bestehende Zeilen in `users` | bleiben unverändert; alle vier Spalten NULL |
| Link-Hash ohne Anfrage schreiben | DB lehnt ab (`CHK_users_reset_token_needs_request`) |
| zwei Accounts mit gleichem Hash | DB lehnt ab (UNIQUE-Index); NULL kollidiert nicht |
| Rollback | `down` entfernt Index, drei CHECKs und vier Spalten; offene Anfragen und gültige Links gehen verloren (Kommentar der `.down.sql`) |

## Definition of Done

- [ ] staged migration is promoted to live `backend/src/migrations/`, applies and reverts cleanly against PostgreSQL 15 (lokale Docker-Umgebung)
- [ ] Unit-Test in `backend/src/user/user.service.spec.ts` (bestehende Datei, nur ergänzen): die User-Antwort von Login/Profil enthält keinen der vier Reset-Schlüssel
- [ ] `backend/migrations.txt` enthält den Eintrag
- [ ] every Hard Rule inlined above still holds (`select: false` auf allen vier Spalten)
- [ ] lint + vet clean (`cd backend && npm run lint`, `npm run build`)
