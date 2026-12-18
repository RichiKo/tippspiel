---
id: T2
title: "Uhr, Fristen-Prädikate und Reset-Token als reine Bausteine bauen"
layer: "domain"
deps: []
blocks: ["T3"]
acs: ["AC-07", "AC-09", "AC-10"]
files_hint: ["backend/src/user/password-reset/clock.provider.ts", "backend/src/user/password-reset/password-reset.rules.ts", "backend/src/user/password-reset/password-reset.rules.spec.ts", "backend/src/user/password-reset/reset-token.ts", "backend/src/user/password-reset/reset-token.spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
context_budget: "M"   # measured: 61 inlined lines
status: "done"
step: "COMMIT"
---

# T2 — Uhr, Fristen-Prädikate und Reset-Token als reine Bausteine bauen

## Place in the sequence

- **Blocked by:** — (kann sofort starten)
- **Blocks:** T3 — Reset-Anfrage stellen und Admin-Kontaktadresse liefern im PasswordResetService
- **Wave:** 1 — reine Funktionen ohne DB; startet parallel zu T1 und T9
- **Lane:** eigene Lane.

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

Diese Aufgabe liefert die fachlichen Regeln, auf denen Übersicht (US-02) und Link-Erzeugung (US-03) beruhen: wann eine Reset-Anfrage offen bzw. linkfähig ist, wann ein Link gültig ist, und wie ein Token erzeugt und gehasht wird.

## Inlined context

> | Time | Injizierbare Uhr als Provider statt `new Date()`; Zeitstempel als `timestamptz`; Fristen werden beim Lesen geprüft; „offen“ ist ein gemeinsames Prädikat im Service (letzte Anfrage ≥ jetzt − 7 Tage oder Link-Ablauf > jetzt) |
> | Token-Speicherung | 256 Bit aus `crypto.randomBytes`, base64url im Link, in der DB nur `SHA-256(token)` mit UNIQUE-Index |
>
> — `sad.md §8, Crosscutting concepts, rows Time + Token-Speicherung, verbatim` · full text: [sad.md](../sad.md)

> - „Offen“ heißt in jedem Ablauf dasselbe Prädikat beim Lesen: Anfragespalten gesetzt und entweder letzte Anfrage innerhalb von 7 Tagen oder Link-Ablauf nach jetzt (Spec AC-07, AC-10; ADR-0004). […] Ein **neuer** Link verlangt zusätzlich eine letzte Anfrage innerhalb von 7 Tagen (Ablauf 2); eine Anfrage, die nur noch durch ihren Link offen ist, lässt sich nicht per neuem Link verlängern.
>
> — `sad.md §6, Hinweise für design und data-model, abridged` · full text: [sad.md](../sad.md)

> - Offene Reset-Anfrage — eine Reset-Anfrage, die weder verworfen noch erledigt ist und deren letzte Anfrage höchstens 7 Tage zurückliegt oder die einen noch gültigen Reset-Link hat.
> - Linkfähige Reset-Anfrage — eine offene Reset-Anfrage, deren letzte Anfrage höchstens 7 Tage zurückliegt; nur für sie kann der Admin einen Reset-Link erzeugen.
>
> — `CONTEXT.md §Glossary, Offene/Linkfähige Reset-Anfrage, abridged` · full text: [CONTEXT.md](../CONTEXT.md)

> | Gültigkeit eines Reset-Links | genau 6 h ab Erzeugung, Toleranz ≤ 1 min | Unit-Test mit fixierter Uhr |
> | Ablauf einer offenen Reset-Anfrage | 7 Tage ab letzter Anfrage | Unit-Test mit fixierter Uhr |
> | Erratbarkeit eines Reset-Links | ≥ 128 Bit Zufall; nur in nicht umkehrbarer Form gespeichert | Code-Review + Unit-Test |
>
> — `spec.md §6, NFR rows 3–5, verbatim` · full text: [spec.md](../spec.md)

> - **How verify:** Unit-Test mit fixierter Uhr (Spec §6): Anfrage ohne Link bei letzter Anfrage + 7 Tage − 1 min sichtbar und linkfähig, bei + 7 Tage + 1 min nicht; ein bei + 6 Tage 23 h erzeugter Link ist bei + 7 Tage 1 h noch einlösbar, die Anfrage ist dann noch sichtbar und verwerfbar, bei + 7 Tage 5 h 1 min nicht mehr; bei + 7 Tage 1 h wird für diese Anfrage kein neuer Link erzeugt.
>
> — `sad.md §10, QG-2b, verbatim` · full text: [sad.md](../sad.md)

> **Hard rule:** Keine neuen Bibliotheken: Zufall und Einweg-Hash des Reset-Links kommen aus dem in Node eingebauten `crypto`
>
> — `sad.md §2, Technical, abridged` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) ·
[openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes. (Die Prädikate lesen die vier Reset-Felder aus T1 als einfache Werte: `resetLastRequestedAt`, `resetTokenHash`, `resetTokenExpiresAt`; kein DB-Zugriff in dieser Aufgabe.)

## API contract

Internal — no API surface. (Format des Tokens für spätere Antworten: `pattern: "^[A-Za-z0-9_-]{43}$"`, 256 Bit base64url ohne Padding — `contracts/openapi.yaml, schema PasswordResetLink.token, abridged`.)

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

Diese Aufgabe deckt nur die Prädikat- und Frist-Teile dieser ACs ab (offen, linkfähig, Link gültig, Ablauf = Erzeugung + 6 h); Lesen und Schreiben der Daten folgen in T4.

## Checklist

- [ ] `clock.provider.ts`: Token `CLOCK` + Interface `Clock { now(): Date }` + Default-Provider `{ provide: CLOCK, useValue: { now: () => new Date() } }`; in Tests durch eine fixierte Uhr ersetzbar.
- [ ] `password-reset.rules.ts`: Konstanten `LINK_TTL_MS = 6 h`, `REQUEST_TTL_MS = 7 d`; reine Funktionen `isLinkValid(state, now)` (`resetTokenExpiresAt > now`), `isRequestOpen(state, now)` (`resetLastRequestedAt` gesetzt und (`resetLastRequestedAt ≥ now − 7 d` oder Link gültig)), `isRequestLinkable(state, now)` (`resetLastRequestedAt` gesetzt und `≥ now − 7 d`), `linkExpiry(now)` (`now + 6 h`).
- [ ] `reset-token.ts`: `generateResetToken()` → `crypto.randomBytes(32).toString('base64url')`; `hashResetToken(token)` → `createHash('sha256').update(token).digest('hex')` (64 Hex-Zeichen).
- [ ] Specs neben dem Code mit fixierter Uhr; Grenzfälle aus QG-2a/QG-2b oben.

## Edge cases

| Case | Behaviour |
|---|---|
| `resetLastRequestedAt` = null | weder offen noch linkfähig, auch wenn ein Link-Feld gesetzt wäre |
| letzte Anfrage + 7 d − 1 min, kein Link | offen und linkfähig |
| letzte Anfrage + 7 d + 1 min, kein Link | weder offen noch linkfähig |
| Link bei + 6 d 23 h erzeugt, jetzt + 7 d 1 h | offen (über den Link), **nicht** linkfähig |
| derselbe Fall bei + 7 d 5 h 1 min | Link abgelaufen → nicht offen |
| Link: Erzeugung + 5 h 59 min / + 6 h 1 min | gültig / ungültig (QG-2a) |
| zwei Aufrufe `generateResetToken()` | verschiedene Tokens; Hash ≠ Token |

## Definition of Done

- [ ] Unit-Tests in `password-reset.rules.spec.ts` decken jede Zeile der Edge-Case-Tabelle mit fixierter Uhr ab und laufen grün (`cd backend && npm test`)
- [ ] Unit-Test in `reset-token.spec.ts`: Token dekodiert auf 32 Byte, matcht `^[A-Za-z0-9_-]{43}$`, Hash ist 64 Hex-Zeichen und ungleich dem Token
- [ ] keine Verwendung von `new Date()` in `password-reset.rules.ts` (nur über den übergebenen Zeitpunkt)
- [ ] every Hard Rule inlined above still holds (nur Node-`crypto`, keine neue Abhängigkeit)
- [ ] lint + vet clean (`npm run lint`, `npm run build`)
