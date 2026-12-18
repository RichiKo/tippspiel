---
id: T7
title: "Backend-E2E-Tests für Berechtigung, Login nach Reset, paralleles Einlösen und Datenschutz schreiben"
layer: "tests"
deps: ["T6"]
blocks: []
acs: ["AC-08", "AC-16"]
files_hint: ["backend/test/password-reset.e2e-spec.ts"]
owner: "Richard Kolyadko"
estimate: "M"
context_budget: "M"   # measured: 65 inlined lines
status: "done"
step: "COMMIT"
---

# T7 — Backend-E2E-Tests für Berechtigung, Login nach Reset, paralleles Einlösen und Datenschutz schreiben

## Place in the sequence

- **Blocked by:** T6 — PasswordResetController mit DTOs, Validierung und Admin-Guards anlegen und im UserModule registrieren
- **Blocks:** — (Blatt im Graphen)
- **Wave:** 6 — braucht den verdrahteten Controller aus T6
- **Lane:** eigene Lane.

## Why (user story)

> **As a** Teilnehmer
> **I want** mich nach dem Reset mit dem neuen Passwort anmelden
> **So that** ich ohne zweiten Account weiter tippen kann
>
> — `spec.md §4, US-06, verbatim` · full text: [spec.md](../spec.md)

Diese Aufgabe belegt end-to-end gegen echtes PostgreSQL, was Unit-Tests nicht zeigen können: Rollenprüfung über den echten Guard-Stack, Login mit neuem Passwort, Atomarität des Einlösens und dass keine Antwort Reset-Felder enthält.

## Inlined context

> **QG-1b. Sicherheit — Einmaligkeit auch bei Parallelität**
> - **When:** Zwei Requests „neues Passwort setzen“ mit demselben gültigen Reset-Link kommen gleichzeitig an (Doppelklick, zwei Tabs).
> - **Then:** Genau einer setzt das Passwort; der andere erhält den einheitlichen Fehler „Link ungültig oder abgelaufen“ (AC-13, AC-15, ADR-0004).
> - **How verify:** Integrationstest gegen echtes PostgreSQL in der lokalen Docker-Umgebung: zwei parallele Requests, Assertion auf genau einen Erfolg und auf leere Link-Spalten danach.
>
> **QG-1c. Sicherheit — nur Admins lösen Resets aus**
> - **How verify:** Backend-E2E-Test (Supertest, `backend/test/`) für alle drei Admin-Aktionen mit Teilnehmer-Token und ohne Token.
>
> **QG-1d. Sicherheit — kein Token in Logs und Antworten**
> - **Then:** Weder Token noch Hash noch Passwort erscheinen in Logzeilen; keine User-Antwort enthält Reset-Spalten (§8, ADR-0005).
> - **How verify:** Unit-Test mit gemocktem Logger auf die Log-Argumente; E2E-Test, dass Login- und Profil-Antworten keine Reset-Felder enthalten.
>
> — `sad.md §10, QG-1b + QG-1c + QG-1d, abridged` · full text: [sad.md](../sad.md)

> ```text
> S->>D: liest Account zur E-Mail wie bisher beim Login
> alt neues Passwort
>     S-->>U: Anmeldung erfolgreich mit neuer Sitzung
> else altes oder falsches Passwort
>     S-->>U: Anmeldedaten falsch
> end
> Note over P,S: Nachbedingung: bestehende Anmeldungen auf anderen Geräten bleiben gültig (Spec §3), der Login selbst bleibt unverändert
> ```
>
> — `sad.md §6, Ablauf 9, service steps, abridged` · full text: [sad.md](../sad.md)

> // Explicit opt-in to an isolated database; never use the app's database settings.
> const url = process.env.PUSH_TEST_DATABASE_URL;
> const integration =
>   url && new URL(url).pathname === '/push_notification_test'
>     ? describe
>     : describe.skip;
>
> — `backend/test/notification.e2e-spec.ts:11-16, verbatim` (Vorbild für das Opt-in) · full text: [notification.e2e-spec.ts](../../../../backend/test/notification.e2e-spec.ts)

> Das Repo hat keine Factory- oder Builder-Konvention; Specs bauen Entities inline. Für die Tests der Reset-Logik genügen Objektliterale nach diesem Muster (nur `example.test`):
>
> — `data-model.md §Test fixtures, verbatim` · full text: [data-model.md](../data-model.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) ·
[openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes. (Der Test führt die Migrationen aus `backend/src/migrations/` auf seiner isolierten Datenbank aus, inklusive der aus T1.)

## API contract

- Admin: `GET /password-reset/requests`, `POST /password-reset/requests/{userId}/link`, `DELETE /password-reset/requests/{userId}` → `401` ohne Token, `403` mit Teilnehmer-Token (`NestHttpError`).
- Öffentlich: `POST /password-reset/requests`, `POST /password-reset/link/redeem` (`200 { email }` bzw. `410 password_reset.link_invalid`).
- Bestehend, unverändert: `POST /users/login` (AC-16).

— `contracts/openapi.yaml, paths + api-sync-report.md §Endpoints, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-08 (US-02, US-03, US-04) — authorization

> **Given** ein angemeldeter Teilnehmer ohne Admin-Rolle oder ein nicht angemeldeter Besucher
> **When** er versucht, die Reset-Anfragen zu sehen, einen Reset-Link zu erzeugen oder eine Anfrage zu verwerfen
> **Then** das System verweigert die Aktion, zeigt keine Anfragen an und erzeugt keinen Link, denn nur ein Admin darf Resets auslösen
>
> — `spec.md §5, AC-08, verbatim` · full text: [spec.md](../spec.md)

### AC-16 (US-06) — cross-context

> **Given** ein Teilnehmer hat über einen Reset-Link ein neues Passwort gesetzt
> **When** er sich auf dem Login mit seiner E-Mail in der am Account gespeicherten Schreibweise anmeldet
> **Then** die Anmeldung gelingt mit dem neuen Passwort und scheitert mit dem alten; bereits bestehende Anmeldungen auf anderen Geräten bleiben bestehen (siehe Non-goals)
>
> — `spec.md §5, AC-16, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] `backend/test/password-reset.e2e-spec.ts`: Opt-in über `PASSWORD_RESET_TEST_DATABASE_URL` mit Pfad `/password_reset_test`, sonst `describe.skip` (Muster oben); Nest-App per `Test.createTestingModule` mit `AppModule`-Teilen bzw. `UserModule` gegen diese DB; Migrationen ausführen; `TRUNCATE users RESTART IDENTITY CASCADE` vor jedem Test.
- [ ] Fixtures: Admin (`role admin`), Teilnehmer (`role user`), Accounts mit `example.test`-Adressen; JWT über den echten Login.
- [ ] AC-08: drei Admin-Aktionen × {ohne Token → 401, Teilnehmer-Token → 403}; danach in der DB: keine Reset-Spalte verändert.
- [ ] AC-16: Anfrage → Link (Admin) → Redeem → Login mit neuem Passwort `200`, mit altem `401`/Fehler; ein vorher ausgestelltes JWT funktioniert weiter.
- [ ] QG-1b: zwei parallele Redeem-Requests (`Promise.all`) mit demselben Token → genau ein `200`, ein `410`; Link-Spalten danach NULL.
- [ ] QG-1d: Login- und Profil-Antwort enthalten keinen `reset*`-Schlüssel.
- [ ] Zusatzfeld: `POST /password-reset/requests` mit `{ email, role: 'admin' }` → `400`, `reason: not_allowed`.

## Edge cases

| Case | Behaviour |
|---|---|
| `PASSWORD_RESET_TEST_DATABASE_URL` nicht gesetzt | Suite wird übersprungen, kein Fehler |
| DB-Pfad ≠ `/password_reset_test` | Suite wird übersprungen (Schutz der App-Datenbank) |
| Redeem-Rennen | genau ein Erfolg, unabhängig von der Reihenfolge |

## Definition of Done

- [ ] `cd backend && PASSWORD_RESET_TEST_DATABASE_URL=postgres://…/password_reset_test npm run test:e2e` läuft grün gegen die lokale Docker-PostgreSQL
- [ ] ohne die Variable läuft `npm run test:e2e` grün mit übersprungener Suite
- [ ] every Hard Rule inlined above still holds (nur isolierte Test-DB, nur `example.test`)
- [ ] lint + vet clean (`npm run lint`)
