---
status: Accepted
owner: "Richard Kolyadko"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-12-13"
feature_size: "M"
ticket: "docs/roadmap.md Schritt 2"
---

# 0004 — Redeem reset links with a conditional update and evaluate deadlines at read time

- **Status:** Accepted
- **Date:** 2026-12-13
- **Deciders:** Richard Kolyadko (Owner), design-Walk

## Context

Ein Reset-Link darf nur einmal eingelöst werden, auch wenn zwei Speichervorgänge gleichzeitig ankommen (Doppelklick, zwei Tabs). Ein Link gilt 6 Stunden ab Erzeugung, eine offene Reset-Anfrage 7 Tage ab der letzten Anfrage; beides muss mit fixierter Uhr testbar sein. Das Repo hat weder Cron noch Queue (architecture-map.md §Conventions). Mit ADR-0003 liegt der Reset-Zustand als Spalten an `users`, eine Zeile je Account.

## Decision drivers

- Spec §6 NFR „Gültigkeit eines Reset-Links“: genau 6 h ab Erzeugung, Toleranz ≤ 1 min, Unit-Test mit fixierter Uhr.
- Spec §6 NFR „Ablauf einer offenen Reset-Anfrage“: 7 Tage ab letzter Anfrage, Unit-Test mit fixierter Uhr.
- Spec AC-13 / AC-17: Der Link ist nach dem Speichern verbraucht; beim Speichern wird er erneut geprüft.
- sad.md §2: keine neue Infrastruktur.

## Considered options

1. **Bedingtes UPDATE und Fristprüfung beim Lesen** — das Einlösen ist ein einziges bedingtes UPDATE auf `users` (nur wenn Hash passt und Link nicht abgelaufen ist; setzt Passwort, leert Link- und Anfragespalten), Fristen werden beim Lesen gegen eine injizierbare Uhr geprüft; UNIQUE-Index auf den Token-Hash.
2. **Nur Prüfung in der App, Fristprüfung beim Lesen** — erst lesen und prüfen, dann schreiben, ohne DB-seitige Absicherung.
3. **Bedingtes UPDATE plus geplanter Job** — wie Option 1, zusätzlich markiert ein Scheduler abgelaufene Anfragen und Links.

## Decision outcome

**Chosen:** Option 1. Das bedingte UPDATE macht das Einlösen atomar: Ein zweiter, gleichzeitiger Versuch findet keine passende Zeile mehr und bekommt dieselbe Meldung wie ein ungültiger Link (AC-15). Fristen beim Lesen gegen eine injizierbare Uhr erfüllen die Toleranz ≤ 1 min exakt und sind mit fixierter Uhr testbar, ohne den ersten Scheduler im Repo einzuführen. Option 2 hat eine Race Condition zwischen Prüfen und Schreiben; Option 3 bringt neue Infrastruktur und müsste die Fristen trotzdem beim Lesen prüfen.

## Consequences

**Positive**
- Einmaligkeit ist auch bei Parallelität garantiert, ohne explizite Sperren.
- Fristen sind exakt und deterministisch testbar.

**Negative**
- Eine nach 7 Tagen abgelaufene Anfrage steht weiter in den Spalten, bis eine neue Anfrage, ein Verwerfen oder ein Reset sie überschreibt; jede Abfrage muss die Frist selbst anwenden (AC-07, AC-10). „Offen“ ist dabei ein gemeinsames Prädikat: letzte Anfrage innerhalb von 7 Tagen **oder** Link-Ablauf nach jetzt — eine Anfrage mit gültigem Link bleibt also über die 7 Tage hinaus offen (Spec-Stand 2026-12-13, Ergänzung im Revisionsdurchlauf). Ein neuer Link verlangt dagegen eine letzte Anfrage innerhalb von 7 Tagen, sonst ließe sich die Anfrage endlos verlängern.
- Die Uhr muss als injizierbarer Provider durch den Service gereicht werden statt `new Date()` direkt.

**Neutral**
- Die Höchstens-eins-Invarianten brauchen wegen ADR-0003 keinen eigenen Index; bei einem späteren Umbau auf eigene Tabellen kämen partielle UNIQUE-Indizes hinzu.

## Links

- Spec: [[../spec.md]] §6, AC-06, AC-07, AC-10, AC-12, AC-13, AC-15, AC-17
- SAD: [[../sad.md]] §4, §8
- Related ADR: [[0002-random-token-stored-as-sha256-hash]], [[0003-reset-state-as-columns-on-users]]
