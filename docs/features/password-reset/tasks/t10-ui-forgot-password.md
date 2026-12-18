---
id: T10
title: "Formular „Passwort vergessen?“ als standalone Komponente bauen"
layer: "ui"
deps: ["T9"]
blocks: ["T14"]
acs: ["AC-01", "AC-02", "AC-03", "AC-04", "AC-05", "AC-06"]
files_hint: ["frontend/src/app/auth/components/forgot-password/"]
owner: "Richard Kolyadko"
estimate: "M"
context_budget: "M"   # measured: 83 inlined lines
status: "done"
step: "COMMIT"
---

# T10 — Formular „Passwort vergessen?“ als standalone Komponente bauen

## Place in the sequence

- **Blocked by:** T9 — Frontend-Client, Typen und alle i18n-Texte für den Passwort-Reset anlegen
- **Blocks:** T14 — Routen, Link „Passwort vergessen?“ im Login und Admin-Einstieg im Header verdrahten
- **Wave:** 2 — braucht Client und Texte aus T9; parallel zu T11 und T12
- **Lane:** eigene Lane.

## Why (user story)

> **As a** Teilnehmer
> **I want** über „Passwort vergessen?“ auf dem Login meine E-Mail eingeben und sehen, wie ich den Admin erreiche
> **So that** der Admin weiß, dass ich einen Passwort-Reset brauche
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

Diese Aufgabe baut die Oberfläche von US-01. Route und Link vom Login setzt T14.

## Inlined context

> ```text
> Teilnehmer->>Frontend: öffnet Passwort vergessen
> Frontend->>Reset: liest Admin-Kontaktadresse
> Reset-->>Frontend: Adresse oder leer
> Frontend-->>Teilnehmer: Formular mit Kontaktadresse und Messenger-Hinweis
> Teilnehmer->>Frontend: sendet E-Mail
> alt genau ein Account
>     Frontend-->>Teilnehmer: Bestätigung und Hinweis, sich beim Admin zu melden
> else kein Account
>     Frontend-->>Teilnehmer: Hinweis auf Registrierung
> else mehrere Accounts
>     Frontend-->>Teilnehmer: Bitte direkt beim Admin melden
> end
> ```
>
> — `sad.md §6, Critical flow 1, frontend steps, abridged` · full text: [sad.md](../sad.md)

> ```text
> alt Formular erkennt die ungültige Eingabe
>     U-->>P: Hinweis, dass eine gültige E-Mail-Adresse nötig ist
> else Eingabe erreicht das Backend trotzdem
>     U-->>P: Hinweis, dass eine gültige E-Mail-Adresse nötig ist
> end
> ```
>
> — `sad.md §6, Ablauf 5, ui steps, abridged` · full text: [sad.md](../sad.md)

> - **Component library / design system:** Angular Material, gebündelt in `frontend/src/app/material.module.ts`, plus die eigene `ui-lib` (`frontend/src/app/ui-lib/public-api.ts:1-5`) mit `ui-button` (Varianten primary/secondary/ghost/danger), `ui-card`, `ui-badge`, `ui-page-header` und lucide-Icons.
> - **State / data-fetching:** […] Formulare sind typed Reactive Forms mit `fb.nonNullable.group` (`frontend/src/app/auth/components/login/login.component.ts:38-52`).
> - **Closest UI precedent:** Öffentliche Formulare orientieren sich am Login (`frontend/src/app/auth/components/login/login.component.ts:16-60`) […]
>
> — `docs/architecture-map.md §Frontend / UI foundation, abridged` · full text: [architecture-map.md](../../../architecture-map.md)

**Reuse (kein neues Primitive):** `ui-card`, `ui-button` (primary), Angular-Material-Formfeld aus `material.module.ts`, Layout und SCSS-Muster der Login-Komponente, `TranslatePipe`. Kein `screens.md` vorhanden — Zustände dieser Seite: Laden der Kontaktadresse · Formular · Senden · Bestätigung · Fehler (kein Account / mehrdeutig / ungültig / generisch).

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) ·
[openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

Über den Client aus T9: `getContact()` → `{ adminContact: string | null }`; `requestReset(email)` → `204` · errors: `400 validation_failed` (`email_invalid`/`required`), `404 account_not_found`, `409 account_ambiguous`.

— `contracts/openapi.yaml, operationIds getPasswordResetContact + requestPasswordReset, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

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

### AC-04 (US-01) — error

> **Given** ein Besucher gibt etwas ein, das keine gültige E-Mail-Adresse ist, oder lässt das Feld leer
> **When** er das Formular absendet
> **Then** das System nimmt die Eingabe nicht an und zeigt, dass eine gültige E-Mail-Adresse nötig ist
>
> — `spec.md §5, AC-04, verbatim` · full text: [spec.md](../spec.md)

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

- [ ] `frontend/src/app/auth/components/forgot-password/forgot-password.component.{ts,html,scss}`: standalone, `fb.nonNullable.group({ email: ['', [Validators.required, Validators.email]] })`, State als Signals (`contact`, `submitting`, `submitted`, `errorKey`).
- [ ] Beim Start `getContact()`; mit Adresse: Kontaktadresse + Messenger-Hinweis, ohne: nur Messenger-Hinweis. Fehler beim Laden → nur Messenger-Hinweis.
- [ ] Absenden nur bei gültigem Formular; `204` → Formular ausblenden, Bestätigung zeigen (gleich für neu und aufgefrischt); `404` → Meldung + Link zur Registrierung (Startseite `/`); `409` → „direkt beim Admin melden“; `400` → Feldfehler aus `reasons`.
- [ ] Link „zurück zum Login“.
- [ ] `forgot-password.component.spec.ts` mit TestBed, `TranslateFakeLoader` (Vorbild `login.component.spec.ts`) und gemocktem Client.

## Edge cases

| Case | Behaviour |
|---|---|
| leeres Feld / `abc` | Absenden gesperrt bzw. Feldfehler „gültige E-Mail-Adresse nötig“, kein Request (AC-04) |
| Eingabe `User@Example.test` | unverändert senden; Vergleich macht das Backend (AC-01) |
| zweites Absenden bei offener Anfrage | gleiche Bestätigung wie beim ersten Mal (AC-06) |
| `adminContact: null` | nur Messenger-Hinweis (AC-02) |
| Doppelklick | während `submitting` Button gesperrt |

## Definition of Done

- [ ] `cd frontend && npm test` grün; Specs decken jede Zeile der Edge-Case-Tabelle und die Antworten 204/400/404/409 ab
- [ ] nur vorhandene Primitive genutzt (ui-lib, Material), keine neuen Texte außerhalb des Key-Satzes aus T9
- [ ] every Hard Rule inlined above still holds
- [ ] `cd frontend && npm run build` grün
