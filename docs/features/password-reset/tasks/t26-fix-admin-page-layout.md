---
id: T26
title: "Admin-Übersicht ans Seitenmuster anpassen, Tabelle mobil scrollbar"
layer: "ui"
deps: ["T25"]
blocks: []
acs: []
files_hint: ["frontend/src/app/password-reset/components/reset-requests-admin/"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18 F-15"
status: "done"
step: "COMMIT"
---

# T26 — Admin-Übersicht ans Seitenmuster anpassen, Tabelle mobil scrollbar

## Place in the sequence

- **Blocked by:** T25
- **Blocks:** —
- **Origin:** Fix-Task aus dem Review vom 2026-12-18 (F-15), Entscheidung „Fix now“.

## Review finding

> ### F-15 [stage-2] Admin-Seite weicht vom Seitenmuster ab, Tabelle ohne mobilen Überlauf — **Fix now**
>
> - Fundstellen: `frontend/src/app/password-reset/components/reset-requests-admin/reset-requests-admin.component.html:1`, `:43`; `reset-requests-admin.component.scss:8`; Vorbild: `ranking.component.scss:5`, `bonus-overview.component.scss:5`
> - AC: n/a
> - Befund: Kein `<section class="*-view">` mit `max-width` und `padding: var(--ts-space-6)`, kein `ui-card`, die fünfspaltige Tabelle hat kein `overflow-x: auto`, die Paddings sind fest in px gesetzt.
> - Vorschlag: Wrapper und Card wie bei ranking/bonus-overview, Tabelle in einen Container mit `overflow-x: auto`, Abstände über `--ts-space-*`.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18.md, F-15, verbatim` · full text: [review-2026-12-18.md](../_review/review-2026-12-18.md)

## Acceptance criteria

_Kein AC — Qualitäts-Fix aus Stage 2 des Reviews._

## Edge cases

Vorbild: ranking.component.scss:5, bonus-overview.component.scss:5. Keine festen px-Paddings mehr.

## Definition of Done

- [ ] Wrapper <section class="reset-requests-view"> mit max-width und padding: var(--ts-space-6), Inhalt in ui-card wie ranking/bonus-overview, Tabelle in einem Container mit overflow-x: auto, Abstände über --ts-space-*. Bestehende Specs grün, ein Test prüft Wrapper und Scroll-Container.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npm test`, `npm run lint`, `npx tsc --noEmit`; Frontend: `npm test -- --watch=false`, `npx tsc --noEmit -p tsconfig.app.json`).
