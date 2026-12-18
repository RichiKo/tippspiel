---
id: T24
title: "Admin-Aktionen „Link erzeugen“ und „Verwerfen“ während des Requests sperren"
layer: "ui"
deps: []
blocks: ["T25"]
acs: ["AC-09", "AC-11"]
files_hint: ["frontend/src/app/password-reset/components/reset-requests-admin/"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18 F-13"
status: "done"
step: "COMMIT"
---

# T24 — Admin-Aktionen „Link erzeugen“ und „Verwerfen“ während des Requests sperren

## Place in the sequence

- **Blocked by:** —
- **Blocks:** T25
- **Origin:** Fix-Task aus dem Review vom 2026-12-18 (F-13), Entscheidung „Fix now“.

## Review finding

> ### F-13 [stage-2] Admin-Aktionen „Link erzeugen“ / „Verwerfen“ während des Requests nicht gesperrt — **Fix now**
>
> - Fundstellen: `frontend/src/app/password-reset/components/reset-requests-admin/reset-requests-admin.component.ts:67-70`; `reset-requests-admin.component.html:73-85`
> - AC: AC-09, AC-11
> - Befund: Ein Doppelklick schickt zwei POSTs, der zweite entwertet den ersten (AC-11). Kommen die Antworten in anderer Reihenfolge an, zeigt und kopiert der Admin einen schon ersetzten Link.
> - Vorschlag: Signal `busyUserId`, damit `[disabled]` setzen und in `createLink`/`confirmDiscard` früh zurückkehren. Spec-Fall „Doppelklick → ein Request“.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18.md, F-13, verbatim` · full text: [review-2026-12-18.md](../_review/review-2026-12-18.md)

## Acceptance criteria

> ### AC-09 (US-03) — happy path
>
> **Given** ein Account hat eine linkfähige Reset-Anfrage (offen, letzte Anfrage höchstens 7 Tage her)
> **When** der Admin dafür einen Reset-Link erzeugt
> **Then** das System zeigt den Link mit einer Kopierfunktion und dem Ablaufzeitpunkt, der 6 Stunden nach der Erzeugung liegt; der Link wird nur dieses eine Mal angezeigt, und um ihn erneut zu schicken, erzeugt der Admin einen neuen Link, solange die Anfrage linkfähig ist (AC-11)
>
> — `spec.md §5, AC-09, verbatim`

> ### AC-11 (US-03) — domain invariant
>
> **Given** für einen Account mit linkfähiger Reset-Anfrage wurde bereits ein noch gültiger Reset-Link erzeugt
> **When** der Admin für denselben Account einen neuen Reset-Link erzeugt
> **Then** der vorherige Link ist sofort ungültig (höchstens ein gültiger Reset-Link je Account), und nur der neue funktioniert
>
> — `spec.md §5, AC-11, verbatim`

## Edge cases

Nach Erfolg und nach Fehler wird busyUserId zurückgesetzt. Andere Zeilen bleiben bedienbar.

## Definition of Done

- [ ] Ein Signal busyUserId sperrt beide Schaltflächen des betroffenen Accounts per [disabled], createLink und confirmDiscard kehren früh zurück, solange ein Request läuft. Spec: Doppelklick auf „Link erzeugen“ → genau ein POST.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npm test`, `npm run lint`, `npx tsc --noEmit`; Frontend: `npm test -- --watch=false`, `npx tsc --noEmit -p tsconfig.app.json`).
