---
id: T38
title: "Zustandswechsel auf „Passwort setzen“ für Screenreader ansagen"
layer: "ui"
deps: ["T37"]
blocks: []
acs: ["AC-14", "AC-15"]
files_hint: ["frontend/src/app/auth/components/reset-password/reset-password.component.html", "frontend/src/app/auth/components/reset-password/reset-password.component.spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18-2 G-12"
status: "done"
step: "COMMIT"
---

# T38 — Zustandswechsel auf „Passwort setzen“ für Screenreader ansagen

## Place in the sequence

- **Blocked by:** T37
- **Blocks:** —
- **Origin:** Fix-Task aus dem Review vom 2026-12-18, Runde 2 (G-12), Entscheidung „Fix now“.

## Review finding

> ### G-12 [stage-2] Zustandswechsel auf „Passwort setzen“ werden nicht angesagt — **Fix now**
>
> - Fundstellen: `frontend/src/app/auth/components/reset-password/reset-password.component.html:4-23`, `:49-55`
> - AC: AC-14, AC-15
> - Befund: Die Überschrift gibt es nur im Zustand `form`. „Link wird geprüft“, „ungültig“, „Fehler“ und „gespeichert“ haben weder Überschrift noch `role="status"`/`role="alert"`, die Fehlergründe sind nicht live. Screenreader bekommen die Wechsel nicht mit. Die Admin-Seite macht es richtig.
> - Vorschlag: `<h2>` außerhalb des `@switch`, `role="status"` für prüfen und Erfolg, `role="alert"` für `.auth-error`.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18-2.md, G-12, verbatim` · full text: [review-2026-12-18-2.md](../_review/review-2026-12-18-2.md)

## Acceptance criteria

> ### AC-14 (US-05) — error
>
> **Given** ein Teilnehmer ist im Formular eines gültigen Reset-Links
> **When** er ein Passwort mit weniger als 8 Zeichen oder mehr als 72 Bytes (UTF-8, also höchstens 72 Zeichen ohne Umlaute, mit Umlauten weniger) eingibt oder die Wiederholung nicht übereinstimmt
> **Then** das System speichert nichts, zeigt den konkreten Grund, und der Link bleibt gültig; weitere Passwortregeln gibt es nicht, auch das bisherige Passwort ist erlaubt
>
> — `spec.md §5, AC-14, verbatim`

> ### AC-15 (US-05) — domain invariant
>
> **Given** ein Reset-Link ist älter als 6 Stunden, wurde schon benutzt, durch einen neueren ersetzt oder seine Anfrage wurde verworfen
> **When** jemand diesen Link öffnet
> **Then** das System zeigt kein Passwort-Formular, sondern die Meldung, dass der Link ungültig oder abgelaufen ist und er sich beim Admin melden soll, ohne den genauen Grund zu nennen; allein das Erreichen der 7 Tage der Reset-Anfrage macht einen innerhalb seiner 6 Stunden liegenden Link nicht ungültig
>
> — `spec.md §5, AC-15, verbatim`

## Edge cases

Überschrift in allen Zuständen; prüfen und Erfolg mit role=status, ungültig/Fehler/Gründe mit role=alert.

## Definition of Done

- [ ] <h2> steht außerhalb des @switch; checking und success tragen role="status", .auth-error-Meldungen role="alert". Specs je Zustand.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npx jest`, `npx eslint <geänderte Dateien>` ohne `--fix`, `npx tsc --noEmit`; Backend-E2E gegen Wegwerf-Postgres, wenn Backend-Dateien betroffen; Frontend: `npx ng test --watch=false --browsers=ChromeHeadless`, `npx tsc --noEmit -p tsconfig.app.json` und `-p tsconfig.spec.json`).
