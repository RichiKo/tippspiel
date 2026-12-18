---
id: T3
title: "Reset-Anfrage stellen und Admin-Kontaktadresse liefern im PasswordResetService"
layer: "app"
deps: ["T1", "T2"]
blocks: ["T4"]
acs: ["AC-01", "AC-02", "AC-03", "AC-05", "AC-06"]
files_hint: ["backend/src/user/password-reset/password-reset.service.ts", "backend/src/user/password-reset/password-reset.service.spec.ts", "backend/src/user/password-reset/password-reset.errors.ts"]
owner: "Richard Kolyadko"
estimate: "M"
context_budget: "M"   # measured: 88 inlined lines
status: "done"
step: "COMMIT"
---

# T3 — Reset-Anfrage stellen und Admin-Kontaktadresse liefern im PasswordResetService

## Place in the sequence

- **Blocked by:** T1 — Reset-Spalten an users per Migration anlegen und in der UserEntity abbilden · T2 — Uhr, Fristen-Prädikate und Reset-Token als reine Bausteine bauen
- **Blocks:** T4 — Offene Anfragen auflisten, Reset-Link erzeugen und Anfrage verwerfen im PasswordResetService
- **Wave:** 2 — braucht die Spalten aus T1 und die Prädikate aus T2
- **Lane:** teilt `backend/src/user/password-reset/password-reset.service.spec.ts, backend/src/user/password-reset/password-reset.service.ts` mit T4; teilt `backend/src/user/password-reset/password-reset.service.spec.ts, backend/src/user/password-reset/password-reset.service.ts` mit T5 — serialisiert.

## Why (user story)

> **As a** Teilnehmer
> **I want** über „Passwort vergessen?“ auf dem Login meine E-Mail eingeben und sehen, wie ich den Admin erreiche
> **So that** der Admin weiß, dass ich einen Passwort-Reset brauche
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

Diese Aufgabe liefert die Backend-Logik von US-01: Account per E-Mail ohne Groß-/Kleinschreibung finden, die Reset-Anfrage speichern bzw. auffrischen und die Admin-Kontaktadresse aus der Konfiguration lesen. Außerdem legt sie den Service und die Fehlerklassen an, die T4–T6 weiterverwenden.

## Inlined context

> ```text
> sequenceDiagram
>     Reset->>DB: sucht Accounts mit dieser E-Mail ohne Groß-/Kleinschreibung
>     alt genau ein Account
>         Reset->>DB: setzt letzte Anfrage auf jetzt, erste Anfrage nur ohne offene Anfrage
>         Note over Reset,DB: Link-Spalten bleiben unberührt, ein gültiger Link bleibt gültig (AC-06)
>         Reset-->>Frontend: Anfrage eingegangen
>     else kein Account
>         Reset-->>Frontend: kein Account mit dieser E-Mail
>     else mehrere Accounts
>         Reset-->>Frontend: Treffer nicht eindeutig
>     end
> ```
>
> — `sad.md §6, Critical flow 1, backend steps, abridged` · full text: [sad.md](../sad.md)

> | Anfrage, keine offene Anfrage (AC-01) | `resetFirstRequestedAt = resetLastRequestedAt = now`; Link-Spalten unberührt, ein noch gültiger Link bleibt erhalten |
> | Anfrage, offene Anfrage vorhanden (AC-06) | nur `resetLastRequestedAt = now` |
>
> — `data-model.md §Entities, Zustandsübergänge rows 1–2, verbatim` · full text: [data-model.md](../data-model.md)

> | E-Mail-Vergleich | Nur in der Reset-Anfrage ohne Groß-/Kleinschreibung (`lower()` auf beiden Seiten); mehrere Treffer → kein Speichern, Verweis an den Admin (AC-05); Login und Registrierung bleiben unverändert (Spec §3) |
> | Logging | Nest-Logger; Ereignisse Reset-Anfrage, Link erzeugt, Anfrage verworfen, Passwort gesetzt mit Account-ID bzw. Admin-ID; nie Token, Link, Hash oder Passwort |
> | Error handling | Nest-`HttpException`-Subklassen mit kurzem englischem Text; jeder ungültige Reset-Link (abgelaufen, benutzt, ersetzt, verworfen, unbekannt) ergibt **denselben** Fehler ohne Grund (AC-15, AC-17) |
>
> — `sad.md §8, Crosscutting concepts, rows E-Mail-Vergleich + Logging + Error handling, verbatim` · full text: [sad.md](../sad.md)

> Die Admin-Kontaktadresse kommt aus der Backend-Umgebungsvariable `PASSWORD_RESET_ADMIN_CONTACT` (über `ConfigService`, wie beim Push-Public-Key) und wird über einen öffentlichen Lese-Endpoint ans Formular geliefert; ist sie leer, zeigt das Formular nur den Messenger-Hinweis (AC-02).
>
> — `sad.md §5, Building block view, abridged` · full text: [sad.md](../sad.md)

> 2. **Error code ↔ repo error definition** *(core)* — ✓ mit Vermerk: Das Repo hat keine Fehler-Registry, nur `HttpException`-Subklassen mit englischem Text. Die sechs `password_reset.*`-Codes sind der Vorschlag dieses Vertrags; `implement` legt sie als Konstanten im Modul `user/password-reset` an.
>
> — `contracts/api-sync-report.md §B Drift checklist, item 2, verbatim` · full text: [api-sync-report.md](../contracts/api-sync-report.md)

> **Hard rule:** - **Persistence / DB access:** `@InjectRepository` direkt im Service (`backend/src/tip/tip.service.ts:20-27`). Komplexere Abfragen laufen über den QueryBuilder (`backend/src/bonus/bonus.service.ts:464`).
>
> — `docs/architecture-map.md §Conventions, Persistence / DB access, abridged` · full text: [architecture-map.md](../../../architecture-map.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) ·
[openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

| Column | Type | Constraints | Change |
|---|---|---|---|
| `email` | varchar | ohne UNIQUE | read-only (Vergleich per `lower()`) |
| `resetFirstRequestedAt` | timestamptz | NULL | written (nur ohne offene Anfrage) |
| `resetLastRequestedAt` | timestamptz | NULL | written (immer `now`) |
| `resetTokenHash`, `resetTokenExpiresAt` | — | — | read-only (nur für das Prädikat „offen“, nie geschrieben) |

— `data-model.md §Entities + Access patterns, Reset-Anfrage stellen, abridged` · full text: [data-model.md](../data-model.md)

## API contract

Der Service liefert die Ergebnisse dieser beiden Operationen; Controller und HTTP-Mapping folgen in T6.

- `GET /password-reset/contact` → `200` `PasswordResetContact { adminContact: string | null }` — `null`, wenn `PASSWORD_RESET_ADMIN_CONTACT` leer oder nicht gesetzt.
- `POST /password-reset/requests` `{ email }` → `204` (neu oder aufgefrischt, beide gleich) · errors: `404 password_reset.account_not_found` („No account with this email“), `409 password_reset.account_ambiguous` („Email matches more than one account“).
- Fehler-Envelope `Error { code, message, details? }`, `additionalProperties: false`; Codes: `password_reset.validation_failed | account_not_found | account_ambiguous | request_not_open | request_not_linkable | link_invalid`.

— `contracts/openapi.yaml, operationIds getPasswordResetContact + requestPasswordReset + schema Error, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-01 (US-01) — happy path

> **Given** ein Besucher kennt die E-Mail-Adresse seines Accounts, auch in anderer Groß-/Kleinschreibung, und für den Account gibt es keine offene Reset-Anfrage
> **When** er auf dem Login „Passwort vergessen?“ wählt und diese E-Mail absendet
> **Then** das System speichert eine Reset-Anfrage für genau diesen Account und bestätigt, dass die Anfrage eingegangen ist und er sich jetzt beim Admin melden soll
>
> — `spec.md §5, AC-01, verbatim` · full text: [spec.md](../spec.md)

### AC-02 (US-01) — happy path

> **Given** ein Besucher öffnet das Formular „Passwort vergessen?“
> **When** das Formular angezeigt wird
> **Then** er sieht die konfigurierte Admin-Kontaktadresse und den Hinweis auf die Messenger-Gruppe; ist keine Kontaktadresse konfiguriert, sieht er nur den Messenger-Hinweis
>
> — `spec.md §5, AC-02, verbatim` · full text: [spec.md](../spec.md)

### AC-03 (US-01) — error

> **Given** ein Besucher gibt eine formal gültige E-Mail ein, zu der es keinen Account gibt
> **When** er das Formular absendet
> **Then** das System speichert keine Reset-Anfrage und teilt ihm mit, dass es keinen Account mit dieser E-Mail gibt und er sich registrieren kann
>
> — `spec.md §5, AC-03, verbatim` · full text: [spec.md](../spec.md)

### AC-05 (US-01) — error

> **Given** zur eingegebenen E-Mail passen ohne Berücksichtigung der Groß-/Kleinschreibung mehrere Accounts
> **When** der Besucher das Formular absendet
> **Then** das System speichert keine Reset-Anfrage und bittet ihn, sich direkt beim Admin zu melden
>
> — `spec.md §5, AC-05, verbatim` · full text: [spec.md](../spec.md)

### AC-06 (US-01) — domain invariant

> **Given** für den Account gibt es bereits eine offene Reset-Anfrage
> **When** der Teilnehmer erneut eine Reset-Anfrage für dieselbe E-Mail absendet
> **Then** das System legt keine zweite Anfrage an (höchstens eine offene Reset-Anfrage je Account), setzt den Zeitpunkt der letzten Anfrage auf jetzt, behält den Zeitpunkt der ersten Anfrage bei und zeigt dieselbe Bestätigung wie bei einer neuen Anfrage; ein bereits erzeugter, noch gültiger Reset-Link bleibt gültig
>
> — `spec.md §5, AC-06, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] `password-reset.errors.ts`: Konstanten der sechs Codes + `PasswordResetException extends HttpException` mit Body `{ code, message, details? }`; Fabriken für `accountNotFound()` (404), `accountAmbiguous()` (409), `requestNotOpen()` (409), `requestNotLinkable()` (409), `linkInvalid()` (410), `validationFailed(fields)` (400). Texte exakt wie in den OpenAPI-Beispielen.
- [ ] `password-reset.service.ts`: `@Injectable() PasswordResetService` mit `@InjectRepository(UserEntity)`, `ConfigService`, `@Inject(CLOCK)` und Nest-`Logger`.
- [ ] `getContact()` → `{ adminContact }`, getrimmt, leer → `null`.
- [ ] `requestReset(email)`: Treffer per QueryBuilder `lower(user.email) = lower(:email)` mit `addSelect` der Reset-Spalten; 0 → `accountNotFound`, >1 → `accountAmbiguous`, 1 → mit `isRequestOpen` (T2) entscheiden, ob `resetFirstRequestedAt` gesetzt wird; Link-Spalten nie anfassen; Log „reset requested“ mit Account-ID.
- [ ] Specs in `password-reset.service.spec.ts` mit `getRepositoryToken(UserEntity)`-Mock (Vorbild `backend/src/bonus/bonus.service.spec.ts:17-24`) und fixierter Uhr.

## Edge cases

| Case | Behaviour |
|---|---|
| `User@Example.test` eingegeben, gespeichert `user@example.test` | genau ein Treffer, Anfrage gespeichert (AC-01) |
| Anfrage offen, erneute Anfrage | nur `resetLastRequestedAt = now`, `resetFirstRequestedAt` bleibt; gültiger Link bleibt (AC-06) |
| alte Anfrage abgelaufen (> 7 d, kein gültiger Link), erneute Anfrage | gilt als neue Anfrage: beide Zeitpunkte = `now` |
| zwei Accounts `User@example.test` / `user@example.test` | `409 account_ambiguous`, nichts gespeichert (AC-05) |
| kein Account | `404 account_not_found`, nichts gespeichert (AC-03) |
| `PASSWORD_RESET_ADMIN_CONTACT` = `"  "` oder fehlt | `adminContact: null` (AC-02) |
| Logging | Logzeile enthält nur die Account-ID, nicht die eingegebene E-Mail |

## Definition of Done

- [ ] Unit-Tests in `password-reset.service.spec.ts` für jede Zeile der Edge-Case-Tabelle laufen grün (`cd backend && npm test`)
- [ ] ein Test belegt, dass bei AC-06 kein Link-Feld im Update vorkommt
- [ ] every Hard Rule inlined above still holds (kein Token/Hash im Log, Fehler als `HttpException`-Subklassen)
- [ ] lint + vet clean (`npm run lint`, `npm run build`)
