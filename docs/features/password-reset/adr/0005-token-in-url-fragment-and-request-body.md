---
status: Accepted
owner: "Richard Kolyadko"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-12-13"
feature_size: "M"
ticket: "docs/roadmap.md Schritt 2"
---

# 0005 — Carry the reset token in the URL fragment and the request body only

- **Status:** Accepted
- **Date:** 2026-12-13
- **Deciders:** Richard Kolyadko (Owner), design-Walk

## Context

Ein Reset-Link ist gleichwertig zu einem Passwort (Spec §6.1). Das Frontend läuft hinter nginx, das mit dem Standard-Access-Log jeden Request-Pfad samt Query protokolliert; derselbe nginx leitet `/api` an das Backend weiter (`frontend/nginx.conf`). Zu entscheiden war, wo der Token im Link steht und wie er beim Prüfen und Einlösen zum Backend gelangt.

## Decision drivers

- Spec §6.1 Datenklasse confidential; Abuse case „Reset-Link bleibt im Messenger-Verlauf liegen oder wird weitergeleitet“ — zusätzliche Kopien des Tokens vergrößern die Angriffsfläche.
- sad.md §1 Qualitätsziel 1 (Sicherheit des Reset-Zugangs).
- sad.md §2: keine neue Infrastruktur, nginx-Konfiguration bleibt unverändert.

## Considered options

1. **Fragment und Body** — Link `https://<host>/reset-password#<token>`; die Seite liest den Token aus dem Fragment, entfernt ihn per `history.replaceState` aus der Adresszeile und schickt ihn nur im JSON-Body ans Backend.
2. **Pfad-Parameter** — Link `https://<host>/reset-password/<token>`, Backend-Aufruf mit dem Token im Pfad.
3. **Query-Parameter und Body** — Link `https://<host>/reset-password?token=<token>`, Backend-Aufruf mit dem Token im Body.

## Decision outcome

**Chosen:** Option 1. Der Browser sendet das Fragment nie an einen Server, daher erscheint der Token weder im nginx-Access-Log (Frontend und API) noch im Referer-Header, und nach `replaceState` auch nicht in der Browser-History. Option 2 schreibt den Token zweimal ins Log; Option 3 schreibt ihn beim Seitenaufruf ins Frontend-Log und kann ihn per Referer weitergeben.

## Consequences

**Positive**
- Keine Klartext-Kopie des Tokens in Server-Logs, ohne die nginx-Konfiguration anzufassen.
- Der Backend-Vertrag nimmt den Token nur im Body entgegen; Prüfen und Einlösen sind beide Body-Requests.

**Negative**
- Die Seite muss den Token aus dem Fragment lesen statt über einen Routen-Parameter; ein Unit-Test muss das Entfernen aus der Adresszeile absichern.
- Auch das reine Prüfen eines Links braucht einen Request mit Body statt eines einfachen Lese-Aufrufs.

**Neutral**
- Das Backend liefert beim Erzeugen nur Token und Ablaufzeitpunkt; die Admin-Übersicht setzt den Link aus ihrer eigenen Origin und `/reset-password#<token>` zusammen, es braucht keine Umgebungsvariable für die öffentliche URL.

## Links

- Spec: [[../spec.md]] §6.1, AC-09, AC-13, AC-15
- SAD: [[../sad.md]] §8
- Related ADR: [[0002-random-token-stored-as-sha256-hash]]
