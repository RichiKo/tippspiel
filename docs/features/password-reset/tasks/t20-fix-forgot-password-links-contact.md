---
id: T20
title: "Formular „Passwort vergessen?“: Link zur Registrierung und Admin-Kontakt in beiden Zuständen"
layer: "ui"
deps: []
blocks: ["T22"]
acs: ["AC-01", "AC-02", "AC-03"]
files_hint: ["frontend/src/app/auth/components/forgot-password/", "frontend/src/app/auth/components/auth-landing.component.ts", "frontend/src/app/auth/components/auth-landing.component.html", "frontend/src/app/auth/components/auth-landing.component.spec.ts"]
owner: "Richard Kolyadko"
estimate: "M"
origin: "review-2026-12-18 F-03, F-04"
status: "done"
step: "COMMIT"
---

# T20 — Formular „Passwort vergessen?“: Link zur Registrierung und Admin-Kontakt in beiden Zuständen

## Place in the sequence

- **Blocked by:** —
- **Blocks:** T22
- **Origin:** Fix-Task aus dem Review vom 2026-12-18 (F-03, F-04), Entscheidung „Fix now“.

## Review finding

> ### F-03 [stage-1] Link „Neu registrieren“ führt zum Login statt zur Registrierung — **Fix now**
>
> - Fundstellen: `frontend/src/app/auth/components/forgot-password/forgot-password.component.html:31`; `frontend/src/app/auth/components/auth-landing.component.ts:15`
> - AC: AC-03
> - Befund: `routerLink="/"` öffnet die Landing-Seite mit `showLogin = true`. Der Komponententest prüft nur, dass der Link existiert. Auch der Stage-2-Frontend-Reviewer meldete diesen Punkt.
> - Vorschlag: Modus übergeben (z. B. `?mode=register`), den `AuthLandingComponent` auswertet. Test: danach erscheint `RegisterComponent`.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> ### F-04 [stage-1] Admin-Kontakt und Messenger-Hinweis verschwinden nach dem Absenden — **Fix now**
>
> - Fundstellen: `frontend/src/app/auth/components/forgot-password/forgot-password.component.html:4-13`
> - AC: AC-01, AC-02 (US-01)
> - Befund: Kontakt und Hinweis stehen nur im `@else`-Zweig. Im Zustand `submitted()` fehlt genau die Angabe, wie der Admin erreichbar ist. Die Beschriftung „Admin-Kontakt: …“ steht nur im `aria-label` eines `<p>` ohne Rolle. Auch der Stage-2-Frontend-Reviewer meldete diesen Punkt.
> - Vorschlag: Kontakt und Hinweis in beiden Zuständen anzeigen, die Beschriftung als sichtbaren Text rendern, AC-01-Komponententest erweitern.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18.md, F-03, F-04, verbatim` · full text: [review-2026-12-18.md](../_review/review-2026-12-18.md)

## Acceptance criteria

> ### AC-01 (US-01) — happy path
>
> **Given** ein Besucher kennt die E-Mail-Adresse seines Accounts, auch in anderer Groß-/Kleinschreibung, und für den Account gibt es keine offene Reset-Anfrage
> **When** er auf dem Login „Passwort vergessen?“ wählt und diese E-Mail absendet
> **Then** das System speichert eine Reset-Anfrage für genau diesen Account und bestätigt, dass die Anfrage eingegangen ist und er sich jetzt beim Admin melden soll
>
> — `spec.md §5, AC-01, verbatim`

> ### AC-02 (US-01) — happy path
>
> **Given** ein Besucher öffnet das Formular „Passwort vergessen?“
> **When** das Formular angezeigt wird
> **Then** er sieht die konfigurierte Admin-Kontaktadresse und den Hinweis auf die Messenger-Gruppe; ist keine Kontaktadresse konfiguriert, sieht er nur den Messenger-Hinweis
>
> — `spec.md §5, AC-02, verbatim`

> ### AC-03 (US-01) — error
>
> **Given** ein Besucher gibt eine formal gültige E-Mail ein, zu der es keinen Account gibt
> **When** er das Formular absendet
> **Then** das System speichert keine Reset-Anfrage und teilt ihm mit, dass es keinen Account mit dieser E-Mail gibt und er sich registrieren kann
>
> — `spec.md §5, AC-03, verbatim`

## Edge cases

Ohne konfigurierte Kontaktadresse nur der Messenger-Hinweis (AC-02), in beiden Zuständen. AuthLanding ohne Query-Parameter bleibt beim Login (bestehendes Verhalten).

## Definition of Done

- [ ] „Neu registrieren“ öffnet die Registrierung (z. B. routerLink="/" mit queryParams mode=register, ausgewertet in AuthLandingComponent → RegisterComponent sichtbar); Admin-Kontakt und Messenger-Hinweis stehen im Ausgangs- und im Bestätigungszustand, die Beschriftung „Admin-Kontakt: …“ ist sichtbarer Text statt nur aria-label. Komponententests prüfen beides.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npm test`, `npm run lint`, `npx tsc --noEmit`; Frontend: `npm test -- --watch=false`, `npx tsc --noEmit -p tsconfig.app.json`).
