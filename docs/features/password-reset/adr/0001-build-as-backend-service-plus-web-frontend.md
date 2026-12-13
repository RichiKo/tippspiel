---
status: Accepted
owner: "Richard Kolyadko"
reviewers: ["Tech Lead"]
updated_at: "2026-12-13"
feature_size: "M"
ticket: "docs/roadmap.md Schritt 2"
---

# 0001 — Build password reset as backend service plus web frontend

- **Status:** Accepted
- **Date:** 2026-12-13
- **Deciders:** Richard Kolyadko (Owner), design-Walk

## Context

Spec §4 verlangt drei Oberflächen: das öffentliche Formular „Passwort vergessen?“ (US-01), die Seite zum Setzen eines neuen Passworts über den Reset-Link (US-05) und eine Admin-Übersicht der Reset-Anfragen mit Kopierfunktion für den Link (US-02 bis US-04). Das Tippspiel besteht heute aus einem NestJS-Backend und einer Angular-PWA (sad.md §3). Zu entscheiden war, welche Plattformen das Feature einführt bzw. erweitert; alle folgenden Pipeline-Schritte lesen diese Wahl aus `target_surfaces`.

## Decision drivers

- Spec AC-07 / AC-08: Der Admin sieht die Anfragen im System, und nur die Admin-Rolle darf Resets auslösen (Rollenprüfung im System, nicht über Server-Zugang).
- Spec AC-09: Der Link wird mit Kopierfunktion angezeigt.
- sad.md §2: Stack und Konventionen des Repos (NestJS 11, Angular 19 mit `ui-lib`) sind gesetzt.

## Considered options

1. **Backend + Web-Frontend** — `backend-service` bekommt die Reset-Logik und die Endpoints, `web-frontend` die drei Seiten in der bestehenden Angular-PWA.
2. **Backend + Web-Frontend, Admin per CLI** — Teilnehmer nutzen die Web-Seiten, der Admin erzeugt Links per Kommandozeilenbefehl im Backend-Container.

## Decision outcome

**Chosen:** Option 1. Sie deckt alle User Stories ab, der Admin arbeitet in derselben Oberfläche wie bei der Verwaltung von Meisterschaften, und die Berechtigung bleibt an die Admin-Rolle gebunden (AC-08). Option 2 hätte die Rollenprüfung durch Shell-Zugang zum Server ersetzt und eine Spec-Änderung erfordert.

## Consequences

**Positive**
- Alle Abläufe laufen über dieselbe Authentifizierung und Rollenprüfung (`AuthGuard`, `AdminGuard`).
- Die Admin-Übersicht folgt dem vorhandenen Vorbild `bonus-admin`.

**Negative**
- Zwei Schichten mit eigenen Test-Ebenen: Backend (Unit, Integration, Contract) und Frontend (Komponente, E2E über die UI).
- Neue i18n-Texte in `de.json` und `uk.json`.

**Neutral**
- Eine spätere CLI für den Admin ließe sich ergänzen, ohne die Web-Oberfläche zu entfernen.

## Links

- Spec: [[../spec.md]] US-01 bis US-06, AC-07 bis AC-09
- SAD: [[../sad.md]] §4
- Related ADR: —
