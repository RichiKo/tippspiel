---
id: T25
title: "Admin-Übersicht meldet bei 401 ab und führt zum Login statt im Kreis"
layer: "ui"
deps: ["T24"]
blocks: ["T26"]
acs: ["AC-08"]
files_hint: ["frontend/src/app/password-reset/components/reset-requests-admin/"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18 F-14"
status: "done"
step: "COMMIT"
---

# T25 — Admin-Übersicht meldet bei 401 ab und führt zum Login statt im Kreis

## Place in the sequence

- **Blocked by:** T24
- **Blocks:** T26
- **Origin:** Fix-Task aus dem Review vom 2026-12-18 (F-14), Entscheidung „Fix now“.

## Review finding

> ### F-14 [stage-2] Login-Link bei 401 auf der Admin-Seite führt im Kreis — **Fix now**
>
> - Fundstellen: `frontend/src/app/password-reset/components/reset-requests-admin/reset-requests-admin.component.html:33`; `auth.guard.ts:24-27`
> - AC: AC-08
> - Befund: Ein 401 bedeutet hier einen abgelaufenen Token. `routerLink="/"` landet mit dem gespeicherten Token über den `AuthGuard` wieder auf `/dashboard`, und `fragment="login"` wertet auth-landing nicht aus.
> - Vorschlag: Bei 401 über den bestehenden Logout-Pfad (`PersistingService` bzw. Header) abmelden, dann auf `/` navigieren.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18.md, F-14, verbatim` · full text: [review-2026-12-18.md](../_review/review-2026-12-18.md)

## Acceptance criteria

> ### AC-08 (US-02, US-03, US-04) — authorization
>
> **Given** ein angemeldeter Teilnehmer ohne Admin-Rolle oder ein nicht angemeldeter Besucher
> **When** er versucht, die Reset-Anfragen zu sehen, einen Reset-Link zu erzeugen oder eine Anfrage zu verwerfen
> **Then** das System verweigert die Aktion, zeigt keine Anfragen an und erzeugt keinen Link, denn nur ein Admin darf Resets auslösen
>
> — `spec.md §5, AC-08, verbatim`

## Edge cases

Keine neue Logout-Implementierung erfinden — den vorhandenen Weg wiederverwenden (auth.guard.ts:24-27 zeigt, warum der gespeicherte Token sonst zurückführt). fragment="login" entfällt, weil auth-landing es nicht auswertet.

## Definition of Done

- [ ] Bei 401 meldet die Komponente über den bestehenden Logout-Pfad ab (PersistingService bzw. dieselbe Logik wie im Header) und navigiert dann auf /, sodass der AuthGuard nicht mehr auf /dashboard umleitet. 403 zeigt weiter „Dir fehlt die Berechtigung“. Spec für 401.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npm test`, `npm run lint`, `npx tsc --noEmit`; Frontend: `npm test -- --watch=false`, `npx tsc --noEmit -p tsconfig.app.json`).
