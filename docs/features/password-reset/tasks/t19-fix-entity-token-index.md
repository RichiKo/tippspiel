---
id: T19
title: "UNIQUE-Index auf resetTokenHash in der UserEntity abbilden und Latenz-Anleitung auf Migrationen umstellen"
layer: "migration"
deps: []
blocks: []
acs: []
files_hint: ["backend/src/user/user.entity.ts", "backend/src/user/user.service.spec.ts", "backend/test/password-reset.latency.e2e-spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
origin: "review-2026-12-18 F-11"
status: "done"
step: "COMMIT"
---

# T19 — UNIQUE-Index auf resetTokenHash in der UserEntity abbilden und Latenz-Anleitung auf Migrationen umstellen

## Place in the sequence

- **Blocked by:** —
- **Blocks:** —
- **Origin:** Fix-Task aus dem Review vom 2026-12-18 (F-11), Entscheidung „Fix now“.

## Review finding

> ### F-11 [stage-2] UNIQUE-Index auf `resetTokenHash` fehlt in der `UserEntity` — **Fix now**
>
> - Fundstellen: `backend/src/user/user.entity.ts:43-44`; `backend/test/password-reset.latency.e2e-spec.ts:23`; Konvention: `tip.entity.ts:17`, `notification-dispatch.entity.ts:15`; `ormoptions.config.ts:12`
> - AC: n/a (ADR-0002, data-model.md „Indexes“)
> - Befund: Bei `TYPEORM_SYNCHRONIZE=true` fehlt `IDX_users_reset_token_hash`. Die Latenz-Anleitung nutzt genau diesen Aufbau, die gemessenen p95-Werte gelten also für ein Schema ohne Index und ohne CHECKs.
> - Vorschlag: `@Index('IDX_users_reset_token_hash', { unique: true })` an `resetTokenHash`, Latenz-Anleitung auf `npm run db:run` umstellen.
> - Entscheidung (Owner, 2026-12-18): Fix in `implement`.
>
> — `_review/review-2026-12-18.md, F-11, verbatim` · full text: [review-2026-12-18.md](../_review/review-2026-12-18.md)

## Acceptance criteria

_Kein AC — Qualitäts-Fix aus Stage 2 des Reviews._

## Edge cases

Index-Name und Unique-Eigenschaft müssen exakt der Migration entsprechen, sonst erzeugt db:create eine Drift-Migration. Konvention: tip.entity.ts:17, notification-dispatch.entity.ts:15. Keine neue Migration nötig.

## Definition of Done

- [ ] resetTokenHash trägt @Index("IDX_users_reset_token_hash", { unique: true }) passend zur Migration 1794000000000-AddPasswordResetToUsers; die Anleitung im Latenz-Test baut das Schema über die Migrationen (Script `npm run db:generate`, das trotz des Namens migration:run ausführt — ein Script `db:run` gibt es nicht) statt über TYPEORM_SYNCHRONIZE.
- [ ] Test zuerst (RED), dann minimaler Fix (GREEN); bestehende Tests bleiben grün.
- [ ] Gate grün: Unit-Tests, Lint, Typecheck (Backend: `npm test`, `npm run lint`, `npx tsc --noEmit`; Frontend: `npm test -- --watch=false`, `npx tsc --noEmit -p tsconfig.app.json`).
