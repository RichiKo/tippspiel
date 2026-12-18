---
id: T37
title: "Auth-Formularstile im Partial zusammenführen, register darauf umstellen"
layer: "ui"
deps: ["T36"]
blocks: ["T38"]
acs: []
files_hint: ["frontend/src/app/auth/components/_auth-shared.scss", "frontend/src/app/auth/components/login/login.component.scss", "frontend/src/app/auth/components/reset-password/reset-password.component.scss", "frontend/src/app/auth/components/register/register.component.scss"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18-2 G-11"
status: "done"
step: "COMMIT"
---

# T37 — Auth-Formularstile im Partial zusammenführen, register darauf umstellen

## Place in the sequence

- **Blocked by:** T36
- **Blocks:** T38
- **Origin:** Fix-Task aus dem Review vom 2026-12-18, Runde 2 (G-11), Entscheidung „Fix now“.

## Review finding

> ### G-11 [stage-2] Auth-Stile nur zum Teil zusammengeführt — **Fix now**
>
> - Fundstellen: `frontend/src/app/auth/components/login/login.component.scss:3-24`; `frontend/src/app/auth/components/reset-password/reset-password.component.scss:3-18`; `frontend/src/app/auth/components/register/register.component.scss:49`, `:73`
> - AC: n/a
> - Befund: `.auth-form`, `.full-width` und `.auth-meta` stehen doppelt in login und reset-password, `.auth-meta` mit anderem `margin`. Register behält eigene Kopien von `.auth-submit` und `.auth-error`.
> - Vorschlag: Klassen ins Partial `_auth-shared.scss` ziehen, register darauf umstellen.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18-2.md, G-11, verbatim` · full text: [review-2026-12-18-2.md](../_review/review-2026-12-18-2.md)

## Acceptance criteria

— (kein AC; Qualitäts-Finding)

## Edge cases

login darf sich optisch nicht ändern (gleiche Werte übernehmen; .auth-meta von login gilt als Referenz). register nutzt .auth-page/.auth-panel nicht, nur .auth-submit/.auth-error.

## Definition of Done

- [ ] .auth-form, .full-width, .auth-meta, .auth-submit und .auth-error stehen nur noch im Partial; login, reset-password und register nutzen es. Keine Doppeldefinitionen mehr.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npx jest`, `npx eslint <geänderte Dateien>` ohne `--fix`, `npx tsc --noEmit`; Backend-E2E gegen Wegwerf-Postgres, wenn Backend-Dateien betroffen; Frontend: `npx ng test --watch=false --browsers=ChromeHeadless`, `npx tsc --noEmit -p tsconfig.app.json` und `-p tsconfig.spec.json`).
