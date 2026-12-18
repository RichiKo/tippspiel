---
id: T28
title: "Vertrag und Doku auf die Byte-Grenze (AC-14) und die Vorab-Prüfung in redeem nachziehen"
layer: "docs"
deps: []
blocks: []
acs: ["AC-14", "AC-17"]
files_hint: ["docs/features/password-reset/contracts/openapi.yaml", "docs/features/password-reset/sad.md", "backend/API.md", "docs/features/password-reset/test-plan.md", "backend/src/docs/password-reset-docs.spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18-2 G-01"
status: "done"
step: "COMMIT"
---

# T28 — Vertrag und Doku auf die Byte-Grenze (AC-14) und die Vorab-Prüfung in redeem nachziehen

## Place in the sequence

- **Blocked by:** —
- **Blocks:** —
- **Origin:** Fix-Task aus dem Review vom 2026-12-18, Runde 2 (G-01), Entscheidung „Fix now“.

## Review finding

> ### G-01 [stage-1] Vertrag und Doku zählen noch Zeichen, AC-14 zählt Bytes — **Fix now**
>
> - Fundstellen: `docs/features/password-reset/contracts/openapi.yaml:242`, `:463-464`; `sad.md:234`, `:338`, `:430`, `:511`; `backend/API.md:250`; `test-plan.md:68`
> - AC: AC-14 (auch AC-17: Ablaufbeschreibung)
> - Befund: `newPassword` hat `maxLength: 72`, das zählt in JSON Schema Zeichen. 72 × „ä“ ist laut Vertrag gültig, das Backend antwortet mit 400 `password_too_long`. sad.md nennt `@MaxLength(72)` als Prüfung, die Risiko-Zeile :511 („Spec AC-14 zählt Zeichen“) ist überholt. Die günstige Link-Prüfung vor bcrypt (F-12) fehlt in der Ablaufbeschreibung. Der verschobene Contract-Test (F-02) würde genau hier scheitern. Gemeldet von Stage 1 und Stage 2 Backend.
> - Vorschlag: openapi.yaml auf „8 Zeichen bis 72 Bytes (UTF-8)“ umstellen (`maxLength` entfernen oder als Obergrenze kennzeichnen), Vorab-Prüfung ergänzen; sad.md, API.md und test-plan.md (Byte-Fall) nachziehen.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18-2.md, G-01, verbatim` · full text: [review-2026-12-18-2.md](../_review/review-2026-12-18-2.md)

## Acceptance criteria

> ### AC-14 (US-05) — error
>
> **Given** ein Teilnehmer ist im Formular eines gültigen Reset-Links
> **When** er ein Passwort mit weniger als 8 Zeichen oder mehr als 72 Bytes (UTF-8, also höchstens 72 Zeichen ohne Umlaute, mit Umlauten weniger) eingibt oder die Wiederholung nicht übereinstimmt
> **Then** das System speichert nichts, zeigt den konkreten Grund, und der Link bleibt gültig; weitere Passwortregeln gibt es nicht, auch das bisherige Passwort ist erlaubt
>
> — `spec.md §5, AC-14, verbatim`

> ### AC-17 (US-05) — domain invariant
>
> **Given** ein Teilnehmer hat das Formular eines gültigen Reset-Links geöffnet, und der Link ist danach abgelaufen, durch einen neueren ersetzt oder seine Anfrage wurde verworfen
> **When** er ein gültiges neues Passwort eingibt und speichert
> **Then** das System prüft den Link erneut, speichert nichts und zeigt dieselbe Meldung wie in AC-15
>
> — `spec.md §5, AC-17, verbatim`

## Edge cases

`maxLength` in JSON Schema zählt Zeichen: entweder entfernen oder als reine Zeichen-Obergrenze belassen und die Byte-Grenze in der Beschreibung festhalten (`x-max-bytes: 72`). Keine Änderung am Code.

## Definition of Done

- [ ] openapi.yaml beschreibt newPassword als 8 Zeichen bis 72 Bytes (UTF-8) mit Reason password_too_long und erwähnt die günstige Link-Prüfung vor bcrypt; sad.md (§6/§8, Risiko-Zeile), backend/API.md und test-plan.md (Byte-Fall) sind nachgezogen. Der Doku-Spec prüft, dass API.md die Byte-Grenze nennt.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npx jest`, `npx eslint <geänderte Dateien>` ohne `--fix`, `npx tsc --noEmit`; Backend-E2E gegen Wegwerf-Postgres, wenn Backend-Dateien betroffen; Frontend: `npx ng test --watch=false --browsers=ChromeHeadless`, `npx tsc --noEmit -p tsconfig.app.json` und `-p tsconfig.spec.json`).
