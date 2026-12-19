---
status: living
updated_at: "2026-12-19"
---

# Roadmap — tippspiel

> **Eine Zerlegung, kein Versprechen.** Die Idee in inkrementelle Schritte zerlegt: was jeder
> Schritt ist, woher er kommt, wie groß er ist (oder dass ihn noch niemand angesehen hat) und in
> welcher Reihenfolge und in welchen parallelen Lanes wir ihn gehen. **Keine Daten** (außer in
> Shipped), **keine Scores**: Die Reihenfolge ist die Priorisierung. Die *Lösung* eines Schritts
> steht in seiner Spec unter `docs/features/<slug>/`, nicht hier.

## Destination

Ein Teilnehmer, der sein Passwort vergessen hat, kann ohne Mailserver über einen 6 Stunden gültigen Link, den nur der echte Admin erzeugen kann, ein neues Passwort setzen und sich damit anmelden.

## Steps

| # | Step | Source | Size | Status |
|---|---|---|:---:|---|
| 1 | Admin-Rolle absichern: Registrierung und `PUT /user` übernehmen kein mitgeschicktes `role` mehr (`admin-role-lockdown`, via `/sdd:fix`) | `docs/idea-brief.md` §6 Risks (Risiko 1), §7 Recommendation (Vorbedingung) | XS | shipped |
| 2 | Passwort-Reset per Admin-Link: Anfrage über „Passwort vergessen?“, Admin erzeugt einen 6 h gültigen Link, der User setzt damit ein neues Passwort ([`password-reset`](features/password-reset/)) | `docs/idea-brief.md` §7 Recommendation | M | shipped |
| 3 | E-Mail als sichere Account-Identität (`email-identity`) → see [Not yet specified](#not-yet-specified) | `docs/idea-brief.md` §6 Risks (Risiko 3) | fog | idea |

## Not yet specified

| Area | What we'd have to learn | Blocks | How it gets sharpened |
|---|---|:---:|---|
| E-Mail-Identität (Groß-/Kleinschreibung, UNIQUE, Duplikate) | Gibt es in Produktion E-Mails, die sich nur in der Schreibweise unterscheiden? Davon hängt ab, ob ein Vergleich ohne Groß-/Kleinschreibung reicht oder ob eine Datenbereinigung plus UNIQUE-Migration nötig ist. | 3 | Prüfabfrage auf Produktion (D5), danach `/sdd:specify email-identity` |

## Out of scope

- Automatischer E-Mail-Versand von Reset-Links: Es gibt keinen Mailserver.
- Identitätsprüfung des Anfragenden in der App: Der Admin kennt alle Teilnehmer persönlich und schickt den Link per Direktnachricht.
- Delta zum bestehenden Branch `feature/password_reset`: Der Flow wird neu gedacht, der Branch dient nur als Referenz.

## Open decisions

| # | Question | Type | Owner | Blocks |
|---|---|:---:|:---:|:---:|
| D5 | Gibt es in Produktion Duplikate bei `lower(email)`? | task | human | 3 |

## Decisions so far

- Reset nur über einen admin-erzeugten Link, kein Mailversand, Link 6 h gültig, Link nur für Accounts mit offener Anfrage → [`docs/idea-brief.md` §7](idea-brief.md)
- Die Admin-Lücke wird vorher separat per `sdd:fix` geschlossen, der Reset geht erst danach live → [`docs/idea-brief.md` §7](idea-brief.md)
- Das öffentliche Formular darf verraten, ob eine E-Mail registriert ist → [`docs/idea-brief.md` §6](idea-brief.md)
- Alte Sessions bleiben nach dem Reset gültig; höchstens eine offene Reset-Anfrage je Account (7 Tage); fest konfigurierte Admin-Kontaktadresse; Spam-Schutz nur per Deduplizierung (vorher D1–D4) → [`docs/features/password-reset/spec.md` §1, §3](features/password-reset/spec.md)

## Dependency graph

```mermaid
flowchart LR
  s1["1 · Admin-Rolle absichern"] -->|auth precondition: sonst kann sich jeder selbst Links erzeugen| s2["2 · Passwort-Reset per Admin-Link"]
  s3["3 · E-Mail-Identität (fog)"]
```

## Execution path

| Wave | Steps | Zone per step (why parallel-safe) | Unlocks |
|:---:|---|---|---|
| 1 | 1 | 1: `backend/src/user/` (DTOs, `user.service.ts`) | 2 |
| 2 | 2 | 2: `backend/src/password-reset/` (new) · `frontend/src/app/auth/` · Admin-View `frontend/src/app/password-reset/` (new). Läuft allein, weil die Änderung von `backend/src/user/` aus Wave 1 Vorbedingung ist | — |

Schritt 3 ist fog und kommt erst nach D5 in eine Wave.

## Shipped

| Step | Shipped | Link |
|---|---|---|
| 1 · Admin-Rolle absichern | 2026-12-19 | [Fix-Record](features/admin-role-lockdown/_fixes/2026-12-19-role-from-request-body.md), im selben PR wie Schritt 2 |
| 2 · Passwort-Reset per Admin-Link | 2026-12-19 | [Changelog](features/password-reset/_ship/changelog.md) |
