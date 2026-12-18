---
id: T6
title: "PasswordResetController mit DTOs, Validierung und Admin-Guards anlegen und im UserModule registrieren"
layer: "ports"
deps: ["T5"]
blocks: ["T7", "T8", "T15"]
acs: ["AC-04", "AC-08"]
files_hint: ["backend/src/user/password-reset/password-reset.controller.ts", "backend/src/user/password-reset/password-reset.controller.spec.ts", "backend/src/user/password-reset/dto/", "backend/src/user/user.module.ts"]
owner: "Richard Kolyadko"
estimate: "M"
context_budget: "M"   # measured: 72 inlined lines
status: "done"
step: "COMMIT"
---

# T6 — PasswordResetController mit DTOs, Validierung und Admin-Guards anlegen und im UserModule registrieren

## Place in the sequence

- **Blocked by:** T5 — Reset-Link prüfen und per bedingtem UPDATE einlösen im PasswordResetService
- **Blocks:** T7 — Backend-E2E-Tests für Berechtigung, Login nach Reset, paralleles Einlösen und Datenschutz schreiben · T8 — Latenz-Test für Reset-Anfrage sowie Link prüfen und Passwort setzen gegen die lokale Docker-Umgebung schreiben · T15 — API-, ERD- und Deployment-Doku für den Passwort-Reset nachziehen
- **Wave:** 5 — braucht den vollständigen Service aus T3–T5
- **Lane:** eigene Lane.

## Why (user story)

> **As a** Teilnehmer
> **I want** über „Passwort vergessen?“ auf dem Login meine E-Mail eingeben und sehen, wie ich den Admin erreiche
> **So that** der Admin weiß, dass ich einen Passwort-Reset brauche
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

> **As a** Admin
> **I want** alle offenen Reset-Anfragen mit Account und Zeitpunkt sehen
> **So that** ich weiß, welche Anfragen offen sind und für welche Accounts ich einen Reset-Link erzeugen darf
>
> — `spec.md §4, US-02, verbatim` · full text: [spec.md](../spec.md)

Diese Aufgabe macht den Service über HTTP erreichbar: öffentliche Routen für Teilnehmer (US-01, US-05), Admin-Routen nur mit Admin-Rolle (US-02 bis US-04), Eingabeprüfung mit dem Fehler-Envelope des Vertrags.

## Inlined context

> ```text
> backend/src/user/
> ├── password-reset/
> │   ├── password-reset.controller.ts   öffentlich: Anfrage stellen, Kontaktadresse lesen, Link prüfen, Passwort setzen
> │   │                                  Admin (AuthGuard + AdminGuard): Anfragen sehen, Link erzeugen, Anfrage verwerfen
> │   ├── dto/                           Anfrage (E-Mail), neues Passwort + Wiederholung, Token
> └── user.module.ts                     registriert PasswordResetController + PasswordResetService
> ```
>
> — `sad.md §5, Internal decomposition, abridged` · full text: [sad.md](../sad.md)

> | Authentication | Globale `AuthMiddleware` liest `Authorization: Bearer` und setzt `req.user`; öffentlich ohne Anmeldung: Reset-Anfrage stellen, Admin-Kontaktadresse lesen, Reset-Link prüfen, neues Passwort setzen |
> | Authorization | Reset-Anfragen sehen, Reset-Link erzeugen, Anfrage verwerfen nur mit `@UseGuards(AuthGuard, AdminGuard)` (Rolle admin oder super_admin); jeder Admin darf für jeden Account mit linkfähiger Reset-Anfrage einen Link erzeugen (Spec §6.1, owner-accepted) |
> | Validation | `ValidationPipe` mit `whitelist`, `forbidNonWhitelisted`, `transform` am `PasswordResetController`; E-Mail per `@IsEmail`, neues Passwort 8 bis 72 Zeichen (`@MinLength(8)`, `@MaxLength(72)`), Wiederholung muss übereinstimmen; keine weiteren Regeln, das bisherige Passwort ist erlaubt (AC-04, AC-14) |
> | Token-Transport | Token nur im URL-Fragment des Links und im JSON-Body der Requests, nie in Pfad oder Query; die Seite entfernt ihn nach dem Lesen aus der Adresszeile |
>
> — `sad.md §8, Crosscutting concepts, rows Authentication + Authorization + Validation + Token-Transport, verbatim` · full text: [sad.md](../sad.md)

> | Es gibt keine globale `ValidationPipe`; ein Controller ohne Pipe würde Zusatzfelder durchlassen (Ursache der Rollen-Lücke) | Low | Pipe mit `whitelist`/`forbidNonWhitelisted` am `PasswordResetController` (§8); E2E-Test mit unerlaubtem Zusatzfeld | Richard Kolyadko |
>
> — `sad.md §11, Risks, row ValidationPipe, verbatim` · full text: [sad.md](../sad.md)

> | `password_reset.validation_failed` | 400 | alle Endpoints mit Body bzw. `userId` | Ablauf 5, Ablauf 8; ValidationPipe mit `exceptionFactory`, `details.fields[].reason` |
>
> `details.fields[].reason` für AC-14: `password_too_short`, `password_too_long`, `password_mismatch` (mehrere gleichzeitig möglich); für AC-04: `email_invalid` bzw. `required`.
>
> — `contracts/api-sync-report.md §Error codes, abridged` · full text: [api-sync-report.md](../contracts/api-sync-report.md)

> **Hard rule:** Controller sind dünn (`backend/src/tip/tip.controller.ts:24-32`). `ValidationPipe` gilt **pro Route oder Controller**, es gibt keine globale Pipe (`backend/src/main.ts`). Neuere Module nutzen `whitelist/forbidNonWhitelisted/transform` (`backend/src/notification/notification.controller.ts:23-31`), und neue Endpoints sollten dem folgen.
>
> — `docs/architecture-map.md §Conventions, Controller / Validierung, verbatim` · full text: [architecture-map.md](../../../architecture-map.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) ·
[openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

| operationId | Methode + Pfad | Zugriff | Erfolg | Fehler |
|---|---|---|---|---|
| `getPasswordResetContact` | `GET /password-reset/contact` | öffentlich | `200 PasswordResetContact` | — |
| `requestPasswordReset` | `POST /password-reset/requests` | öffentlich | `204` | `400 validation_failed`, `404 account_not_found`, `409 account_ambiguous` |
| `listPasswordResetRequests` | `GET /password-reset/requests` | Admin | `200 PasswordResetRequest[]` | `401`, `403` |
| `createPasswordResetLink` | `POST /password-reset/requests/{userId}/link` | Admin | `201 PasswordResetLink` | `400 validation_failed` (userId), `401`, `403`, `409 request_not_linkable` |
| `discardPasswordResetRequest` | `DELETE /password-reset/requests/{userId}` | Admin | `204` | `400 validation_failed` (userId), `401`, `403`, `409 request_not_open` |
| `verifyPasswordResetLink` | `POST /password-reset/link/verify` | öffentlich | `204` | `400 validation_failed` (token fehlt/kein String/Zusatzfeld), `410 link_invalid` |
| `redeemPasswordResetLink` | `POST /password-reset/link/redeem` | öffentlich | `200 PasswordResetRedeemed` | `400 validation_failed`, `410 link_invalid` |

- `userId`: Pfadparameter, positive Ganzzahl (`users.id`); sonst `400` mit `{ field: "userId", reason: "invalid" }`.
- `401`/`403` kommen aus den gemeinsamen Guards mit Nests Standard-Body (`NestHttpError { statusCode, message, error? }`), nicht aus dem Reset-Envelope.
- `reason`-Enum: `required | not_allowed | invalid | email_invalid | password_too_short | password_too_long | password_mismatch`.

— `contracts/openapi.yaml, paths + components.responses + schema ValidationDetails, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-04 (US-01) — error

> **Given** ein Besucher gibt etwas ein, das keine gültige E-Mail-Adresse ist, oder lässt das Feld leer
> **When** er das Formular absendet
> **Then** das System nimmt die Eingabe nicht an und zeigt, dass eine gültige E-Mail-Adresse nötig ist
>
> — `spec.md §5, AC-04, verbatim` · full text: [spec.md](../spec.md)

### AC-08 (US-02, US-03, US-04) — authorization

> **Given** ein angemeldeter Teilnehmer ohne Admin-Rolle oder ein nicht angemeldeter Besucher
> **When** er versucht, die Reset-Anfragen zu sehen, einen Reset-Link zu erzeugen oder eine Anfrage zu verwerfen
> **Then** das System verweigert die Aktion, zeigt keine Anfragen an und erzeugt keinen Link, denn nur ein Admin darf Resets auslösen
>
> — `spec.md §5, AC-08, verbatim` · full text: [spec.md](../spec.md)

Die fachlichen ACs der einzelnen Operationen (AC-01 bis AC-17) sind im Service (T3–T5) getestet; hier gilt: Der Controller reicht Service-Ergebnisse und -Fehler unverändert mit dem Status aus der Tabelle durch.

## Checklist

- [ ] `dto/`: `CreatePasswordResetRequestDto { @IsEmail() email }`, `VerifyPasswordResetLinkDto { @IsString() @IsNotEmpty() token }`, `RedeemPasswordResetLinkDto { token; @IsString() @MinLength(8) @MaxLength(72) newPassword; @IsString() newPasswordRepeat }` + eigener Validator `@MatchesField('newPassword')` auf `newPasswordRepeat`, damit die Pipe alle Gründe gleichzeitig meldet (die Service-Prüfung aus T5 bleibt als Absicherung).
- [ ] `password-reset.controller.ts`: `@Controller('password-reset')`, `@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, exceptionFactory }))`; `exceptionFactory` mappt class-validator-Constraints auf `reason` (`isEmail → email_invalid`, `isNotEmpty/isDefined → required`, `whitelistValidation → not_allowed`, `minLength → password_too_short`, `maxLength → password_too_long`, `matchesField → password_mismatch`, sonst `invalid`) und wirft `validationFailed` aus T3.
- [ ] Admin-Routen mit `@UseGuards(AuthGuard, AdminGuard)` (Vorbild `backend/src/user/user.controller.ts:51`), Admin-ID per `@User('id')`; `userId` per `ParseIntPipe` mit `exceptionFactory` → `validationFailed([{ field: 'userId', reason: 'invalid' }])`, `min 1`.
- [ ] `@HttpCode` passend: `204` für requests-POST, verify, DELETE; `201` für link-POST; `200` für redeem.
- [ ] `backend/src/user/user.module.ts`: `PasswordResetController` und `PasswordResetService` + Clock-Provider registrieren; `ConfigModule` ist global (`backend/src/app.module.ts`), sonst importieren.
- [ ] `password-reset.controller.spec.ts`: Controller mit gemocktem Service; Pipe- und Guard-Verhalten per `Test.createTestingModule` + Supertest-freiem Aufruf oder per `app.getHttpServer()`.

## Edge cases

| Case | Behaviour |
|---|---|
| leeres `email`, `"abc"`, Feld fehlt | `400 validation_failed`, `reason` `required` bzw. `email_invalid` (AC-04) |
| Body mit Zusatzfeld (z. B. `role`) | `400 validation_failed`, `reason: not_allowed` |
| Admin-Route ohne Token | `401` (AuthGuard), Service nicht aufgerufen (AC-08) |
| Admin-Route mit Teilnehmer-Token | `403` (AdminGuard), Service nicht aufgerufen (AC-08) |
| `userId` = `abc`, `0`, `-1` | `400`, `field: userId`, `reason: invalid` |
| Token in Query oder Pfad | nicht vorgesehen; nur im Body (ADR-0005) |

## Definition of Done

- [ ] Controller-Unit-Tests für jede Zeile der Edge-Case-Tabelle und für den Erfolgsstatus jeder Operation laufen grün (`cd backend && npm test`)
- [ ] App startet lokal (`npm run start`) und `GET /password-reset/contact` antwortet `200`
- [ ] every Hard Rule inlined above still holds (Pipe am Controller, Guards an allen drei Admin-Routen, Token nie in Pfad/Query)
- [ ] lint + vet clean (`npm run lint`, `npm run build`)
