# Epic — password-reset

> **Spec:** [spec.md](../spec.md) · **Design:** [sad.md](../sad.md) · **Data model:** [data-model.md](../data-model.md) · **API:** [openapi.yaml](../contracts/openapi.yaml) · **ADRs:** [adr/](../adr/)

## Goal

Ein Teilnehmer mit vergessenem Passwort kommt ohne Datenbankeingriff des Admins wieder in seinen Account: Er stellt über „Passwort vergessen?“ eine Reset-Anfrage, der Admin erzeugt nur für diese Accounts einen einmal nutzbaren, 6 Stunden gültigen Reset-Link, und der Teilnehmer setzt darüber ein neues Passwort (Spec §2). Nur der Admin löst Resets aus, und ein vergessenes Passwort führt nicht mehr zu einem zweiten Account.

## Scope

- **In:** Migration und `UserEntity` (Reset-Spalten an `users`), Unterordner `backend/src/user/password-reset/` (Uhr, Fristen-Regeln, Token, Service, Controller, DTOs), Backend-E2E- und Latenz-Tests, Angular: Client + i18n, Formular „Passwort vergessen?“, Seite hinter dem Reset-Link, Admin-Übersicht, Routen und Einstiege, Repo-Doku (API, ERD, Deployment).
- **Out:** automatischer Versand per E-Mail, Identitätsprüfung in der App, Beenden bestehender Anmeldungen nach dem Reset, Vereinheitlichung der E-Mail-Identität bei Login und Registrierung, Angleichen der Mindestlänge bei der Registrierung, zusätzliches Rate-Limiting (Spec §3). Ebenfalls nicht hier: Roadmap-Schritt 1 „Admin-Rolle absichern“ (eigene Vorbedingung, siehe unten).

## Task map

Zwei unabhängige Stränge starten gleichzeitig: Backend (T1, T2) und Frontend (T9 arbeitet nur gegen den Vertrag). T3 → T4 → T5 teilen sich den Service und laufen nacheinander; T10, T11 und T12 laufen parallel.

```mermaid
flowchart LR
    T1["T1 migration: Reset-Spalten + Entity"] --> T3
    T2["T2 domain: Uhr, Fristen, Token"] --> T3
    T3["T3 app: Anfrage stellen + Kontakt"] --> T4["T4 app: Liste, Link, Verwerfen"]
    T4 --> T5["T5 app: Link prüfen + einlösen"]
    T5 --> T6["T6 ports: Controller, DTOs, Guards"]
    T6 --> T7["T7 tests: Backend-E2E"]
    T6 --> T8["T8 tests: Latenz p95"]
    T6 --> T15["T15 docs: API, ERD, Deployment"]
    T9["T9 ui: Client + i18n"] --> T10["T10 ui: Passwort vergessen"]
    T9 --> T11["T11 ui: Reset-Seite"]
    T9 --> T12["T12 ui: Admin-Liste"]
    T12 --> T13["T13 ui: Link erzeugen + Verwerfen"]
    T10 --> T14["T14 wiring: Routen + Einstiege"]
    T11 --> T14
    T13 --> T14
```

## Tasks

See [tracker.md](./tracker.md) for status. Machine contract: [tasks.json](../tasks.json).

| # | Task | Layer | Blocked by | DoD (short) |
|---|---|---|---|---|
| T1 | [Reset-Spalten an users per Migration anlegen und in der UserEntity abbilden](./t01-migration-reset-columns.md) | migration | — | Migration hoch/runter sauber, vier Spalten `select: false` |
| T2 | [Uhr, Fristen-Prädikate und Reset-Token als reine Bausteine bauen](./t02-domain-clock-rules-token.md) | domain | — | 6-h-/7-Tage-Grenzen mit fixierter Uhr, Token 256 Bit, nur SHA-256 |
| T3 | [Reset-Anfrage stellen und Admin-Kontaktadresse liefern im PasswordResetService](./t03-app-request-reset.md) | app | T1, T2 | AC-01, -02, -03, -05, -06 im Service grün |
| T4 | [Offene Anfragen auflisten, Reset-Link erzeugen und Anfrage verwerfen im PasswordResetService](./t04-app-admin-list-link-discard.md) | app | T3 | AC-07, -09 bis -12 im Service grün |
| T5 | [Reset-Link prüfen und per bedingtem UPDATE einlösen im PasswordResetService](./t05-app-verify-redeem.md) | app | T4 | AC-13, -14, -15, -17; ein bedingtes UPDATE, einheitlich `link_invalid` |
| T6 | [PasswordResetController mit DTOs, Validierung und Admin-Guards anlegen und im UserModule registrieren](./t06-ports-controller-dtos.md) | ports | T5 | sieben Operationen mit Statuscodes, AC-04, AC-08 |
| T7 | [Backend-E2E-Tests für Berechtigung, Login nach Reset, paralleles Einlösen und Datenschutz schreiben](./t07-tests-backend-e2e.md) | tests | T6 | AC-08, AC-16, QG-1b, QG-1d gegen echtes PostgreSQL |
| T8 | [Latenz-Test für Reset-Anfrage sowie Link prüfen und Passwort setzen gegen die lokale Docker-Umgebung schreiben](./t08-tests-latency.md) | tests | T6 | p95 ≤ 500 ms bzw. ≤ 800 ms |
| T9 | [Frontend-Client, Typen und alle i18n-Texte für den Passwort-Reset anlegen](./t09-ui-client-i18n.md) | ui | — | Client nach Vertrag, gleicher Key-Satz de/uk, Cache-Version hoch |
| T10 | [Formular „Passwort vergessen?“ als standalone Komponente bauen](./t10-ui-forgot-password.md) | ui | T9 | AC-01 bis AC-06 im UI |
| T11 | [Seite hinter dem Reset-Link zum Setzen des neuen Passworts bauen](./t11-ui-reset-password.md) | ui | T9 | Fragment → Body, AC-13, -14, -15, -17 im UI |
| T12 | [Admin-Übersicht der offenen Reset-Anfragen als Liste bauen](./t12-ui-admin-list.md) | ui | T9 | AC-07, AC-08 (sehen) im UI |
| T13 | [Reset-Link erzeugen mit Kopierfunktion und Anfrage verwerfen in der Admin-Übersicht](./t13-ui-admin-actions.md) | ui | T12 | AC-09 bis AC-12 im UI |
| T14 | [Routen, Link „Passwort vergessen?“ im Login und Admin-Einstieg im Header verdrahten](./t14-wiring-routes-entry-points.md) | wiring | T10, T11, T13 | drei Lazy-Routen, Login-Link, Header nur für Admins |
| T15 | [API-, ERD- und Deployment-Doku für den Passwort-Reset nachziehen](./t15-docs-api-erd-deployment.md) | docs | T6 | API.md, ERD, deployment.md aktuell |

## Risks / Hard rules

- **Go-live-Vorbedingung:** Roadmap-Schritt 1 „Admin-Rolle absichern“ (`admin-role-lockdown`) ist vor diesem Feature in Produktion; ohne ihn ist „nur der Admin erzeugt Reset-Links“ wirkungslos (`sad.md §2`, `§7`, `§11`). Kein Task hier ersetzt diesen Schritt; `/sdd:ship` prüft ihn.
- **Datenschutz:** alle Reset-Spalten `select: false`; der Klartext-Token erscheint nur einmal in der Antwort an den Admin; Logs enthalten nie Token, Link, Hash oder Passwort (`sad.md §8`).
- **Token-Transport:** nur URL-Fragment und JSON-Body, nie Pfad oder Query; die Seite entfernt ihn per `replaceState` (ADR-0005).
- **Atomarität und Fristen:** Einlösen per einem bedingten UPDATE; Fristen beim Lesen gegen die injizierbare Uhr, kein Scheduler (ADR-0004).
- **Keine neuen Bibliotheken, keine neue Infrastruktur:** Zufall und Hash aus Node-`crypto`, bcrypt Cost 10 (`sad.md §2`).
- **Validierung:** `ValidationPipe` mit `whitelist`/`forbidNonWhitelisted`/`transform` am Controller, es gibt keine globale Pipe (`sad.md §8`, `§11`).
- **i18n:** gleiche Keys in `de.json` und `uk.json`, Cache-Version in `app.config.ts:25` hochzählen (alles in T9).
- **Offen, außerhalb dieser Tasks:** `sad.md §11` verlangt, die Roadmap-Zone von Schritt 2 auf `backend/src/user/password-reset/` anzupassen und die Parallelität mit Schritt 1 zu prüfen (beide berühren `backend/src/user/`). Das betrifft `docs/roadmap.md` und ist eine Entscheidung des Owners.
