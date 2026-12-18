---
id: T32
title: "p95-Werte der Latenz-Anleitung mit dem Migrations-Aufbau neu messen"
layer: "tests"
deps: ["T31"]
blocks: []
acs: []
files_hint: ["backend/test/password-reset.latency.e2e-spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18-2 G-06"
status: "done"
step: "COMMIT"
---

# T32 — p95-Werte der Latenz-Anleitung mit dem Migrations-Aufbau neu messen

## Place in the sequence

- **Blocked by:** T31
- **Blocks:** —
- **Origin:** Fix-Task aus dem Review vom 2026-12-18, Runde 2 (G-06), Entscheidung „Fix now“.

## Review finding

> ### G-06 [stage-2] p95-Messwerte in der Latenz-Anleitung stammen vom alten Aufbau — **Fix now**
>
> - Fundstellen: `backend/test/password-reset.latency.e2e-spec.ts:40`
> - AC: n/a (Spec §6 NFR, F-11)
> - Befund: Die Werte (4.6 ms / 68.1 ms) stammen aus a41b099, gemessen mit `TYPEORM_SYNCHRONIZE`, ohne Index und CHECKs und vor dem zusätzlichen Lesezugriff aus F-12. Die Anleitung beschreibt inzwischen den Aufbau über Migrationen.
> - Vorschlag: mit dem neuen Aufbau neu messen und mit Datum eintragen, oder die Zeile als „vor F-11/F-12 gemessen“ kennzeichnen.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18-2.md, G-06, verbatim` · full text: [review-2026-12-18-2.md](../_review/review-2026-12-18-2.md)

## Acceptance criteria

— (kein AC; Qualitäts-Finding)

## Edge cases

Messung nur gegen den Wegwerf-Stack aus der Anleitung (localhost). Gelingt die Messung lokal nicht, die alte Zeile als „vor F-11/F-12 gemessen“ kennzeichnen.

## Definition of Done

- [ ] Die Zeile „Measured run“ trägt neu gemessene Werte mit Datum und Aufbau (Migrationen, Index, CHECKs, Vorab-Prüfung), oder sie ist eindeutig als veraltet gekennzeichnet. Wegwerf-Container sind entfernt.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npx jest`, `npx eslint <geänderte Dateien>` ohne `--fix`, `npx tsc --noEmit`; Backend-E2E gegen Wegwerf-Postgres, wenn Backend-Dateien betroffen; Frontend: `npx ng test --watch=false --browsers=ChromeHeadless`, `npx tsc --noEmit -p tsconfig.app.json` und `-p tsconfig.spec.json`).
