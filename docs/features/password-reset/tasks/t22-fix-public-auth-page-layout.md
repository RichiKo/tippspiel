---
id: T22
title: "Seitenlayout für „Passwort vergessen?“ und „Passwort setzen“ im Stil der Auth-Seiten, Stile zusammenführen"
layer: "ui"
deps: ["T20", "T21"]
blocks: ["T23"]
acs: []
files_hint: ["frontend/src/app/auth/components/forgot-password/forgot-password.component.scss", "frontend/src/app/auth/components/forgot-password/forgot-password.component.html", "frontend/src/app/auth/components/reset-password/reset-password.component.scss", "frontend/src/app/auth/components/reset-password/reset-password.component.html", "frontend/src/app/auth/components/auth-landing.component.scss", "frontend/src/app/auth/components/login/login.component.scss"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18 F-07"
status: "done"
step: "COMMIT"
---

# T22 — Seitenlayout für „Passwort vergessen?“ und „Passwort setzen“ im Stil der Auth-Seiten, Stile zusammenführen

## Place in the sequence

- **Blocked by:** T20, T21
- **Blocks:** T23
- **Origin:** Fix-Task aus dem Review vom 2026-12-18 (F-07), Entscheidung „Fix now“.

## Review finding

> ### F-07 [stage-2] Öffentliche Seiten „Passwort vergessen?“ und „Passwort setzen“ ohne Seitenlayout, Stile dreifach kopiert — **Fix now**
>
> - Fundstellen: `frontend/src/app/auth/components/forgot-password/forgot-password.component.scss:1`, `:19`, `:27`; `frontend/src/app/auth/components/reset-password/reset-password.component.html:1`; `reset-password.component.scss:12`, `:23`; Vorbild: `auth-landing.component.scss:117`, `login.component.scss:16`, `:40`
> - AC: n/a
> - Befund: Kein Wrapper, keine Card, kein Padding, keine `max-width`. Das Formular läuft bis an den Rand. `.auth-submit` und `.auth-error` sind dreifach kopiert.
> - Vorschlag: Container im Stil von `.auth-panel` bzw. `ui-card` mit `max-width` und `margin: 0 auto`, doppelte Stile an einer Stelle zusammenführen.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18.md, F-07, verbatim` · full text: [review-2026-12-18.md](../_review/review-2026-12-18.md)

## Acceptance criteria

_Kein AC — Qualitäts-Fix aus Stage 2 des Reviews._

## Edge cases

Vorbild: auth-landing.component.scss:117, login.component.scss:16 und :40. Nur Design-Tokens (--ts-space-* usw.), keine festen px-Abstände. Login-Optik darf sich nicht ändern.

## Definition of Done

- [ ] Beide Seiten haben einen Container im Stil von .auth-panel bzw. ui-card mit max-width und margin: 0 auto; .auth-submit und .auth-error sind nur noch an einer Stelle definiert (gemeinsames Partial oder bestehende globale Auth-Stile) statt dreifach. Bestehende Komponententests bleiben grün; ein Test prüft den Container.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npm test`, `npm run lint`, `npx tsc --noEmit`; Frontend: `npm test -- --watch=false`, `npx tsc --noEmit -p tsconfig.app.json`).
