---
id: T21
title: "Seite „Passwort setzen“: eigener Fehlerzustand mit „Erneut versuchen“ bei Netzwerk- und Serverfehlern"
layer: "ui"
deps: []
blocks: ["T22"]
acs: ["AC-15"]
files_hint: ["frontend/src/app/auth/components/reset-password/reset-password.component.ts", "frontend/src/app/auth/components/reset-password/reset-password.component.html", "frontend/src/app/auth/components/reset-password/reset-password.component.spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18 F-06"
status: "done"
step: "COMMIT"
---

# T21 — Seite „Passwort setzen“: eigener Fehlerzustand mit „Erneut versuchen“ bei Netzwerk- und Serverfehlern

## Place in the sequence

- **Blocked by:** —
- **Blocks:** T22
- **Origin:** Fix-Task aus dem Review vom 2026-12-18 (F-06), Entscheidung „Fix now“.

## Review finding

> ### F-06 [stage-2] Netzwerk- oder Serverfehler beim Prüfen des Links erscheint als „Link ungültig“ — **Fix now**
>
> - Fundstellen: `frontend/src/app/auth/components/reset-password/reset-password.component.ts:59`, `:67`; `reset-password.component.spec.ts:100`
> - AC: AC-15 (Abgrenzung)
> - Befund: `verifyLink(...)` bildet jeden Fehler (auch Status 0 und 5xx) auf `'invalid'` ab. Weil das Fragment vorher per `replaceState` entfernt wurde, hilft auch Neuladen nicht. Für verify ist nur der 410-Fall getestet.
> - Vorschlag: Nur 400/410 → `'invalid'`. Sonst eigener Zustand `'error'` mit `passwordReset.errors.generic` und „Erneut versuchen“ (Token aus dem Speicher). Specs für 500 und 0.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18.md, F-06, verbatim` · full text: [review-2026-12-18.md](../_review/review-2026-12-18.md)

## Acceptance criteria

> ### AC-15 (US-05) — domain invariant
>
> **Given** ein Reset-Link ist älter als 6 Stunden, wurde schon benutzt, durch einen neueren ersetzt oder seine Anfrage wurde verworfen
> **When** jemand diesen Link öffnet
> **Then** das System zeigt kein Passwort-Formular, sondern die Meldung, dass der Link ungültig oder abgelaufen ist und er sich beim Admin melden soll, ohne den genauen Grund zu nennen; allein das Erreichen der 7 Tage der Reset-Anfrage macht einen innerhalb seiner 6 Stunden liegenden Link nicht ungültig
>
> — `spec.md §5, AC-15, verbatim`

## Edge cases

Das Fragment ist nach replaceState weg — der Token muss in der Komponente bleiben, damit „Erneut versuchen“ funktioniert. 410 zeigt weiterhin die AC-15-Meldung ohne Grund. Vorhandene i18n-Schlüssel nutzen; fehlt ein Schlüssel für „Erneut versuchen“, in de.json und uk.json ergänzen.

## Definition of Done

- [ ] verifyLink bildet nur 400/410 auf "invalid" ab; Status 0 und 5xx führen in einen Zustand "error" mit passwordReset.errors.generic und einer Schaltfläche „Erneut versuchen“, die mit dem im Speicher gehaltenen Token erneut prüft. Specs für 500 und 0.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npm test`, `npm run lint`, `npx tsc --noEmit`; Frontend: `npm test -- --watch=false`, `npx tsc --noEmit -p tsconfig.app.json`).
