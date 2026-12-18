---
id: T34
title: "Während einer Admin-Aktion alle Aktionen sperren statt Klicks still zu verwerfen"
layer: "ui"
deps: []
blocks: ["T35"]
acs: ["AC-09", "AC-12"]
files_hint: ["frontend/src/app/password-reset/components/reset-requests-admin/reset-requests-admin.component.ts", "frontend/src/app/password-reset/components/reset-requests-admin/reset-requests-admin.component.html", "frontend/src/app/password-reset/components/reset-requests-admin/reset-requests-admin.component.spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18-2 G-08"
status: "done"
step: "COMMIT"
---

# T34 — Während einer Admin-Aktion alle Aktionen sperren statt Klicks still zu verwerfen

## Place in the sequence

- **Blocked by:** —
- **Blocks:** T35
- **Origin:** Fix-Task aus dem Review vom 2026-12-18, Runde 2 (G-08), Entscheidung „Fix now“.

## Review finding

> ### G-08 [stage-2] Sperre während einer Admin-Aktion verwirft Klicks in anderen Zeilen ohne Rückmeldung — **Fix now**
>
> - Fundstellen: `frontend/src/app/password-reset/components/reset-requests-admin/reset-requests-admin.component.ts:73`, `:121-123`; `reset-requests-admin.component.html:77`, `:85`; Spec `describe('busy row (T24)')`
> - AC: AC-09, AC-12
> - Befund: Der Guard `busyUserId() !== null` gilt für alle Zeilen, `[disabled]` sperrt nur die aktive Zeile. „Link erzeugen“ in einer anderen Zeile tut still nichts; bei „Verwerfen“ schließt der Dialog nach „Bestätigen“ ohne Request und ohne Meldung (`discardTarget` wird vor dem Guard geleert). Der Test „locks only that row“ schreibt dieses Verhalten fest.
> - Vorschlag: alle Aktions-Buttons sperren, solange eine Aktion läuft, oder echte Sperre pro Zeile (`Set<number>`); `[loading]` von `ui-button` nutzen; Test anpassen.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18-2.md, G-08, verbatim` · full text: [review-2026-12-18-2.md](../_review/review-2026-12-18-2.md)

## Acceptance criteria

> ### AC-09 (US-03) — happy path
>
> **Given** ein Account hat eine linkfähige Reset-Anfrage (offen, letzte Anfrage höchstens 7 Tage her)
> **When** der Admin dafür einen Reset-Link erzeugt
> **Then** das System zeigt den Link mit einer Kopierfunktion und dem Ablaufzeitpunkt, der 6 Stunden nach der Erzeugung liegt; der Link wird nur dieses eine Mal angezeigt, und um ihn erneut zu schicken, erzeugt der Admin einen neuen Link, solange die Anfrage linkfähig ist (AC-11)
>
> — `spec.md §5, AC-09, verbatim`

> ### AC-12 (US-04) — happy path
>
> **Given** ein Account hat eine offene Reset-Anfrage, eventuell schon mit erzeugtem Reset-Link
> **When** der Admin die Anfrage verwirft
> **Then** die Anfrage verschwindet aus der Übersicht, für den Account kann bis zu einer neuen Reset-Anfrage kein Link erzeugt werden, und ein bereits erzeugter Link ist ungültig
>
> — `spec.md §5, AC-12, verbatim`

## Edge cases

Läuft eine Aktion, sind „Link erzeugen“ und „Verwerfen“ in allen Zeilen deaktiviert; die aktive Zeile zeigt `[loading]`. Der Verwerfen-Dialog lässt sich währenddessen nicht öffnen. Nach Erfolg und Fehler wird wieder freigegeben.

## Definition of Done

- [ ] Solange busyUserId gesetzt ist, sind alle Aktions-Buttons disabled, die aktive Zeile zeigt loading; askDiscard kehrt früh zurück. Der Test „locks only that row“ ist ersetzt durch „locks all rows“ plus Fall „Dialog öffnet nicht während einer Aktion“.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npx jest`, `npx eslint <geänderte Dateien>` ohne `--fix`, `npx tsc --noEmit`; Backend-E2E gegen Wegwerf-Postgres, wenn Backend-Dateien betroffen; Frontend: `npx ng test --watch=false --browsers=ChromeHeadless`, `npx tsc --noEmit -p tsconfig.app.json` und `-p tsconfig.spec.json`).
