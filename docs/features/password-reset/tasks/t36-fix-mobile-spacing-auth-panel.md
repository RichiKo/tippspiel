---
id: T36
title: "Mobile Abstände für Admin-Seite und Auth-Panel, .auth-panel nur einmal definieren"
layer: "ui"
deps: ["T35"]
blocks: ["T37"]
acs: []
files_hint: ["frontend/src/app/password-reset/components/reset-requests-admin/reset-requests-admin.component.scss", "frontend/src/app/auth/components/_auth-shared.scss", "frontend/src/app/auth/components/_auth-panel.scss", "frontend/src/app/auth/components/auth-landing.component.scss"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18-2 G-09"
status: "done"
step: "COMMIT"
---

# T36 — Mobile Abstände für Admin-Seite und Auth-Panel, .auth-panel nur einmal definieren

## Place in the sequence

- **Blocked by:** T35
- **Blocks:** T37
- **Origin:** Fix-Task aus dem Review vom 2026-12-18, Runde 2 (G-09), Entscheidung „Fix now“.

## Review finding

> ### G-09 [stage-2] Admin-Seite und Auth-Panel verkleinern die Abstände mobil nicht — **Fix now**
>
> - Fundstellen: `frontend/src/app/password-reset/components/reset-requests-admin/reset-requests-admin.component.scss:5-9`; `frontend/src/app/auth/components/_auth-shared.scss:43-49`; `auth-landing.component.scss:117`; Vorbild: `ranking.component.scss:117-143`, `bonus-overview.component.scss:215-247`, `auth-landing.component.scss:211-213`
> - AC: n/a
> - Befund: Die Admin-Seite behält mobil `--ts-space-6` plus Card-Padding `lg`, vergleichbare Seiten gehen auf `--ts-space-4` bzw. 10px. `.auth-panel` behält mobil 32px, die Landing-Seite geht auf 20px/16px. `.auth-panel` ist zweimal definiert, mit abweichenden Werten.
> - Vorschlag: `@media`-Blöcke (max-width 767px und 430px) wie bei ranking bzw. auth-landing übernehmen; `.auth-panel` nur im Partial definieren und auth-landing darauf umstellen.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18-2.md, G-09, verbatim` · full text: [review-2026-12-18-2.md](../_review/review-2026-12-18-2.md)

## Acceptance criteria

— (kein AC; Qualitäts-Finding)

## Edge cases

auth-landing darf die Klassen aus _auth-shared (.auth-page mit max-width) nicht erben: das Panel kommt als Mixin aus einem eigenen Partial ohne CSS-Ausgabe.

## Definition of Done

- [ ] Admin-Seite: @media 767px → padding --ts-space-4, 430px → --ts-space-3 (wie ranking/bonus-overview). .auth-panel-Stil steht genau einmal (Mixin in _auth-panel.scss), genutzt von _auth-shared und auth-landing, inkl. mobilem Padding wie auf der Landing-Seite.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npx jest`, `npx eslint <geänderte Dateien>` ohne `--fix`, `npx tsc --noEmit`; Backend-E2E gegen Wegwerf-Postgres, wenn Backend-Dateien betroffen; Frontend: `npx ng test --watch=false --browsers=ChromeHeadless`, `npx tsc --noEmit -p tsconfig.app.json` und `-p tsconfig.spec.json`).
