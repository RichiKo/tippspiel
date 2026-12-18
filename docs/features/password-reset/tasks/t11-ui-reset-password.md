---
id: T11
title: "Seite hinter dem Reset-Link zum Setzen des neuen Passworts bauen"
layer: "ui"
deps: ["T9"]
blocks: ["T14"]
acs: ["AC-13", "AC-14", "AC-15", "AC-17"]
files_hint: ["frontend/src/app/auth/components/reset-password/"]
owner: "Richard Kolyadko"
estimate: "M"
context_budget: "M"   # measured: 74 inlined lines
status: "done"
step: "COMMIT"
---

# T11 — Seite hinter dem Reset-Link zum Setzen des neuen Passworts bauen

## Place in the sequence

- **Blocked by:** T9 — Frontend-Client, Typen und alle i18n-Texte für den Passwort-Reset anlegen
- **Blocks:** T14 — Routen, Link „Passwort vergessen?“ im Login und Admin-Einstieg im Header verdrahten
- **Wave:** 2 — braucht Client und Texte aus T9; parallel zu T10 und T12
- **Lane:** eigene Lane.

## Why (user story)

> **As a** Teilnehmer
> **I want** über den Reset-Link ein neues Passwort setzen
> **So that** ich wieder Zugang zu meinem Account habe
>
> — `spec.md §4, US-05, verbatim` · full text: [spec.md](../spec.md)

Diese Aufgabe baut die Oberfläche von US-05: Link prüfen, Formular zeigen, neues Passwort setzen. Die Route `/reset-password` setzt T14.

## Inlined context

> ```text
> Teilnehmer->>Frontend: öffnet Reset-Link
> Frontend->>Reset: prüft Token
> alt Link gültig
>     Frontend-->>Teilnehmer: Formular für neues Passwort
>     Teilnehmer->>Frontend: neues Passwort und Wiederholung
>     Frontend->>Reset: Passwort setzen mit Token
>     alt eine Zeile geändert
>         Frontend-->>Teilnehmer: Erfolg und Weg zum Login
>     else keine Zeile geändert
>         Frontend-->>Teilnehmer: Link ungültig oder abgelaufen, beim Admin melden
>     end
> else Link ungültig
>     Frontend-->>Teilnehmer: Link ungültig oder abgelaufen, beim Admin melden
> end
> ```
>
> — `sad.md §6, Critical flow 3, frontend steps, abridged` · full text: [sad.md](../sad.md)

> ```text
> alt Formular erkennt den Fehler
>     U-->>P: konkreter Grund, zu kurz, zu lang oder Wiederholung stimmt nicht
> else Eingabe erreicht das Backend trotzdem
>     U-->>P: konkreter Grund, Formular bleibt offen
> end
> ```
>
> — `sad.md §6, Ablauf 8, ui steps, abridged` · full text: [sad.md](../sad.md)

> | Token-Transport | Token nur im URL-Fragment des Links und im JSON-Body der Requests, nie in Pfad oder Query; die Seite entfernt ihn nach dem Lesen aus der Adresszeile |
>
> — `sad.md §8, Crosscutting concepts, row Token-Transport, abridged` · full text: [sad.md](../sad.md)

> | Reset-Link | Eine vom Admin erzeugte, einmal nutzbare und 6 Stunden gültige Adresse, über die ein Account ein neues Passwort setzt; Form `/reset-password#<token>` (ADR-0005). |
>
> — `sad.md §12, Glossary, Reset-Link, verbatim` · full text: [sad.md](../sad.md)

**Reuse (kein neues Primitive):** `ui-card`, `ui-button`, Material-Formfelder, Layout der Login-Komponente, `TranslatePipe`. Zustände: Prüfen · Formular · Speichern · Erfolg · Link ungültig.

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) ·
[openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

Über den Client aus T9: `verifyLink(token)` → `204` · `410 link_invalid` (auch `400` bei fehlendem Token → gleiche Ungültig-Meldung); `redeem(token, newPassword, newPasswordRepeat)` → `200 { email }` · `400 validation_failed` mit `password_too_short | password_too_long | password_mismatch`, `410 link_invalid`.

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

- [ ] `frontend/src/app/auth/components/reset-password/reset-password.component.{ts,html,scss}`: standalone; beim Start Token aus `window.location.hash` (ohne `#`) lesen, sofort `history.replaceState(null, '', location.pathname)`; Token nur im Komponenten-State halten, nie in Storage, Query oder Log.
- [ ] Kein Token → direkt Zustand „Link ungültig“, kein Request. Sonst `verifyLink`; `204` → Formular, jeder Fehler → „Link ungültig“.
- [ ] Formular `newPassword` (`Validators.minLength(8)`, `maxLength(72)`, required), `newPasswordRepeat` + Gruppen-Validator für Gleichheit; jede Verletzung mit eigenem Text.
- [ ] Speichern → `200` → Erfolg mit `email` aus der Antwort + Button/Link zum Login (`/`); `400` → Gründe am Feld, Formular bleibt; `410` → Zustand „Link ungültig“.
- [ ] `reset-password.component.spec.ts` (TestBed, `TranslateFakeLoader`, gemockter Client, gemocktes `location`/`history`).

## Edge cases

| Case | Behaviour |
|---|---|
| URL ohne Fragment | „Link ungültig oder abgelaufen, beim Admin melden“, kein Request |
| 7 / 73 Zeichen, Wiederholung abweichend | konkreter Grund, kein Request bzw. Gründe aus `400`; Link bleibt gültig (AC-14) |
| Link läuft zwischen Öffnen und Speichern ab | `410` → dieselbe Meldung wie beim Öffnen (AC-17) |
| Reload nach `replaceState` | Fragment ist weg → Zustand „Link ungültig“ (gewollt, kein Token in der History) |
| Doppelklick auf Speichern | Button während des Requests gesperrt |

## Definition of Done

- [ ] `cd frontend && npm test` grün; Specs decken jede Zeile der Edge-Case-Tabelle ab und prüfen, dass der Token nicht in `localStorage`/`sessionStorage` landet und `replaceState` aufgerufen wird
- [ ] every Hard Rule inlined above still holds (Token nur Fragment → Body)
- [ ] `cd frontend && npm run build` grün
