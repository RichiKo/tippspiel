---
id: T18
title: "Pflichtfelder und Byte-Grenze im Redeem-DTO prüfen"
layer: "ports"
deps: []
blocks: ["T23"]
acs: ["AC-14"]
files_hint: ["backend/src/user/password-reset/dto/redeem-password-reset-link.dto.ts", "backend/src/user/password-reset/dto/matches-field.validator.ts", "backend/src/user/password-reset/password-reset.controller.spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18 F-09, F-10"
status: "done"
step: "COMMIT"
---

# T18 — Pflichtfelder und Byte-Grenze im Redeem-DTO prüfen

## Place in the sequence

- **Blocked by:** —
- **Blocks:** T23
- **Origin:** Fix-Task aus dem Review vom 2026-12-18 (F-09, F-10), Entscheidung „Fix now“.

## Review finding

> ### F-09 [stage-2] Fehlende Passwortfelder liefern widersprüchliche Gründe statt `required` — **Fix now**
>
> - Fundstellen: `backend/src/user/password-reset/dto/redeem-password-reset-link.dto.ts:9-16`
> - AC: AC-14
> - Befund: `{ token: 'abc' }` liefert `password_too_long`, `password_too_short` und `invalid` gleichzeitig. `openapi.yaml` sieht für Pflichtfelder `required` vor.
> - Vorschlag: `@IsDefined()` bzw. `@IsNotEmpty()` an beiden Feldern, Controller-Test für den fehlenden Body.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> ### F-10 [stage-2] `@MaxLength(72)` zählt Zeichen, bcrypt schneidet nach 72 Bytes ab — **Fix now**
>
> - Fundstellen: `backend/src/user/password-reset/dto/redeem-password-reset-link.dto.ts:11`; `backend/src/user/password-reset/password-reset.service.ts:204`
> - AC: AC-14
> - Befund: 72 × „ä“ (144 Bytes) wird angenommen, bcrypt wertet davon nur 72 Bytes aus. Varianten, die erst danach abweichen, gelten als gleich.
> - Vorschlag: Zusätzlich `Buffer.byteLength(newPassword, 'utf8') <= 72` prüfen (Reason `password_too_long`). Die Präzisierung „Zeichen“ → „Bytes (UTF-8)“ in der Spec dokumentieren.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18.md, F-09, F-10, verbatim` · full text: [review-2026-12-18.md](../_review/review-2026-12-18.md)

## Acceptance criteria

> ### AC-14 (US-05) — error
>
> **Given** ein Teilnehmer ist im Formular eines gültigen Reset-Links
> **When** er ein Passwort mit weniger als 8 oder mehr als 72 Zeichen eingibt oder die Wiederholung nicht übereinstimmt
> **Then** das System speichert nichts, zeigt den konkreten Grund, und der Link bleibt gültig; weitere Passwortregeln gibt es nicht, auch das bisherige Passwort ist erlaubt
>
> — `spec.md §5, AC-14, verbatim`

## Edge cases

{ token: "abc" } ohne Passwortfelder → 400 mit Reason required. 36 × „ä“ (72 Bytes) → erlaubt; 37 × „ä“ (74 Bytes) → password_too_long. Fehlende Wiederholung → required, nicht mismatch. AC-14 nennt seit diesem Fix „72 Bytes (UTF-8)“. Reason-Werte müssen in contracts/openapi.yaml vorhanden sein (required, password_too_long existieren dort bereits — prüfen, nicht erfinden).

## Definition of Done

- [ ] Fehlende Passwortfelder liefern den Grund required (nicht password_too_short/too_long/invalid gleichzeitig); ein Passwort mit mehr als 72 Bytes UTF-8 (z. B. 37 × „ä“) liefert password_too_long; 72 ASCII-Zeichen bleiben erlaubt. Controller-Tests decken beide Fälle ab.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npm test`, `npm run lint`, `npx tsc --noEmit`; Frontend: `npm test -- --watch=false`, `npx tsc --noEmit -p tsconfig.app.json`).
