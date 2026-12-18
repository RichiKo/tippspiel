---
id: T27
title: "Eigenes Icon für „Reset-Anfragen“ im Header, auch im mobilen Menü"
layer: "ui"
deps: []
blocks: []
acs: []
files_hint: ["frontend/src/app/shared/components/header/header.component.html", "frontend/src/app/shared/components/header/header.component.ts", "frontend/src/app/shared/components/header/header.component.spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18 F-16"
status: "done"
step: "COMMIT"
---

# T27 — Eigenes Icon für „Reset-Anfragen“ im Header, auch im mobilen Menü

## Place in the sequence

- **Blocked by:** —
- **Blocks:** —
- **Origin:** Fix-Task aus dem Review vom 2026-12-18 (F-16), Entscheidung „Fix now“.

## Review finding

> ### F-16 [stage-2] Header zeigt für „Reset-Anfragen“ dasselbe Zahnrad wie für „Einstellungen“ — **Fix now**
>
> - Fundstellen: `frontend/src/app/shared/components/header/header.component.html:37`, `:49`, `:83`, `:89`
> - AC: n/a
> - Befund: Auf dem Desktop stehen zwei gleiche `icons.settings`-Buttons nebeneinander. Im mobilen Menü fehlt beim neuen Eintrag das Icon.
> - Vorschlag: Eigenes Icon aus `UI_ICONS` (z. B. `shield`) oder Lucide `KeyRound` ergänzen, auch mobil setzen.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18.md, F-16, verbatim` · full text: [review-2026-12-18.md](../_review/review-2026-12-18.md)

## Acceptance criteria

_Kein AC — Qualitäts-Fix aus Stage 2 des Reviews._

## Edge cases

Neues Icon nur aus der bereits vorhandenen Icon-Bibliothek, keine neue Abhängigkeit. Einstellungen behalten ihr Zahnrad.

## Definition of Done

- [ ] Der Eintrag „Reset-Anfragen“ nutzt ein eigenes Icon aus UI_ICONS (z. B. shield) bzw. Lucide KeyRound, nicht icons.settings, auf dem Desktop und im mobilen Menü. Spec prüft, dass beide Einträge nicht dasselbe Icon tragen.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npm test`, `npm run lint`, `npx tsc --noEmit`; Frontend: `npm test -- --watch=false`, `npx tsc --noEmit -p tsconfig.app.json`).
