---
id: T4
title: "Offene Anfragen auflisten, Reset-Link erzeugen und Anfrage verwerfen im PasswordResetService"
layer: "app"
deps: ["T3"]
blocks: ["T5"]
acs: ["AC-07", "AC-09", "AC-10", "AC-11", "AC-12"]
files_hint: ["backend/src/user/password-reset/password-reset.service.ts", "backend/src/user/password-reset/password-reset.service.spec.ts"]
owner: "Richard Kolyadko"
estimate: "M"
context_budget: "M"   # measured: 99 inlined lines
status: "done"
step: "COMMIT"
---

# T4 — Offene Anfragen auflisten, Reset-Link erzeugen und Anfrage verwerfen im PasswordResetService

## Place in the sequence

- **Blocked by:** T3 — Reset-Anfrage stellen und Admin-Kontaktadresse liefern im PasswordResetService
- **Blocks:** T5 — Reset-Link prüfen und per bedingtem UPDATE einlösen im PasswordResetService
- **Wave:** 3 — erweitert den Service aus T3 (gleiche Datei)
- **Lane:** teilt `backend/src/user/password-reset/password-reset.service.spec.ts, backend/src/user/password-reset/password-reset.service.ts` mit T3; teilt `backend/src/user/password-reset/password-reset.service.spec.ts, backend/src/user/password-reset/password-reset.service.ts` mit T5 — serialisiert.

## Why (user story)

> **As a** Admin
> **I want** alle offenen Reset-Anfragen mit Account und Zeitpunkt sehen
> **So that** ich weiß, welche Anfragen offen sind und für welche Accounts ich einen Reset-Link erzeugen darf
>
> — `spec.md §4, US-02, verbatim` · full text: [spec.md](../spec.md)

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

Diese Aufgabe liefert die Backend-Logik der drei Admin-Fähigkeiten. Die Rollenprüfung (AC-08) gehört zum Controller in T6.

## Inlined context

> ```text
> sequenceDiagram
>     Reset->>DB: liest offene Anfragen, letzte Anfrage innerhalb von 7 Tagen oder Link noch gültig
>     Reset-->>Frontend: Anfragen, neueste zuerst, ggf. mit Link gültig bis
>     Frontend->>Reset: Reset-Link erzeugen
>     Reset->>DB: speichert neuen Hash und Ablauf nur bei offener Anfrage mit letzter Anfrage innerhalb von 7 Tagen, alter Link wird überschrieben
>     alt Anfrage linkfähig
>         Reset-->>Frontend: Link im Klartext und Ablaufzeitpunkt, nur dieses eine Mal
>     else keine offene Anfrage
>         Reset-->>Frontend: kein Link möglich
>     end
> ```
>
> — `sad.md §6, Critical flow 2, backend steps, abridged` · full text: [sad.md](../sad.md)

> ```text
> sequenceDiagram
>     S->>D: bedingtes Update leert Anfrage und Link des Accounts, nur wenn die Anfrage offen ist
>     alt Anfrage war offen
>         S-->>U: Anfrage verworfen
>     else Anfrage ist nicht mehr offen
>         S-->>U: keine offene Anfrage
>     end
> ```
>
> — `sad.md §6, Ablauf 7, service steps, abridged` · full text: [sad.md](../sad.md)

> **Chosen:** Option 1. Das bedingte UPDATE macht das Einlösen atomar: Ein zweiter, gleichzeitiger Versuch findet keine passende Zeile mehr und bekommt dieselbe Meldung wie ein ungültiger Link (AC-15). Fristen beim Lesen gegen eine injizierbare Uhr erfüllen die Toleranz ≤ 1 min exakt und sind mit fixierter Uhr testbar, ohne den ersten Scheduler im Repo einzuführen.
>
> — `adr/0004-conditional-update-and-read-time-deadlines.md §Decision outcome, Chosen, abridged` · full text: [ADR-0004](../adr/0004-conditional-update-and-read-time-deadlines.md)

> **Hard rule:** | Authorization | […] jeder Admin darf für jeden Account mit linkfähiger Reset-Anfrage einen Link erzeugen (Spec §6.1, owner-accepted) |
> **Hard rule:** | Data exposure | […] der Klartext-Token erscheint nur einmal in der Antwort an den Admin (AC-09) |
> **Hard rule:** | Logging | Nest-Logger; Ereignisse Reset-Anfrage, Link erzeugt, Anfrage verworfen, Passwort gesetzt mit Account-ID bzw. Admin-ID; nie Token, Link, Hash oder Passwort |
>
> — `sad.md §8, Crosscutting concepts, rows Authorization + Data exposure + Logging, abridged` · full text: [sad.md](../sad.md)

Bausteine aus T2: `isRequestOpen`, `isRequestLinkable`, `isLinkValid`, `linkExpiry`, `generateResetToken`, `hashResetToken`; Fehlerfabriken aus T3: `requestNotLinkable()`, `requestNotOpen()`.

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) ·
[openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

> | Link erzeugen, Anfrage linkfähig (AC-09, AC-11) | `resetTokenHash`, `resetTokenExpiresAt = now + 6 h`; überschreibt einen vorherigen Link |
> | Anfrage verwerfen (AC-12) | alle vier Spalten NULL, nur wenn die Anfrage offen ist |
>
> - Übersicht der offenen Anfragen (Ablauf 2): `resetLastRequestedAt IS NOT NULL AND (resetLastRequestedAt >= now − 7 d OR resetTokenExpiresAt > now) ORDER BY resetLastRequestedAt DESC` — Full Scan über eine kleine Tabelle, kein Index.
> - Link erzeugen (Ablauf 2) und Anfrage verwerfen (Ablauf 7): bedingtes UPDATE per `id` (Primärschlüssel).
>
> — `data-model.md §Entities, Zustandsübergänge rows 3–4 + Access patterns, abridged` · full text: [data-model.md](../data-model.md)

## API contract

Der Service liefert die Ergebnisse; Controller, Guards und HTTP-Mapping folgen in T6.

- `GET /password-reset/requests` → `200` `PasswordResetRequest[]` mit `userId`, `username`, `email` (gespeicherte Schreibweise), `lastRequestedAt`, `linkExpiresAt` (nur wenn der Link noch gültig ist, sonst `null`), `linkable` (letzte Anfrage höchstens 7 Tage her); neueste `lastRequestedAt` zuerst, ohne Paginierung. **Nicht** ausgeliefert: `resetFirstRequestedAt`.
- `POST /password-reset/requests/{userId}/link` → `201` `PasswordResetLink { token, expiresAt }` (Token nur dieses eine Mal) · errors: `409 password_reset.request_not_linkable` („A reset link requires a reset request within the last 7 days“), auch bei unbekannter `userId`.
- `DELETE /password-reset/requests/{userId}` → `204` · errors: `409 password_reset.request_not_open` („No open reset request for this account“), auch bei unbekannter `userId`.

— `contracts/openapi.yaml, operationIds listPasswordResetRequests + createPasswordResetLink + discardPasswordResetRequest, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-07 (US-02) — happy path

> **Given** es gibt offene, verworfene, erledigte und über 7 Tage alte Reset-Anfragen
> **When** ein angemeldeter Admin die Übersicht der Reset-Anfragen öffnet
> **Then** er sieht nur die offenen Anfragen — nicht verworfen, nicht erledigt und entweder mit letzter Anfrage vor höchstens 7 Tagen oder mit einem noch gültigen Reset-Link — jeweils mit Benutzername, E-Mail und Zeitpunkt der letzten Anfrage, die neueste zuerst; hat eine Anfrage bereits einen gültigen Reset-Link, sieht er „Link erzeugt, gültig bis <Ablaufzeitpunkt>“; ist eine Anfrage nicht mehr linkfähig, sieht er zusätzlich „kein neuer Link möglich, bis erneut angefragt“
>
> — `spec.md §5, AC-07, verbatim` · full text: [spec.md](../spec.md)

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

- [ ] `listOpen()`: QueryBuilder mit `addSelect` der Reset-Spalten und der Bedingung aus dem Data delta (Parameter `now` aus der Uhr, nicht SQL-`now()`), `ORDER BY resetLastRequestedAt DESC`; Mapping auf `PasswordResetRequest` mit `linkExpiresAt` nur bei `isLinkValid`, `linkable = isRequestLinkable`.
- [ ] `createLink(userId, adminId)`: Token erzeugen, Hash + `linkExpiry(now)` per **bedingtem** UPDATE `WHERE id = :id AND resetLastRequestedAt IS NOT NULL AND resetLastRequestedAt >= :now - 7d`; `affected === 0` → `requestNotLinkable()`; Rückgabe `{ token, expiresAt }`; Log „reset link created“ mit Account-ID + Admin-ID.
- [ ] `discard(userId, adminId)`: bedingtes UPDATE setzt alle vier Spalten NULL `WHERE id = :id AND` Prädikat „offen“; `affected === 0` → `requestNotOpen()`; Log „reset request discarded“ mit Account-ID + Admin-ID.
- [ ] Specs in `password-reset.service.spec.ts` ergänzen (fixierte Uhr, Repository/QueryBuilder-Mock).

## Edge cases

| Case | Behaviour |
|---|---|
| verworfene/erledigte Anfrage (alle Spalten NULL) | nicht in der Liste; Link erzeugen → 409 `request_not_linkable`; Verwerfen → 409 `request_not_open` |
| letzte Anfrage > 7 d, Link noch gültig | in der Liste mit `linkExpiresAt` und `linkable: false`; neuer Link → 409; Verwerfen → 204 (AC-10) |
| letzte Anfrage > 7 d, kein gültiger Link | nicht in der Liste; Link → 409; Verwerfen → 409 |
| zweiter Link für linkfähige Anfrage | alter Hash überschrieben, alter Link sofort ungültig (AC-11) |
| unbekannte `userId` | 409 wie „nicht offen“ bzw. „nicht linkfähig“, kein 404 |
| Verwerfen mit gültigem Link | Link-Spalten mit geleert → Link ungültig (AC-12) |

## Definition of Done

- [ ] Unit-Tests für jede Zeile der Edge-Case-Tabelle laufen grün, mit fixierter Uhr an den Grenzen aus `sad.md §10, QG-2b`
- [ ] ein Test belegt, dass der Klartext-Token weder im Update-Parameter (nur Hash) noch im Logger-Aufruf vorkommt
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean (`npm run lint`, `npm run build`)
