---
id: T16
title: "requestReset als ein bedingtes UPDATE ohne vorheriges Lesen umbauen"
layer: "app"
deps: []
blocks: ["T17"]
acs: ["AC-06"]
files_hint: ["backend/src/user/password-reset/password-reset.service.ts", "backend/src/user/password-reset/password-reset.service.spec.ts", "backend/test/password-reset.e2e-spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18 F-08"
status: "done"
step: "COMMIT"
---

# T16 — requestReset als ein bedingtes UPDATE ohne vorheriges Lesen umbauen

## Place in the sequence

- **Blocked by:** —
- **Blocks:** T17
- **Origin:** Fix-Task aus dem Review vom 2026-12-18 (F-08), Entscheidung „Fix now“.

## Review finding

> ### F-08 [stage-2] `requestReset` liest erst und schreibt dann ohne Bedingung, parallel zu `discard`/`redeem` endet das in 500 — **Fix now**
>
> - Fundstellen: `backend/src/user/password-reset/password-reset.service.ts:57-82`
> - AC: AC-06
> - Befund: `isRequestOpen` wird auf einem vorher gelesenen Stand ausgewertet, danach schreibt `update(user.id, { resetLastRequestedAt })` nur die letzte Anfrage. Wurde dazwischen verworfen oder eingelöst, entsteht `first = NULL, last = now`. Das verletzt `CHK_users_reset_request_pair`, und der `QueryFailedError` endet als ungemapptes 500. Weicht von ADR-0004 (bedingte UPDATEs) ab.
> - Vorschlag: Ein einzelnes UPDATE per `id`, `resetFirstRequestedAt` per `CASE WHEN <offen-Prädikat> THEN "resetFirstRequestedAt" ELSE :now END`.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18.md, F-08, verbatim` · full text: [review-2026-12-18.md](../_review/review-2026-12-18.md)

## Acceptance criteria

> ### AC-06 (US-01) — domain invariant
>
> **Given** für den Account gibt es bereits eine offene Reset-Anfrage
> **When** der Teilnehmer erneut eine Reset-Anfrage für dieselbe E-Mail absendet
> **Then** das System legt keine zweite Anfrage an (höchstens eine offene Reset-Anfrage je Account), setzt den Zeitpunkt der letzten Anfrage auf jetzt, behält den Zeitpunkt der ersten Anfrage bei und zeigt dieselbe Bestätigung wie bei einer neuen Anfrage; ein bereits erzeugter, noch gültiger Reset-Link bleibt gültig
>
> — `spec.md §5, AC-06, verbatim`

## Edge cases

Anfrage wurde zwischen Lesen und Schreiben verworfen oder eingelöst → neue Anfrage mit first = last = now, kein Verstoß gegen CHK_users_reset_request_pair. Offene Anfrage → first bleibt, last = now, gültiger Link bleibt gültig (AC-06). Der E2E-Test gegen echte PostgreSQL (Opt-in über PASSWORD_RESET_TEST_DATABASE_URL) soll den Fall „erneute Anfrage nach Verwerfen“ abdecken.

## Definition of Done

- [ ] requestReset schreibt resetFirstRequestedAt und resetLastRequestedAt in einem einzigen UPDATE per id (resetFirstRequestedAt per CASE WHEN <offen-Prädikat> THEN "resetFirstRequestedAt" ELSE :now END); ein paralleles discard/redeem führt nicht mehr zu first = NULL, last = now bzw. 500.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npm test`, `npm run lint`, `npx tsc --noEmit`; Frontend: `npm test -- --watch=false`, `npx tsc --noEmit -p tsconfig.app.json`).
