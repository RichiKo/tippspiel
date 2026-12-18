---
id: T8
title: "Latenz-Test für Reset-Anfrage sowie Link prüfen und Passwort setzen gegen die lokale Docker-Umgebung schreiben"
layer: "tests"
deps: ["T6"]
blocks: []
acs: ["AC-01", "AC-13"]
files_hint: ["backend/test/password-reset.latency.e2e-spec.ts"]
owner: "Richard Kolyadko"
estimate: "S"
context_budget: "M"   # measured: 49 inlined lines
status: "done"
step: "COMMIT"
---

# T8 — Latenz-Test für Reset-Anfrage sowie Link prüfen und Passwort setzen gegen die lokale Docker-Umgebung schreiben

## Place in the sequence

- **Blocked by:** T6 — PasswordResetController mit DTOs, Validierung und Admin-Guards anlegen und im UserModule registrieren
- **Blocks:** — (Blatt im Graphen)
- **Wave:** 6 — braucht die verdrahteten Endpoints aus T6; parallel zu T7
- **Lane:** eigene Lane.

## Why (user story)

> **As a** Teilnehmer
> **I want** über „Passwort vergessen?“ auf dem Login meine E-Mail eingeben und sehen, wie ich den Admin erreiche
> **So that** der Admin weiß, dass ich einen Passwort-Reset brauche
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

> **As a** Teilnehmer
> **I want** über den Reset-Link ein neues Passwort setzen
> **So that** ich wieder Zugang zu meinem Account habe
>
> — `spec.md §4, US-05, verbatim` · full text: [spec.md](../spec.md)

Diese Aufgabe misst die beiden p95-Ziele aus Spec §6 für den Weg von US-01 und US-05; Produktions-Monitoring gibt es nicht.

## Inlined context

> | Latency p95 Absenden einer Reset-Anfrage | ≤ 500 ms | E2E-Test gegen die lokale Docker-Umgebung (kein Produktions-Monitoring vorhanden) |
> | Latency p95 Öffnen eines Reset-Links und Speichern des neuen Passworts | ≤ 800 ms (inkl. Passwort-Hashing) | E2E-Test gegen die lokale Docker-Umgebung |
>
> — `spec.md §6, NFR rows 1–2, verbatim` · full text: [spec.md](../spec.md)

> **QG-3a. Antwortzeit — Absenden einer Reset-Anfrage**
> - **How verify:** E2E-Test gegen die lokale Docker-Umgebung (Spec §6): 100 Durchläufe, p95 aus den gemessenen Antwortzeiten.
> **QG-3b. Antwortzeit — Öffnen eines Reset-Links und Speichern des neuen Passworts**
> - **How verify:** E2E-Test gegen die lokale Docker-Umgebung (Spec §6): 100 Durchläufe aus Link prüfen und Passwort setzen mit je frisch erzeugtem Link, p95 aus den gemessenen Antwortzeiten.
>
> — `sad.md §10, QG-3a + QG-3b, abridged` · full text: [sad.md](../sad.md)

> **Hard rule:** Produktions-Monitoring gibt es nicht (Spec §6); die Latenzziele werden per E2E-Test gegen die lokale Docker-Umgebung gemessen (§10).
>
> — `sad.md §7, Monitoring, verbatim` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) ·
[openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

- `POST /password-reset/requests` → `204` (gemessen, QG-3a).
- `POST /password-reset/requests/{userId}/link` (Admin, nur Vorbereitung, nicht gemessen) → `201 { token, expiresAt }`.
- `POST /password-reset/link/verify` → `204` plus `POST /password-reset/link/redeem` → `200` (zusammen gemessen, QG-3b).

— `contracts/openapi.yaml, operationIds requestPasswordReset + createPasswordResetLink + verifyPasswordResetLink + redeemPasswordResetLink, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-01 (US-01) — happy path

> **Given** ein Besucher kennt die E-Mail-Adresse seines Accounts, auch in anderer Groß-/Kleinschreibung, und für den Account gibt es keine offene Reset-Anfrage
> **When** er auf dem Login „Passwort vergessen?“ wählt und diese E-Mail absendet
> **Then** das System speichert eine Reset-Anfrage für genau diesen Account und bestätigt, dass die Anfrage eingegangen ist und er sich jetzt beim Admin melden soll
>
> — `spec.md §5, AC-01, verbatim` · full text: [spec.md](../spec.md)

### AC-13 (US-05) — happy path

> **Given** ein Teilnehmer öffnet einen gültigen Reset-Link
> **When** er ein neues Passwort und dessen Wiederholung eingibt und speichert
> **Then** das System setzt das neue Passwort, bestätigt den Erfolg mit der am Account gespeicherten E-Mail und einem Weg zum Login, der Link ist verbraucht, und die Reset-Anfrage dieses Links ist erledigt, auch wenn ihre letzte Anfrage älter als 7 Tage ist
>
> — `spec.md §5, AC-13, verbatim` · full text: [spec.md](../spec.md)

Gemessen wird der Happy Path dieser beiden ACs; das Verhalten selbst prüfen T3, T5 und T7.

## Checklist

- [ ] `backend/test/password-reset.latency.e2e-spec.ts`: Opt-in über `PASSWORD_RESET_LATENCY_BASE_URL` (z. B. `http://localhost:3000`), sonst `describe.skip`; läuft gegen die per `docker-compose` gestartete App, nicht gegen die Produktions-DB.
- [ ] Vorbereitung: 100 Test-Accounts mit `example.test`-Adressen und ein Admin-Login.
- [ ] QG-3a: 100 × Reset-Anfrage, Zeit je Request messen, p95 ≤ 500 ms.
- [ ] QG-3b: je Durchlauf frische Anfrage + frischer Link (nicht gemessen), dann verify + redeem gemessen; p95 ≤ 800 ms.
- [ ] p95 als Konsolen-Ausgabe für den Review protokollieren.

## Edge cases

| Case | Behaviour |
|---|---|
| Variable nicht gesetzt | Suite übersprungen |
| erster Request langsam (Warm-up) | ein Warm-up-Durchlauf vor der Messung, nicht gezählt |

## Definition of Done

- [ ] gegen die lokale Docker-Umgebung: p95 Reset-Anfrage ≤ 500 ms und p95 verify + redeem ≤ 800 ms, Werte im Testlog
- [ ] ohne die Variable läuft `npm run test:e2e` grün mit übersprungener Suite
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean (`npm run lint`)
