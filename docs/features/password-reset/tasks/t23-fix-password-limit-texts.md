---
id: T23
title: "Passwortgrenzen in den Fehlermeldungen nennen und als Hinweis am Passwortfeld zeigen"
layer: "ui"
deps: ["T18", "T22"]
blocks: []
acs: ["AC-14"]
files_hint: ["frontend/src/assets/i18n/de.json", "frontend/src/assets/i18n/uk.json", "frontend/src/app/auth/components/reset-password/reset-password.component.html", "frontend/src/app/auth/components/reset-password/reset-password.component.spec.ts", "frontend/src/app/password-reset/services/password-reset-i18n.spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18 F-17"
status: "done"
step: "COMMIT"
---

# T23 — Passwortgrenzen in den Fehlermeldungen nennen und als Hinweis am Passwortfeld zeigen

## Place in the sequence

- **Blocked by:** T18, T22
- **Blocks:** —
- **Origin:** Fix-Task aus dem Review vom 2026-12-18 (F-17), Entscheidung „Fix now“.

## Review finding

> ### F-17 [stage-2] Meldung „zu kurz“/„zu lang“ nennt die Grenzen nicht, kein Hinweis vorab — **Fix now**
>
> - Fundstellen: `frontend/src/assets/i18n/de.json` und `uk.json` (`passwordReset.reasons.password_too_short` / `password_too_long`); `frontend/src/app/auth/components/reset-password/reset-password.component.html:20-38`
> - AC: AC-14
> - Befund: AC-14 verlangt den konkreten Grund, die Texte nennen aber weder 8 noch 72, und das Formular zeigt die Regel vorher nicht.
> - Vorschlag: Grenzen in die Texte (de + uk) schreiben und/oder einen `mat-hint` am Passwortfeld anzeigen. Bei F-10 die Byte-Grenze im Text berücksichtigen.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18.md, F-17, verbatim` · full text: [review-2026-12-18.md](../_review/review-2026-12-18.md)

## Acceptance criteria

> ### AC-14 (US-05) — error
>
> **Given** ein Teilnehmer ist im Formular eines gültigen Reset-Links
> **When** er ein Passwort mit weniger als 8 oder mehr als 72 Zeichen eingibt oder die Wiederholung nicht übereinstimmt
> **Then** das System speichert nichts, zeigt den konkreten Grund, und der Link bleibt gültig; weitere Passwortregeln gibt es nicht, auch das bisherige Passwort ist erlaubt
>
> — `spec.md §5, AC-14, verbatim`

## Edge cases

i18n-Spec prüft, dass de und uk dieselben Schlüssel haben. Ukrainischer Text inhaltlich gleich. Grenze aus AC-14 in der neuen Fassung „72 Bytes (UTF-8)“.

## Definition of Done

- [ ] passwordReset.reasons.password_too_short nennt 8 Zeichen, password_too_long nennt 72 Bytes (bzw. „72 Zeichen, mit Umlauten weniger“) — in de und uk; das Passwortfeld zeigt die Regel vorab als mat-hint. Clientseitige Validierung prüft dieselbe Byte-Grenze wie das Backend (T18).
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npm test`, `npm run lint`, `npx tsc --noEmit`; Frontend: `npm test -- --watch=false`, `npx tsc --noEmit -p tsconfig.app.json`).
