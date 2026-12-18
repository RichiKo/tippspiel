---
id: T29
title: "7-Tage-Grenze in requestReset gegen echte DB und im Unit-Test absichern"
layer: "tests"
deps: []
blocks: ["T30"]
acs: ["AC-06"]
files_hint: ["backend/test/password-reset.e2e-spec.ts", "backend/src/user/password-reset/password-reset.service.spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18-2 G-02"
status: "done"
step: "COMMIT"
---

# T29 — 7-Tage-Grenze in requestReset gegen echte DB und im Unit-Test absichern

## Place in the sequence

- **Blocked by:** —
- **Blocks:** T30
- **Origin:** Fix-Task aus dem Review vom 2026-12-18, Runde 2 (G-02), Entscheidung „Fix now“.

## Review finding

> ### G-02 [stage-1] 7-Tage-Grenze in `requestReset` nach dem F-08-Fix ungetestet — **Fix now**
>
> - Fundstellen: `backend/src/user/password-reset/password-reset.service.ts:79`; Tests `password-reset.service.spec.ts:113-155`, `backend/test/password-reset.e2e-spec.ts:230-269`
> - AC: AC-06 (Definition „offen“ aus AC-07/AC-10)
> - Befund: T16 hat den Unit-Test „abgelaufene Anfrage (>7 Tage, kein gültiger Link) zählt als neu“ entfernt. Die neuen Unit-Tests prüfen nur Textfragmente des CASE und den Parameter `now`, nicht `cutoff` und die Operatoren. Die E2E-Fälle decken nur „verworfen → neu“ und „offen → first bleibt“ ab. Ein falscher Operator oder Cutoff bliebe grün. Das ist kein Wiederaufrollen von F-01, sondern eine Lücke, die der Fix erzeugt hat.
> - Vorschlag: Zwei E2E-Fälle gegen echte DB: (a) letzte Anfrage vor 8 Tagen ohne Link → `first = last = now`; (b) letzte Anfrage vor 8 Tagen mit gültigem Link → `first` bleibt, Link-Spalten unverändert. Alternativ Unit-Test auf `cutoff = now − 7d` und die Operatoren.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18-2.md, G-02, verbatim` · full text: [review-2026-12-18-2.md](../_review/review-2026-12-18-2.md)

## Acceptance criteria

> ### AC-06 (US-01) — domain invariant
>
> **Given** für den Account gibt es bereits eine offene Reset-Anfrage
> **When** der Teilnehmer erneut eine Reset-Anfrage für dieselbe E-Mail absendet
> **Then** das System legt keine zweite Anfrage an (höchstens eine offene Reset-Anfrage je Account), setzt den Zeitpunkt der letzten Anfrage auf jetzt, behält den Zeitpunkt der ersten Anfrage bei und zeigt dieselbe Bestätigung wie bei einer neuen Anfrage; ein bereits erzeugter, noch gültiger Reset-Link bleibt gültig
>
> — `spec.md §5, AC-06, verbatim`

## Edge cases

(a) letzte Anfrage vor 8 Tagen, kein Link → neue Anfrage: first = last = jetzt. (b) letzte Anfrage vor 8 Tagen, Link noch gültig → first bleibt, Link-Spalten unverändert. (c) letzte Anfrage vor 6 Tagen, kein Link → first bleibt. Unit: Parameter cutoff = now − 7 Tage und die Operatoren `>=` / `>` im CASE.

## Definition of Done

- [ ] E2E-Fälle (a)–(c) gegen PostgreSQL grün; Unit-Test prüft cutoff = now − 7d und die Vergleichsoperatoren des CASE-Prädikats. Ein falscher Operator oder Cutoff macht mindestens einen Test rot.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npx jest`, `npx eslint <geänderte Dateien>` ohne `--fix`, `npx tsc --noEmit`; Backend-E2E gegen Wegwerf-Postgres, wenn Backend-Dateien betroffen; Frontend: `npx ng test --watch=false --browsers=ChromeHeadless`, `npx tsc --noEmit -p tsconfig.app.json` und `-p tsconfig.spec.json`).
