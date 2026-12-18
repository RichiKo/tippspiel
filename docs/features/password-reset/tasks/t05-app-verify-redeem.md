---
id: T5
title: "Reset-Link prüfen und per bedingtem UPDATE einlösen im PasswordResetService"
layer: "app"
deps: ["T4"]
blocks: ["T6"]
acs: ["AC-13", "AC-14", "AC-15", "AC-17"]
files_hint: ["backend/src/user/password-reset/password-reset.service.ts", "backend/src/user/password-reset/password-reset.service.spec.ts"]
owner: "Richard Kolyadko"
estimate: "M"
context_budget: "M"   # measured: 81 inlined lines
status: "done"
step: "COMMIT"
---

# T5 — Reset-Link prüfen und per bedingtem UPDATE einlösen im PasswordResetService

## Place in the sequence

- **Blocked by:** T4 — Offene Anfragen auflisten, Reset-Link erzeugen und Anfrage verwerfen im PasswordResetService
- **Blocks:** T6 — PasswordResetController mit DTOs, Validierung und Admin-Guards anlegen und im UserModule registrieren
- **Wave:** 4 — erweitert den Service aus T4 (gleiche Datei)
- **Lane:** teilt `backend/src/user/password-reset/password-reset.service.spec.ts, backend/src/user/password-reset/password-reset.service.ts` mit T3; teilt `backend/src/user/password-reset/password-reset.service.spec.ts, backend/src/user/password-reset/password-reset.service.ts` mit T4 — serialisiert.

## Why (user story)

> **As a** Teilnehmer
> **I want** über den Reset-Link ein neues Passwort setzen
> **So that** ich wieder Zugang zu meinem Account habe
>
> — `spec.md §4, US-05, verbatim` · full text: [spec.md](../spec.md)

Diese Aufgabe liefert die Backend-Logik von US-05: Link prüfen beim Öffnen und neues Passwort atomar setzen, sodass der Link verbraucht und die Anfrage erledigt ist.

## Inlined context

> ```text
> sequenceDiagram
>     Reset->>DB: sucht Account per SHA-256 des Tokens mit Ablauf nach jetzt
>     alt Link gültig
>         Reset->>Reset: prüft Länge 8 bis 72 Zeichen und Wiederholung, hasht mit bcrypt
>         Reset->>DB: bedingtes UPDATE setzt Passwort und leert Link und Anfrage, nur wenn Hash passt und Link nicht abgelaufen
>         Note over Reset,DB: Anfrage gilt als erledigt, auch wenn ihre letzte Anfrage älter als 7 Tage ist (AC-13)
>         alt eine Zeile geändert
>             Reset-->>Frontend: Erfolg mit gespeicherter E-Mail
>         else keine Zeile geändert
>             Reset-->>Frontend: Link ungültig
>         end
>     else Link ungültig
>         Reset-->>Frontend: Link ungültig
>     end
> ```
>
> — `sad.md §6, Critical flow 3, backend steps, abridged` · full text: [sad.md](../sad.md)

> S->>S: prüft Länge 8 bis 72 Zeichen und Wiederholung vor jedem Datenbankzugriff
>
> — `sad.md §6, Ablauf 8, step 5, verbatim` · full text: [sad.md](../sad.md)

> | Password hashing | Das neue Passwort hasht der `PasswordResetService` selbst mit bcrypt (Cost 10, wie der Entity-Hook), bevor er das bedingte UPDATE ausführt — Entity-Hooks laufen bei QueryBuilder-Updates nicht |
> | Error handling | Nest-`HttpException`-Subklassen mit kurzem englischem Text; jeder ungültige Reset-Link (abgelaufen, benutzt, ersetzt, verworfen, unbekannt) ergibt **denselben** Fehler ohne Grund (AC-15, AC-17) |
>
> — `sad.md §8, Crosscutting concepts, rows Password hashing + Error handling, verbatim` · full text: [sad.md](../sad.md)

> **Chosen:** Option 1. Das bedingte UPDATE macht das Einlösen atomar: Ein zweiter, gleichzeitiger Versuch findet keine passende Zeile mehr und bekommt dieselbe Meldung wie ein ungültiger Link (AC-15).
>
> — `adr/0004-conditional-update-and-read-time-deadlines.md §Decision outcome, Chosen, abridged` · full text: [ADR-0004](../adr/0004-conditional-update-and-read-time-deadlines.md)

> | bcrypt verarbeitet nur 72 Byte; ein Passwort mit 72 Zeichen inklusive Umlauten oder anderen Mehrbyte-Zeichen ist länger und wird beim Hashen abgeschnitten (Spec AC-14 zählt Zeichen) | Low | Hinnehmen; […] |
>
> — `sad.md §11, Risks, row bcrypt 72 Byte, abridged` · full text: [sad.md](../sad.md)

> **Hard rule:** | Logging | […] nie Token, Link, Hash oder Passwort |
>
> — `sad.md §8, Crosscutting concepts, row Logging, abridged` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) ·
[openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

> | Einlösen (AC-13) | `password` (bcrypt) und alle vier Spalten NULL, in einem bedingten UPDATE nur bei passendem Hash und `resetTokenExpiresAt > now` (ADR-0004) |
>
> - Link prüfen und einlösen (Ablauf 3): Suche bzw. bedingtes UPDATE per `resetTokenHash` → `IDX_users_reset_token_hash`.
>
> — `data-model.md §Entities, Zustandsübergänge row 5 + Access patterns, verbatim` · full text: [data-model.md](../data-model.md)

## API contract

Der Service liefert die Ergebnisse; Controller und DTOs folgen in T6.

- `POST /password-reset/link/verify` `{ token }` → `204` · errors: `410 password_reset.link_invalid` („Reset link is invalid or expired“).
- `POST /password-reset/link/redeem` `{ token, newPassword, newPasswordRepeat }` → `200` `PasswordResetRedeemed { email }` (gespeicherte Schreibweise) · errors: `400 password_reset.validation_failed` mit `details.fields[].reason` ∈ `password_too_short | password_too_long | password_mismatch` (mehrere gleichzeitig möglich), `410 password_reset.link_invalid`.
- Eingabe-`token` bewusst ohne `pattern`: ein fehlerhafter Token ergibt `link_invalid`, nicht `validation_failed` (AC-15).

— `contracts/openapi.yaml, operationIds verifyPasswordResetLink + redeemPasswordResetLink, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-13 (US-05) — happy path

> **Given** ein Teilnehmer öffnet einen gültigen Reset-Link
> **When** er ein neues Passwort und dessen Wiederholung eingibt und speichert
> **Then** das System setzt das neue Passwort, bestätigt den Erfolg mit der am Account gespeicherten E-Mail und einem Weg zum Login, der Link ist verbraucht, und die Reset-Anfrage dieses Links ist erledigt, auch wenn ihre letzte Anfrage älter als 7 Tage ist
>
> — `spec.md §5, AC-13, verbatim` · full text: [spec.md](../spec.md)

### AC-14 (US-05) — error

> **Given** ein Teilnehmer ist im Formular eines gültigen Reset-Links
> **When** er ein Passwort mit weniger als 8 oder mehr als 72 Zeichen eingibt oder die Wiederholung nicht übereinstimmt
> **Then** das System speichert nichts, zeigt den konkreten Grund, und der Link bleibt gültig; weitere Passwortregeln gibt es nicht, auch das bisherige Passwort ist erlaubt
>
> — `spec.md §5, AC-14, verbatim` · full text: [spec.md](../spec.md)

### AC-15 (US-05) — domain invariant

> **Given** ein Reset-Link ist älter als 6 Stunden, wurde schon benutzt, durch einen neueren ersetzt oder seine Anfrage wurde verworfen
> **When** jemand diesen Link öffnet
> **Then** das System zeigt kein Passwort-Formular, sondern die Meldung, dass der Link ungültig oder abgelaufen ist und er sich beim Admin melden soll, ohne den genauen Grund zu nennen; allein das Erreichen der 7 Tage der Reset-Anfrage macht einen innerhalb seiner 6 Stunden liegenden Link nicht ungültig
>
> — `spec.md §5, AC-15, verbatim` · full text: [spec.md](../spec.md)

### AC-17 (US-05) — domain invariant

> **Given** ein Teilnehmer hat das Formular eines gültigen Reset-Links geöffnet, und der Link ist danach abgelaufen, durch einen neueren ersetzt oder seine Anfrage wurde verworfen
> **When** er ein gültiges neues Passwort eingibt und speichert
> **Then** das System prüft den Link erneut, speichert nichts und zeigt dieselbe Meldung wie in AC-15
>
> — `spec.md §5, AC-17, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] `verify(token)`: Hash per `hashResetToken`, Suche `WHERE resetTokenHash = :hash AND resetTokenExpiresAt > :now`; kein Treffer → `linkInvalid()`.
- [ ] `redeem(token, newPassword, newPasswordRepeat)`: zuerst Länge (8–72 Zeichen) und Gleichheit prüfen und **alle** verletzten Gründe als `validationFailed([...])` werfen, ohne DB-Zugriff; dann `bcrypt.hash(newPassword, 10)`; dann **ein** UPDATE `SET password, reset* = NULL WHERE resetTokenHash = :hash AND resetTokenExpiresAt > :now` mit `RETURNING email` (bzw. QueryBuilder `.returning('email')`); `affected === 0` → `linkInvalid()`; Log „password reset completed“ mit Account-ID.
- [ ] Specs in `password-reset.service.spec.ts` ergänzen (fixierte Uhr, Mock auf QueryBuilder; bcrypt-Hash wird mit `compare` geprüft).

## Edge cases

| Case | Behaviour |
|---|---|
| Token unbekannt, fehlerhaft, abgelaufen, schon benutzt, ersetzt oder verworfen | immer `410 link_invalid`, gleicher Text, kein Grund (AC-15) |
| Link bei Öffnen gültig, beim Speichern abgelaufen/ersetzt/verworfen | UPDATE trifft 0 Zeilen → `410 link_invalid`, Passwort unverändert (AC-17) |
| zwei gleichzeitige Redeems | genau einer ändert eine Zeile, der andere `410` (Integration in T7) |
| Passwort 7 bzw. 73 Zeichen | `400` mit `password_too_short` bzw. `password_too_long`, kein DB-Zugriff, Link bleibt gültig (AC-14) |
| Wiederholung abweichend und zu kurz | `400` mit beiden Gründen |
| neues = bisheriges Passwort | erlaubt (AC-14) |
| letzte Anfrage > 7 d, Link gültig | Einlösen gelingt, Anfrage erledigt (AC-13) |

## Definition of Done

- [ ] Unit-Tests für jede Zeile der Edge-Case-Tabelle (ohne Parallelität) laufen grün (`cd backend && npm test`)
- [ ] ein Test belegt: bei ungültigem Passwort wird das Repository nicht aufgerufen
- [ ] ein Test belegt: Logger-Argumente enthalten weder Token, Hash noch Passwort (QG-1d)
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean (`npm run lint`, `npm run build`)
