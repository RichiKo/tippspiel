---
id: T30
title: "E2E-Interleave-Fall: Verwerfen zwischen Lesen und UPDATE in requestReset"
layer: "tests"
deps: ["T29"]
blocks: []
acs: ["AC-06"]
files_hint: ["backend/test/password-reset.e2e-spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18-2 G-04"
status: "done"
step: "COMMIT"
---

# T30 — E2E-Interleave-Fall: Verwerfen zwischen Lesen und UPDATE in requestReset

## Place in the sequence

- **Blocked by:** T29
- **Blocks:** —
- **Origin:** Fix-Task aus dem Review vom 2026-12-18, Runde 2 (G-04), Entscheidung „Fix now“.

## Review finding

> ### G-04 [stage-2] F-08-E2E-Test unterscheidet alte und neue Implementierung nicht — **Fix now**
>
> - Fundstellen: `backend/test/password-reset.e2e-spec.ts:230-268`
> - AC: AC-06
> - Befund: Die Fälle laufen nacheinander. „Anfrage → Verwerfen → Anfrage“ wäre auch mit dem alten Lesen-dann-Schreiben grün. Das eigentliche Problem, ein Verwerfen oder Einlösen zwischen SELECT und UPDATE, prüft der Test nicht. Der Fix ist nur über den SQL-Text-Matcher im Unit-Test belegt.
> - Vorschlag: Interleave-Fall ergänzen (z. B. Lesen per Spy umhüllen und dazwischen per SQL verwerfen; erwartet 204 und `first = last = now` ohne CHK-Verletzung) oder den Testtitel auf das abschwächen, was er prüft.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18-2.md, G-04, verbatim` · full text: [review-2026-12-18-2.md](../_review/review-2026-12-18-2.md)

## Acceptance criteria

> ### AC-06 (US-01) — domain invariant
>
> **Given** für den Account gibt es bereits eine offene Reset-Anfrage
> **When** der Teilnehmer erneut eine Reset-Anfrage für dieselbe E-Mail absendet
> **Then** das System legt keine zweite Anfrage an (höchstens eine offene Reset-Anfrage je Account), setzt den Zeitpunkt der letzten Anfrage auf jetzt, behält den Zeitpunkt der ersten Anfrage bei und zeigt dieselbe Bestätigung wie bei einer neuen Anfrage; ein bereits erzeugter, noch gültiger Reset-Link bleibt gültig
>
> — `spec.md §5, AC-06, verbatim`

## Edge cases

Das Lesen des Accounts per Spy umhüllen, danach per SQL die Reset-Spalten leeren (Verwerfen), dann erst das UPDATE laufen lassen. Erwartet: 204, first = last = jetzt, keine CHK-Verletzung. Mit der alten Lesen-dann-Schreiben-Implementierung wäre der Fall 500.

## Definition of Done

- [ ] Ein E2E-Fall erzwingt das Verwerfen zwischen Lesen und UPDATE und erwartet 204 mit first = last; der bisherige sequenzielle Fall heißt so, wie er prüft.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npx jest`, `npx eslint <geänderte Dateien>` ohne `--fix`, `npx tsc --noEmit`; Backend-E2E gegen Wegwerf-Postgres, wenn Backend-Dateien betroffen; Frontend: `npx ng test --watch=false --browsers=ChromeHeadless`, `npx tsc --noEmit -p tsconfig.app.json` und `-p tsconfig.spec.json`).
