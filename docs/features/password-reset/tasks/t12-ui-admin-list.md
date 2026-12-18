---
id: T12
title: "Admin-Übersicht der offenen Reset-Anfragen als Liste bauen"
layer: "ui"
deps: ["T9"]
blocks: ["T13"]
acs: ["AC-07", "AC-08"]
files_hint: ["frontend/src/app/password-reset/components/reset-requests-admin/"]
owner: "Richard Kolyadko"
estimate: "M"
context_budget: "M"   # measured: 52 inlined lines
status: "done"
step: "COMMIT"
---

# T12 — Admin-Übersicht der offenen Reset-Anfragen als Liste bauen

## Place in the sequence

- **Blocked by:** T9 — Frontend-Client, Typen und alle i18n-Texte für den Passwort-Reset anlegen
- **Blocks:** T13 — Reset-Link erzeugen mit Kopierfunktion und Anfrage verwerfen in der Admin-Übersicht
- **Wave:** 2 — braucht Client und Texte aus T9; parallel zu T10 und T11
- **Lane:** teilt `frontend/src/app/password-reset/components/reset-requests-admin/` mit T13 — serialisiert.

## Why (user story)

> **As a** Admin
> **I want** alle offenen Reset-Anfragen mit Account und Zeitpunkt sehen
> **So that** ich weiß, welche Anfragen offen sind und für welche Accounts ich einen Reset-Link erzeugen darf
>
> — `spec.md §4, US-02, verbatim` · full text: [spec.md](../spec.md)

Diese Aufgabe baut die Liste von US-02. Die Aktionen „Link erzeugen“ und „Verwerfen“ folgen in T13 in derselben Komponente.

## Inlined context

> ```text
> Admin->>Frontend: öffnet Übersicht der Reset-Anfragen
> Frontend->>Reset: offene Reset-Anfragen mit Admin-Token
> Note over Reset: AuthGuard und AdminGuard prüfen die Rolle
> Reset-->>Frontend: Anfragen, neueste zuerst, ggf. mit Link gültig bis
> ```
>
> — `sad.md §6, Critical flow 2, steps 1–4, abridged` · full text: [sad.md](../sad.md)

> ```text
> alt nicht angemeldet
>     S-->>U: Anmeldung erforderlich
>     U-->>P: keine Anfragen, kein Link, Verweis auf Login
> else angemeldet, aber ohne Admin-Rolle
>     S-->>U: Aktion nicht erlaubt
>     U-->>P: keine Anfragen, kein Link, Hinweis auf fehlende Berechtigung
> end
> ```
>
> — `sad.md §6, Ablauf 6, alt block, abridged` · full text: [sad.md](../sad.md)

> - **Closest UI precedent:** […] Admin-Ansichten an `bonus-admin` (`frontend/src/app/bonus/components/bonus-admin/bonus-admin.component.ts:36-70`).
>
> — `docs/architecture-map.md §Frontend / UI foundation, Closest UI precedent, abridged` · full text: [architecture-map.md](../../../architecture-map.md)

**Reuse (kein neues Primitive):** `ui-page-header`, `ui-card` je Anfrage (oder Material-Tabelle wie in `bonus-admin`), `ui-badge` für die Status-Texte, Angular-`DatePipe`, `TranslatePipe`. Zustände: Laden · Liste · leer · nicht angemeldet · keine Berechtigung · Ladefehler.

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) ·
[openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

Über den Client aus T9: `listRequests()` → `200 PasswordResetRequest[]` (`userId`, `username`, `email`, `lastRequestedAt`, `linkExpiresAt: string | null`, `linkable: boolean`), bereits neueste zuerst sortiert · `401` (nicht angemeldet), `403` (keine Admin-Rolle).

— `contracts/openapi.yaml, operationId listPasswordResetRequests, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-07 (US-02) — happy path

> **Given** es gibt offene, verworfene, erledigte und über 7 Tage alte Reset-Anfragen
> **When** ein angemeldeter Admin die Übersicht der Reset-Anfragen öffnet
> **Then** er sieht nur die offenen Anfragen — nicht verworfen, nicht erledigt und entweder mit letzter Anfrage vor höchstens 7 Tagen oder mit einem noch gültigen Reset-Link — jeweils mit Benutzername, E-Mail und Zeitpunkt der letzten Anfrage, die neueste zuerst; hat eine Anfrage bereits einen gültigen Reset-Link, sieht er „Link erzeugt, gültig bis <Ablaufzeitpunkt>“; ist eine Anfrage nicht mehr linkfähig, sieht er zusätzlich „kein neuer Link möglich, bis erneut angefragt“
>
> — `spec.md §5, AC-07, verbatim` · full text: [spec.md](../spec.md)

### AC-08 (US-02, US-03, US-04) — authorization

> **Given** ein angemeldeter Teilnehmer ohne Admin-Rolle oder ein nicht angemeldeter Besucher
> **When** er versucht, die Reset-Anfragen zu sehen, einen Reset-Link zu erzeugen oder eine Anfrage zu verwerfen
> **Then** das System verweigert die Aktion, zeigt keine Anfragen an und erzeugt keinen Link, denn nur ein Admin darf Resets auslösen
>
> — `spec.md §5, AC-08, verbatim` · full text: [spec.md](../spec.md)

Hier gilt davon der Teil „sehen“; „erzeugen“ und „verwerfen“ ohne Rolle prüft T13 bzw. das Backend (T6, T7).

## Checklist

- [ ] `frontend/src/app/password-reset/components/reset-requests-admin/reset-requests-admin.component.{ts,html,scss}`: standalone, Signals `requests`, `loading`, `errorKey`; `listRequests()` beim Start und per `reload()`.
- [ ] Je Anfrage: Benutzername, E-Mail, Zeitpunkt der letzten Anfrage (`DatePipe`, lokale Zeit); `linkExpiresAt` gesetzt → Badge „Link erzeugt, gültig bis …“; `linkable === false` → zusätzlich „kein neuer Link möglich, bis erneut angefragt“.
- [ ] Reihenfolge aus der Antwort übernehmen (nicht neu sortieren).
- [ ] `401` → Hinweis „Anmeldung nötig“ + Link zum Login; `403` → Hinweis „keine Berechtigung“; in beiden Fällen keine Liste.
- [ ] `reset-requests-admin.component.spec.ts` (TestBed, `TranslateFakeLoader`, gemockter Client).

## Edge cases

| Case | Behaviour |
|---|---|
| leere Liste | Leerzustand-Text, keine Tabelle |
| Anfrage mit gültigem Link und `linkable: false` | beide Status-Texte |
| `linkExpiresAt: null`, `linkable: true` | kein Status-Badge |
| `401` / `403` | keine Anfragen sichtbar, passender Hinweis (AC-08) |
| Ladefehler (5xx/Netz) | generische Fehlermeldung mit „Neu laden“ |

## Definition of Done

- [ ] `cd frontend && npm test` grün; Specs decken jede Zeile der Edge-Case-Tabelle ab
- [ ] nur vorhandene Primitive (ui-lib, Material) genutzt
- [ ] every Hard Rule inlined above still holds
- [ ] `cd frontend && npm run build` grün
