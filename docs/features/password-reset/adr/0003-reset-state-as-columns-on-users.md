---
status: Accepted
owner: "Richard Kolyadko"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-12-13"
feature_size: "M"
ticket: "docs/roadmap.md Schritt 2"
---

# 0003 — Store reset state as columns on the users table

- **Status:** Accepted
- **Date:** 2026-12-13
- **Deciders:** Richard Kolyadko (Owner), design-Walk

## Context

Reset-Anfragen und Reset-Links brauchen einen Speicherort. Spec §6.1 verlangte zum Zeitpunkt der Entscheidung (bis 2026-12-13), dass jeder Reset-Link auch nach Ablauf, Benutzung oder Ersetzen mit Zeitstempeln gespeichert bleibt und eine Reset-Anfrage auch die Zeitpunkte von Erledigung bzw. Verwerfen trägt, damit sich die KPIs in Spec §7 messen lassen. Der Referenz-Branch `feature/password_reset` speichert Token-Hash und Ablauf als Spalten direkt an `users`. Der Owner hat sich bewusst für diese schlanke Variante entschieden und die Abweichung von Spec §6.1/§7 akzeptiert (sad.md §1, Decision override).

## Decision drivers

- Wenig Code und wenig Schema: keine neuen Tabellen, Nähe zum vorhandenen Referenz-Branch (Owner-Präferenz).
- Spec-Invarianten „höchstens eine offene Reset-Anfrage“ und „höchstens ein gültiger Reset-Link je Account“ (CONTEXT.md) — mit einer Zeile je Account strukturell erfüllt.
- Gegenkraft: Spec §6.1 (damals: Historie aller Links) und Spec §7 KPIs 1–3.

## Considered options

1. **Eigenes Modul mit zwei Tabellen** — `password_reset_requests` 1:n `password_reset_links` in `backend/src/password-reset/`, vollständige Historie.
2. **Spalten an `users`** — der aktuelle Stand von Reset-Anfrage (erste und letzte Anfrage) und Reset-Link (Hash, Ablauf) als Spalten am Account; ein neuer Link oder eine neue Anfrage überschreibt den vorherigen Stand.
3. **Eine Tabelle, Anfrage und Link vermischt** — je erzeugtem Link eine Zeile, die die Anfragedaten mitführt.
4. **Spalten an `users` plus Ereignis-Tabelle** — aktueller Stand als Spalten, zusätzlich je Ereignis eine Zeile in `password_reset_events` für Historie und KPIs.

## Decision outcome

**Chosen:** Option 2. Sie ist die kleinste Änderung, erfüllt alle funktionalen Akzeptanzkriterien (AC-01 bis AC-17) und macht die beiden Höchstens-eins-Invarianten strukturell unbrechbar. Der Owner nimmt dafür bewusst in Kauf, dass es keine Historie gibt; die Spec wurde am 2026-12-13 angepasst (Spec §6.1 ohne Historie, KPIs 1–3 per Strichliste des Admins).

## Consequences

**Positive**
- Keine neuen Tabellen; eine Migration fügt nur Spalten an `users` hinzu.
- Höchstens eine offene Reset-Anfrage und höchstens ein gültiger Reset-Link je Account sind ohne zusätzlichen Index garantiert.

**Negative**
- Keine Historie: Abgelaufene, benutzte oder ersetzte Links und erledigte oder verworfene Anfragen werden überschrieben; die Zeitpunkte von Erledigung und Verwerfen werden nicht gespeichert. Die KPIs „Passwort-vergessen-Fälle ohne Datenbankeingriff“, „Median-Zeit von Reset-Anfrage bis erfolgreichem Reset“ und „Anteil ungenutzt verfallener Reset-Links“ sind nicht aus den Daten messbar.
- `users` wird mit dem Reset-Feature gekoppelt: Die Reset-Spalten müssen `select: false` sein, damit `buildUserResponse` (Spread der Entity) sie nie ausliefert, und jede künftige Änderung an `users` muss sie berücksichtigen.
- Die KPIs 1–3 sind nicht aus den Daten messbar und werden vom Admin per Strichliste erhoben (Spec §7). Am 2026-12-13 vom Owner bestätigt; die Alternative Option 4 (Ereignis-Tabelle) wurde dabei erneut verworfen.

**Neutral**
- Ein späterer Umbau auf Option 1 oder 4 ist möglich; offene Anfragen und gültige Links lassen sich per Migration übernehmen, verlorene Historie nicht.

## Links

- Spec: [[../spec.md]] §6.1, §7, AC-06, AC-07, AC-11, AC-12, AC-13
- SAD: [[../sad.md]] §4, §11 (Accepted debt)
- Related ADR: [[0002-random-token-stored-as-sha256-hash]], [[0004-conditional-update-and-read-time-deadlines]]
