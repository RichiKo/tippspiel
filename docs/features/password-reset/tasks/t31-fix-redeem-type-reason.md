---
id: T31
title: "Typfehler im Redeem-Body liefern genau einen Grund invalid"
layer: "ports"
deps: []
blocks: ["T32"]
acs: ["AC-14"]
files_hint: ["backend/src/user/password-reset/password-reset.controller.ts", "backend/src/user/password-reset/password-reset.controller.spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18-2 G-05"
status: "done"
step: "COMMIT"
---

# T31 — Typfehler im Redeem-Body liefern genau einen Grund invalid

## Place in the sequence

- **Blocked by:** —
- **Blocks:** T32
- **Origin:** Fix-Task aus dem Review vom 2026-12-18, Runde 2 (G-05), Entscheidung „Fix now“.

## Review finding

> ### G-05 [stage-2] Nicht-String-Passwort liefert zwei Gründe für dasselbe Feld — **Fix now**
>
> - Fundstellen: `backend/src/user/password-reset/dto/redeem-password-reset-link.dto.ts:10-14`; `backend/src/user/password-reset/password-reset.controller.ts:46-51`
> - AC: AC-14
> - Befund: `{ newPassword: 12345678, newPasswordRepeat: 12345678 }` liefert für `newPassword` die Gründe `invalid` und `password_too_short` gleichzeitig. Dieselbe Fehlerklasse wie F-09, nur für Typfehler. Fehlende, `null`- und leere Felder liefern korrekt nur `required`.
> - Vorschlag: In `collectFields` neben `required` auch `isString` → `invalid` exklusiv melden; Controller-Test mit numerischem Passwort.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18-2.md, G-05, verbatim` · full text: [review-2026-12-18-2.md](../_review/review-2026-12-18-2.md)

## Acceptance criteria

> ### AC-14 (US-05) — error
>
> **Given** ein Teilnehmer ist im Formular eines gültigen Reset-Links
> **When** er ein Passwort mit weniger als 8 Zeichen oder mehr als 72 Bytes (UTF-8, also höchstens 72 Zeichen ohne Umlaute, mit Umlauten weniger) eingibt oder die Wiederholung nicht übereinstimmt
> **Then** das System speichert nichts, zeigt den konkreten Grund, und der Link bleibt gültig; weitere Passwortregeln gibt es nicht, auch das bisherige Passwort ist erlaubt
>
> — `spec.md §5, AC-14, verbatim`

## Edge cases

`newPassword: 12345678` → nur `invalid` für newPassword. Fehlende/leere Felder weiterhin nur `required`. Gültige Strings mit Längenfehler weiterhin `password_too_short` / `password_too_long`.

## Definition of Done

- [ ] collectFields meldet je Feld höchstens einen Grund, wenn required oder isString verletzt ist (required vor invalid). Controller-Test mit numerischem Passwort.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npx jest`, `npx eslint <geänderte Dateien>` ohne `--fix`, `npx tsc --noEmit`; Backend-E2E gegen Wegwerf-Postgres, wenn Backend-Dateien betroffen; Frontend: `npx ng test --watch=false --browsers=ChromeHeadless`, `npx tsc --noEmit -p tsconfig.app.json` und `-p tsconfig.spec.json`).
