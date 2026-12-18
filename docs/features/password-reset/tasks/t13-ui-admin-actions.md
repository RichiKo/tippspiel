---
id: T13
title: "Reset-Link erzeugen mit Kopierfunktion und Anfrage verwerfen in der Admin-Übersicht"
layer: "ui"
deps: ["T12"]
blocks: ["T14"]
acs: ["AC-09", "AC-10", "AC-11", "AC-12"]
files_hint: ["frontend/src/app/password-reset/components/reset-requests-admin/"]
owner: "Richard Kolyadko"
estimate: "M"
context_budget: "M"   # measured: 73 inlined lines
status: "done"
step: "COMMIT"
---

# T13 — Reset-Link erzeugen mit Kopierfunktion und Anfrage verwerfen in der Admin-Übersicht

## Place in the sequence

- **Blocked by:** T12 — Admin-Übersicht der offenen Reset-Anfragen als Liste bauen
- **Blocks:** T14 — Routen, Link „Passwort vergessen?“ im Login und Admin-Einstieg im Header verdrahten
- **Wave:** 3 — erweitert die Komponente aus T12 (gleicher Ordner)
- **Lane:** teilt `frontend/src/app/password-reset/components/reset-requests-admin/` mit T12 — serialisiert.

## Why (user story)

> **As a** Admin
> **I want** für einen Account mit linkfähiger Reset-Anfrage einen Reset-Link erzeugen und kopieren
> **So that** ich ihn dem Teilnehmer per Direktnachricht schicken kann
>
> — `spec.md §4, US-03, verbatim` · full text: [spec.md](../spec.md)

> **As a** Admin
> **I want** eine Reset-Anfrage verwerfen, die ich nicht zuordnen kann oder die verdächtig ist
> **So that** dafür kein Reset-Link möglich ist und die Liste übersichtlich bleibt
>
> — `spec.md §4, US-04, verbatim` · full text: [spec.md](../spec.md)

Diese Aufgabe ergänzt die Liste aus T12 um die beiden Admin-Aktionen.

## Inlined context

> ```text
> Admin->>Frontend: erzeugt Reset-Link für einen Account
> alt Anfrage linkfähig
>     Reset-->>Frontend: Link im Klartext und Ablaufzeitpunkt, nur dieses eine Mal
>     Frontend-->>Admin: Link mit Kopierfunktion
> else keine offene Anfrage
>     Frontend-->>Admin: Erklärung, dass nur offene Anfragen einen Link erlauben
> end
> ```
>
> — `sad.md §6, Critical flow 2, steps 5–11, abridged` · full text: [sad.md](../sad.md)

> ```text
> A->>U: verwirft die Reset-Anfrage eines Accounts
> alt Anfrage war offen
>     U-->>A: Anfrage verschwindet aus der Übersicht
> else Anfrage ist nicht mehr offen
>     U-->>A: Hinweis und neu geladene Übersicht ohne diese Anfrage
> end
> ```
>
> — `sad.md §6, Ablauf 7, ui steps, abridged` · full text: [sad.md](../sad.md)

> Der Token im Klartext steht nur in dieser Antwort; die Admin-Übersicht baut daraus `<origin>/reset-password#<token>` (ADR-0005).
>
> — `contracts/openapi.yaml, operationId createPasswordResetLink, description, verbatim` · full text: [openapi.yaml](../contracts/openapi.yaml)

> - **Shared primitives:** `confirmation-dialog`, […] (`frontend/src/app/shared/components/`). […] Dialoge laufen über MatDialog (`frontend/src/app/championship/components/game-dialog/`) oder über einen Inline-`ConfirmationDialog` (`frontend/src/app/bonus/components/bonus-admin/bonus-admin.component.ts`).
>
> — `docs/architecture-map.md §Frontend / UI foundation, Shared primitives, abridged` · full text: [architecture-map.md](../../../architecture-map.md)

**Reuse (kein neues Primitive):** `ui-button` (primary für „Link erzeugen“, danger für „Verwerfen“), `confirmation-dialog` aus `shared/components/` wie in `bonus-admin`, `Clipboard` aus `@angular/cdk/clipboard` (CDK ist vorhanden), `ui-card` für das Link-Panel. Zustände je Zeile: bereit · erzeugt (Link-Panel) · Fehler.

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) ·
[openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

Über den Client aus T9: `createLink(userId)` → `201 { token, expiresAt }` · `409 request_not_linkable`, `401`, `403`; `discard(userId)` → `204` · `409 request_not_open`, `401`, `403`.

— `contracts/openapi.yaml, operationIds createPasswordResetLink + discardPasswordResetRequest, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-09 (US-03) — happy path

> **Given** ein Account hat eine linkfähige Reset-Anfrage (offen, letzte Anfrage höchstens 7 Tage her)
> **When** der Admin dafür einen Reset-Link erzeugt
> **Then** das System zeigt den Link mit einer Kopierfunktion und dem Ablaufzeitpunkt, der 6 Stunden nach der Erzeugung liegt; der Link wird nur dieses eine Mal angezeigt, und um ihn erneut zu schicken, erzeugt der Admin einen neuen Link, solange die Anfrage linkfähig ist (AC-11)
>
> — `spec.md §5, AC-09, verbatim` · full text: [spec.md](../spec.md)

### AC-10 (US-03) — domain invariant

> **Given** ein Account hat keine offene Reset-Anfrage, weil sie nie gestellt, verworfen, erledigt oder älter als 7 Tage ohne gültigen Reset-Link ist
> **When** der Admin versucht, dafür einen Reset-Link zu erzeugen
> **Then** das System erzeugt keinen Link und erklärt, dass ein Reset-Link nur möglich ist, wenn der Account innerhalb der letzten 7 Tage eine Reset-Anfrage gestellt hat; ein bereits vorher erzeugter Link behält dagegen seine eigenen 6 Stunden, auch wenn die Anfrage inzwischen ihre 7 Tage erreicht hat; solange dieser Link gültig ist, bleibt die Anfrage offen, erscheint in der Übersicht und kann verworfen werden, aber auch für sie erzeugt das System keinen neuen Link, bis der Account erneut eine Reset-Anfrage stellt
>
> — `spec.md §5, AC-10, verbatim` · full text: [spec.md](../spec.md)

### AC-11 (US-03) — domain invariant

> **Given** für einen Account mit linkfähiger Reset-Anfrage wurde bereits ein noch gültiger Reset-Link erzeugt
> **When** der Admin für denselben Account einen neuen Reset-Link erzeugt
> **Then** der vorherige Link ist sofort ungültig (höchstens ein gültiger Reset-Link je Account), und nur der neue funktioniert
>
> — `spec.md §5, AC-11, verbatim` · full text: [spec.md](../spec.md)

### AC-12 (US-04) — happy path

> **Given** ein Account hat eine offene Reset-Anfrage, eventuell schon mit erzeugtem Reset-Link
> **When** der Admin die Anfrage verwirft
> **Then** die Anfrage verschwindet aus der Übersicht, für den Account kann bis zu einer neuen Reset-Anfrage kein Link erzeugt werden, und ein bereits erzeugter Link ist ungültig
>
> — `spec.md §5, AC-12, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] Button „Link erzeugen“ nur aktiv bei `linkable`; Klick → `createLink`; `201` → Panel mit vollständigem Link `${location.origin}/reset-password#${token}`, Button „Kopieren“ (`Clipboard.copy`, Bestätigung „kopiert“), Ablaufzeitpunkt, Hinweis „wird nur einmal angezeigt“; danach `reload()` für den neuen Status.
- [ ] Panel schließen verwirft den Token aus dem State; kein Speichern in Storage, kein Log.
- [ ] Erneut „Link erzeugen“ bei bestehendem Link: gleicher Ablauf, neuer Link ersetzt den alten (AC-11).
- [ ] `409 request_not_linkable` → Erklärung aus AC-10, `reload()`.
- [ ] „Verwerfen“ → `confirmation-dialog`; bestätigt → `discard`; `204` → Zeile entfernen; `409 request_not_open` → Hinweis + `reload()`.
- [ ] `401`/`403` bei einer Aktion → Hinweise aus T12, kein Link angezeigt.
- [ ] Specs in `reset-requests-admin.component.spec.ts` ergänzen (gemockter Client, gemocktes `Clipboard`).

## Edge cases

| Case | Behaviour |
|---|---|
| `linkable: false` | Button deaktiviert; Status-Text aus T12 sichtbar (AC-10) |
| Backend meldet trotzdem `409` (Anfrage inzwischen abgelaufen) | Erklärung, Liste neu laden, kein Link |
| Kopieren schlägt fehl | Link bleibt markierbar sichtbar, Hinweis zum manuellen Kopieren |
| Verwerfen abgebrochen | kein Request |
| Verwerfen einer Anfrage mit gültigem Link | Zeile verschwindet; der Link ist laut Backend ungültig (AC-12) |

## Definition of Done

- [ ] `cd frontend && npm test` grün; Specs decken jede Zeile der Edge-Case-Tabelle und den Link-Aufbau `<origin>/reset-password#<token>` ab
- [ ] every Hard Rule inlined above still holds (Token nur im Fragment, nur einmal angezeigt)
- [ ] `cd frontend && npm run build` grün
