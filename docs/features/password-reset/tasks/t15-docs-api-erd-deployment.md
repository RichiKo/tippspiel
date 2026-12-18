---
id: T15
title: "API-, ERD- und Deployment-Doku für den Passwort-Reset nachziehen"
layer: "docs"
deps: ["T6"]
blocks: []
acs: ["AC-02"]
files_hint: ["backend/API.md", "backend/ERD.md", "erdiagram.mmd", ".ai/rules/deployment.md"]
owner: "Richard Kolyadko"
estimate: "S"
context_budget: "S"   # measured: 38 inlined lines
status: "done"
step: "COMMIT"
---

# T15 — API-, ERD- und Deployment-Doku für den Passwort-Reset nachziehen

## Place in the sequence

- **Blocked by:** T6 — PasswordResetController mit DTOs, Validierung und Admin-Guards anlegen und im UserModule registrieren
- **Blocks:** — (Blatt im Graphen)
- **Wave:** 6 — dokumentiert die fertigen Endpoints aus T6; parallel zu T7 und T8
- **Lane:** eigene Lane.

## Why (user story)

> **As a** Teilnehmer
> **I want** über „Passwort vergessen?“ auf dem Login meine E-Mail eingeben und sehen, wie ich den Admin erreiche
> **So that** der Admin weiß, dass ich einen Passwort-Reset brauche
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

Diese Aufgabe hält die handgepflegten Doku-Dateien des Repos (laut `AGENTS.md`) aktuell: neue Endpoints, neue Spalten und die neue, optionale Umgebungsvariable für die Admin-Kontaktadresse aus US-01.

## Inlined context

> - **Datenmodell/ERD:** `backend/ERD.md` (Dokumentation), `erdiagram.mmd`, `erdiagram.svg` (Diagramme)
> - **API-Contracts:** `backend/API.md` (Alle Endpoints: User, Championship, Game, Tip, Ranking)
>
> — `AGENTS.md §Dokumentation & Referenzen, abridged` · full text: [AGENTS.md](../../../../AGENTS.md)

> Neu sind eine TypeORM-Migration, die die Reset-Spalten an `users` anfügt (Eintrag in `backend/migrations.txt`), die optionale Backend-Umgebungsvariable `PASSWORD_RESET_ADMIN_CONTACT` (in `.env.*` bzw. `docker-compose.yml`; leer bedeutet: nur Messenger-Hinweis) und ein Frontend-Release mit hochgezählter i18n-Cache-Version in `frontend/src/app/app.config.ts:25`, damit der Service Worker die neuen Routen und Texte ausliefert.
>
> - Roadmap-Schritt 1 „Admin-Rolle absichern“ (`admin-role-lockdown`) ist **vor** diesem Feature in Produktion. Durchgesetzt über die Release-Reihenfolge, nicht über ein Feature-Flag; `/sdd:ship` prüft den Punkt vor dem Pull Request (Risiko in §11).
> - Reihenfolge des Deploys: Migration → Backend → Frontend. Die neuen Spalten sind nullable, ein Rollback des Backends lässt sie unbenutzt stehen.
>
> — `sad.md §7, Deployment view, abridged` · full text: [sad.md](../sad.md)

> **Hard rule:** ❌ **`.env` Dateien niemals ansehen**
> - Keine Env-Files mit Secrets lesen oder aendern
>
> — `.ai/rules/boundaries.md:15-18, abridged` · full text: [boundaries.md](../../../../.ai/rules/boundaries.md)

Die Variable wird deshalb nur in `.ai/rules/deployment.md` beschrieben (Name, optional, Bedeutung); `.env.*` bleibt unberührt.

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) ·
[openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes. (Dokumentiert werden die Spalten aus T1: `resetFirstRequestedAt`, `resetLastRequestedAt`, `resetTokenHash` (varchar(64), UNIQUE), `resetTokenExpiresAt`, alle nullable — `data-model.md §Entities, users, abridged`.)

## API contract

Dokumentiert wird, nicht geändert: die sieben Operationen aus [openapi.yaml](../contracts/openapi.yaml) (`getPasswordResetContact`, `requestPasswordReset`, `listPasswordResetRequests`, `createPasswordResetLink`, `discardPasswordResetRequest`, `verifyPasswordResetLink`, `redeemPasswordResetLink`) mit Zugriff (öffentlich/Admin) und Fehler-Codes. `backend/API.md` verweist für Details auf den Vertrag.

— `contracts/api-sync-report.md §Endpoints, abridged` · full text: [api-sync-report.md](../contracts/api-sync-report.md)

## Acceptance criteria

### AC-02 (US-01) — happy path

> **Given** ein Besucher öffnet das Formular „Passwort vergessen?“
> **When** das Formular angezeigt wird
> **Then** er sieht die konfigurierte Admin-Kontaktadresse und den Hinweis auf die Messenger-Gruppe; ist keine Kontaktadresse konfiguriert, sieht er nur den Messenger-Hinweis
>
> — `spec.md §5, AC-02, verbatim` · full text: [spec.md](../spec.md)

Hier gilt davon: Betrieb kann die Kontaktadresse über die dokumentierte Variable setzen oder leer lassen.

## Checklist

- [ ] `backend/API.md`: Abschnitt „Password Reset“ mit den sieben Endpoints im Stil der bestehenden Abschnitte, Verweis auf `docs/features/password-reset/contracts/openapi.yaml`.
- [ ] `backend/ERD.md` und `erdiagram.mmd`: vier Spalten an `users`; `erdiagram.svg` nur neu erzeugen, wenn das im Repo üblich ist (sonst im PR erwähnen).
- [ ] `.ai/rules/deployment.md`: `PASSWORD_RESET_ADMIN_CONTACT` (optional, leer = nur Messenger-Hinweis), Deploy-Reihenfolge Migration → Backend → Frontend, Go-live erst nach `admin-role-lockdown`.

## Edge cases

| Case | Behaviour |
|---|---|
| Variable nicht gesetzt | Doku sagt: Formular zeigt nur den Messenger-Hinweis |
| Rollback | Doku sagt: Spalten bleiben ungenutzt stehen; `down`-Migration entfernt den Reset-Stand |

## Definition of Done

- [ ] die drei Doku-Stellen sind aktualisiert und stimmen mit `openapi.yaml` und `data-model.md` überein (Review-Check)
- [ ] `erdiagram.mmd` rendert (`npx -y @mermaid-js/mermaid-cli -i erdiagram.mmd -o <tmp>.svg` exit 0)
- [ ] every Hard Rule inlined above still holds (keine Werte aus `.env.*`)
