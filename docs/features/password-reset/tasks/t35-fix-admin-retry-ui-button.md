---
id: T35
title: "„Erneut laden“ auf der Admin-Seite als ui-button"
layer: "ui"
deps: ["T34"]
blocks: ["T36"]
acs: []
files_hint: ["frontend/src/app/password-reset/components/reset-requests-admin/reset-requests-admin.component.html", "frontend/src/app/password-reset/components/reset-requests-admin/reset-requests-admin.component.spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18-2 G-10"
status: "done"
step: "COMMIT"
---

# T35 — „Erneut laden“ auf der Admin-Seite als ui-button

## Place in the sequence

- **Blocked by:** T34
- **Blocks:** T36
- **Origin:** Fix-Task aus dem Review vom 2026-12-18, Runde 2 (G-10), Entscheidung „Fix now“.

## Review finding

> ### G-10 [stage-2] „Erneut laden“ auf der Admin-Seite ist ein nativer Button — **Fix now**
>
> - Fundstellen: `frontend/src/app/password-reset/components/reset-requests-admin/reset-requests-admin.component.html:35-37`
> - AC: n/a
> - Befund: Alle anderen Aktionen der Seite nutzen `ui-button`, der Retry-Button ist ein ungestylter `<button>`.
> - Vorschlag: `<ui-button size="sm" variant="secondary" (click)="reload()">`.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18-2.md, G-10, verbatim` · full text: [review-2026-12-18-2.md](../_review/review-2026-12-18-2.md)

## Acceptance criteria

— (kein AC; Qualitäts-Finding)

## Edge cases

Nur bei generischem Fehler sichtbar, wie bisher; Klick lädt neu.

## Definition of Done

- [ ] Der Retry ist `<ui-button size="sm" variant="secondary">`; Spec prüft, dass er ein ui-button ist und reload auslöst.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npx jest`, `npx eslint <geänderte Dateien>` ohne `--fix`, `npx tsc --noEmit`; Backend-E2E gegen Wegwerf-Postgres, wenn Backend-Dateien betroffen; Frontend: `npx ng test --watch=false --browsers=ChromeHeadless`, `npx tsc --noEmit -p tsconfig.app.json` und `-p tsconfig.spec.json`).
