---
id: T17
title: "redeem prüft den Token günstig vor dem bcrypt-Hashing"
layer: "app"
deps: ["T16"]
blocks: []
acs: ["AC-15", "AC-17"]
files_hint: ["backend/src/user/password-reset/password-reset.service.ts", "backend/src/user/password-reset/password-reset.service.spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18 F-12"
status: "done"
step: "COMMIT"
---

# T17 — redeem prüft den Token günstig vor dem bcrypt-Hashing

## Place in the sequence

- **Blocked by:** T16
- **Blocks:** —
- **Origin:** Fix-Task aus dem Review vom 2026-12-18 (F-12), Entscheidung „Fix now“.

## Review finding

> ### F-12 [stage-2] `redeem` hasht mit bcrypt, bevor feststeht, ob der Token existiert — **Fix now**
>
> - Fundstellen: `backend/src/user/password-reset/password-reset.service.ts:204`
> - AC: AC-15, AC-17 (nicht funktional)
> - Befund: Jeder anonyme `redeem`-Aufruf mit beliebigem Token kostet eine bcrypt-Runde (Kosten 10). Der Endpoint ist öffentlich und hat kein Rate-Limit (Spec §3), das macht ihn zu einem billigen CPU-Verstärker.
> - Vorschlag: Vor dem Hashen eine günstige Existenzprüfung wie in `verify` (Hash und `expiresAt > now`), bei Fehlschlag sofort 410. Das bedingte UPDATE bleibt die maßgebliche atomare Prüfung.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18.md, F-12, verbatim` · full text: [review-2026-12-18.md](../_review/review-2026-12-18.md)

## Acceptance criteria

> ### AC-15 (US-05) — domain invariant
>
> **Given** ein Reset-Link ist älter als 6 Stunden, wurde schon benutzt, durch einen neueren ersetzt oder seine Anfrage wurde verworfen
> **When** jemand diesen Link öffnet
> **Then** das System zeigt kein Passwort-Formular, sondern die Meldung, dass der Link ungültig oder abgelaufen ist und er sich beim Admin melden soll, ohne den genauen Grund zu nennen; allein das Erreichen der 7 Tage der Reset-Anfrage macht einen innerhalb seiner 6 Stunden liegenden Link nicht ungültig
>
> — `spec.md §5, AC-15, verbatim`

> ### AC-17 (US-05) — domain invariant
>
> **Given** ein Teilnehmer hat das Formular eines gültigen Reset-Links geöffnet, und der Link ist danach abgelaufen, durch einen neueren ersetzt oder seine Anfrage wurde verworfen
> **When** er ein gültiges neues Passwort eingibt und speichert
> **Then** das System prüft den Link erneut, speichert nichts und zeigt dieselbe Meldung wie in AC-15
>
> — `spec.md §5, AC-17, verbatim`

## Edge cases

Unbekannter oder abgelaufener Token → 410, bcrypt.hash wird nicht aufgerufen (Unit-Test mit Spy). Link wird zwischen Vorprüfung und UPDATE ungültig → das bedingte UPDATE trifft 0 Zeilen → 410 wie bisher (AC-17).

## Definition of Done

- [ ] redeem führt vor dem bcrypt-Hash dieselbe günstige Gültigkeitsprüfung wie verify aus (Hash + resetLinkExpiresAt > now); bei Fehlschlag sofort LinkInvalid (410) ohne bcrypt-Aufruf. Das bedingte UPDATE bleibt die maßgebliche atomare Prüfung (ADR-0004).
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npm test`, `npm run lint`, `npx tsc --noEmit`; Frontend: `npm test -- --watch=false`, `npx tsc --noEmit -p tsconfig.app.json`).
