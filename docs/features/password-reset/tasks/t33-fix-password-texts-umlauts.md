---
id: T33
title: "Passwort-Hinweistexte korrekt formulieren und Umlaute im Block passwordReset vereinheitlichen"
layer: "ui"
deps: []
blocks: []
acs: ["AC-14"]
files_hint: ["frontend/src/assets/i18n/de.json", "frontend/src/assets/i18n/uk.json", "frontend/src/app/password-reset/services/password-reset-i18n.spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18-2 G-03, G-07"
status: "done"
step: "COMMIT"
---

# T33 — Passwort-Hinweistexte korrekt formulieren und Umlaute im Block passwordReset vereinheitlichen

## Place in the sequence

- **Blocked by:** —
- **Blocks:** —
- **Origin:** Fix-Task aus dem Review vom 2026-12-18, Runde 2 (G-03, G-07), Entscheidung „Fix now“.

## Review finding

> ### G-03 [stage-1] Hinweis und Meldung „zu lang“ beschreiben die Byte-Regel falsch — **Fix now**
>
> - Fundstellen: `frontend/src/assets/i18n/de.json:892`, `:940`; `frontend/src/assets/i18n/uk.json:892`, `:940`
> - AC: AC-14
> - Befund: „Umlaute und Sonderzeichen zählen doppelt“ (uk: „спецсимволи рахуються за два“) stimmt nicht: `!`, `?`, `#` zählen einfach, `€` dreifach, Emojis vierfach. Die angezeigte Regel widerspricht der tatsächlichen Prüfung `maxBytes(72)`. Gemeldet von Stage 1 und Stage 2 Frontend.
> - Vorschlag: an die Spec anlehnen, z. B. „höchstens 72 Zeichen, mit Umlauten und anderen Nicht-ASCII-Zeichen weniger“ (uk entsprechend).
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18-2.md, G-03, verbatim` · full text: [review-2026-12-18-2.md](../_review/review-2026-12-18-2.md)

> ### G-07 [stage-2] Umlaut-Schreibweise im Block `passwordReset` (de) uneinheitlich — **Fix now**
>
> - Fundstellen: `frontend/src/assets/i18n/de.json:892`, `:940` gegenüber `:886` („Zurueck“), `:898` („geprueft“) und den Admin-Texten („gueltig“, „moeglich“)
> - AC: n/a
> - Befund: Neue Texte schreiben „höchstens“, „zählen“, die übrigen Texte des Features umschreiben die Umlaute. Auf derselben Seite stehen beide Schreibweisen.
> - Vorschlag: im Block `passwordReset` durchgehend echte Umlaute, wie in neueren Blöcken von `de.json`.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18-2.md, G-07, verbatim` · full text: [review-2026-12-18-2.md](../_review/review-2026-12-18-2.md)

## Acceptance criteria

> ### AC-14 (US-05) — error
>
> **Given** ein Teilnehmer ist im Formular eines gültigen Reset-Links
> **When** er ein Passwort mit weniger als 8 Zeichen oder mehr als 72 Bytes (UTF-8, also höchstens 72 Zeichen ohne Umlaute, mit Umlauten weniger) eingibt oder die Wiederholung nicht übereinstimmt
> **Then** das System speichert nichts, zeigt den konkreten Grund, und der Link bleibt gültig; weitere Passwortregeln gibt es nicht, auch das bisherige Passwort ist erlaubt
>
> — `spec.md §5, AC-14, verbatim`

## Edge cases

Kein „Sonderzeichen zählen doppelt“. de: echte Umlaute (ä, ö, ü, ß) im ganzen Block passwordReset. Schlüssel bleiben unverändert.

## Definition of Done

- [ ] passwordHint und reasons.password_too_long (de + uk) beschreiben die Grenze wie spec AC-14 (72 Zeichen ohne Umlaute, mit Umlauten und anderen Nicht-ASCII-Zeichen weniger). Der Block passwordReset in de.json enthält keine ae/oe/ue-Umschreibungen mehr. i18n-Spec prüft beides.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npx jest`, `npx eslint <geänderte Dateien>` ohne `--fix`, `npx tsc --noEmit`; Backend-E2E gegen Wegwerf-Postgres, wenn Backend-Dateien betroffen; Frontend: `npx ng test --watch=false --browsers=ChromeHeadless`, `npx tsc --noEmit -p tsconfig.app.json` und `-p tsconfig.spec.json`).
