---
id: T14
title: "Routen, Link „Passwort vergessen?“ im Login und Admin-Einstieg im Header verdrahten"
layer: "wiring"
deps: ["T10", "T11", "T13"]
blocks: []
acs: ["AC-01"]
files_hint: ["frontend/src/app/app.routes.ts", "frontend/src/app/auth/components/login/", "frontend/src/app/shared/components/header/"]
owner: "Richard Kolyadko"
estimate: "S"
context_budget: "S"   # measured: 39 inlined lines
status: "done"
step: "COMMIT"
---

# T14 — Routen, Link „Passwort vergessen?“ im Login und Admin-Einstieg im Header verdrahten

## Place in the sequence

- **Blocked by:** T10 — Formular „Passwort vergessen?“ als standalone Komponente bauen · T11 — Seite hinter dem Reset-Link zum Setzen des neuen Passworts bauen · T13 — Reset-Link erzeugen mit Kopierfunktion und Anfrage verwerfen in der Admin-Übersicht
- **Blocks:** — (Blatt im Graphen)
- **Wave:** 4 — verdrahtet die fertigen Komponenten aus T10, T11 und T13
- **Lane:** eigene Lane.

## Why (user story)

> **As a** Teilnehmer
> **I want** über „Passwort vergessen?“ auf dem Login meine E-Mail eingeben und sehen, wie ich den Admin erreiche
> **So that** der Admin weiß, dass ich einen Passwort-Reset brauche
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

Diese Aufgabe macht die drei Oberflächen erreichbar: den Einstieg „Passwort vergessen?“ auf dem Login (US-01), die Seite hinter dem Reset-Link und die Admin-Übersicht.

## Inlined context

> ```text
> frontend/src/app/auth/components/forgot-password/   öffentliches Formular „Passwort vergessen?“ (Link vom Login)
> frontend/src/app/auth/components/reset-password/    Seite hinter dem Reset-Link
> frontend/src/app/password-reset/                    Admin-Übersicht der Reset-Anfragen (lazy Route)
> ```
>
> — `sad.md §5, Internal decomposition, frontend lines, verbatim` · full text: [sad.md](../sad.md)

> Im Frontend sind alle Komponenten standalone und werden lazy per `loadComponent` geladen (`frontend/src/app/app.routes.ts:31-34`).
>
> — `docs/architecture-map.md §Conventions, Module wiring / registration, abridged` · full text: [architecture-map.md](../../../architecture-map.md)

> | Reset-Link | […] Form `/reset-password#<token>` (ADR-0005). |
>
> — `sad.md §12, Glossary, Reset-Link, abridged` · full text: [sad.md](../sad.md)

> | Eine alte PWA-Version im Service-Worker-Cache kennt die neuen Routen und Texte nicht | Low | Cache-Busting-Version in `app.config.ts:25` mit dem Release hochzählen (§7) | Richard Kolyadko |
>
> — `sad.md §11, Risks, row PWA-Cache, verbatim` · full text: [sad.md](../sad.md) (die Version zählt T9 hoch)

Beobachtung im Code: `AuthGuard` (`frontend/src/app/shared/guards/auth.guard.ts`) lässt nur `/` ohne Anmeldung durch und leitet sonst auf `/` um; die beiden öffentlichen Routen bekommen deshalb **keinen** `AuthGuard`. `{ path: '**', redirectTo: '' }` muss die letzte Route bleiben.

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) ·
[openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface.

## Acceptance criteria

### AC-01 (US-01) — happy path

> **Given** ein Besucher kennt die E-Mail-Adresse seines Accounts, auch in anderer Groß-/Kleinschreibung, und für den Account gibt es keine offene Reset-Anfrage
> **When** er auf dem Login „Passwort vergessen?“ wählt und diese E-Mail absendet
> **Then** das System speichert eine Reset-Anfrage für genau diesen Account und bestätigt, dass die Anfrage eingegangen ist und er sich jetzt beim Admin melden soll
>
> — `spec.md §5, AC-01, verbatim` · full text: [spec.md](../spec.md)

Hier gilt davon der Einstieg „auf dem Login ‚Passwort vergessen?‘ wählt“; das Absenden prüft T10.

## Checklist

- [ ] `frontend/src/app/app.routes.ts`: `forgot-password` → `ForgotPasswordComponent`, `reset-password` → `ResetPasswordComponent` (beide ohne Guard, `data: { seo: PRIVATE_SEO }` für `noindex`), `password-reset` → `ResetRequestsAdminComponent` mit `canActivate: [AuthGuard]`; alle per `loadComponent`, vor der `**`-Route.
- [ ] `frontend/src/app/auth/components/login/login.component.html`: Link „Passwort vergessen?“ (`auth.login.forgotPassword`) mit `routerLink="/forgot-password"`, neben dem bestehenden Registrieren-Link (`login.component.html:65`).
- [ ] `frontend/src/app/shared/components/header/`: Menüeintrag „Reset-Anfragen“ nur für Rolle `admin`/`super_admin` (aus `PersistingService.currentUser()`), Navigation wie `navigateToSettings()`.
- [ ] Specs: Router-Test für die drei Pfade, `login.component.spec.ts` (Link vorhanden), `header.component.spec.ts` (Eintrag nur für Admins).

## Edge cases

| Case | Behaviour |
|---|---|
| angemeldeter Teilnehmer öffnet `/reset-password#…` | Seite lädt trotzdem (kein Guard) |
| Teilnehmer ohne Admin-Rolle | kein Header-Eintrag; Direktaufruf `/password-reset` zeigt den 403-Hinweis aus T12 |
| nicht angemeldet, `/password-reset` | `AuthGuard` leitet auf `/` um |
| unbekannter Pfad | `**` leitet weiter auf `/` |

## Definition of Done

- [ ] `cd frontend && npm test` grün inklusive der neuen Router-, Login- und Header-Specs
- [ ] `cd frontend && npm run build` grün; die drei Komponenten liegen in eigenen Lazy-Chunks
- [ ] every Hard Rule inlined above still holds
