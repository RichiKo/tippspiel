---
status: Accepted
owner: "Richard Kolyadko"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-12-13"
feature_size: "M"
ticket: "docs/roadmap.md Schritt 2"
---

# 0002 — Use random tokens stored as SHA-256 hashes for reset links

- **Status:** Accepted
- **Date:** 2026-12-13
- **Deciders:** Richard Kolyadko (Owner), design-Walk

## Context

Ein Reset-Link ist gleichwertig zu einem Passwort (Spec §6.1). Er muss einmal nutzbar sein, nach 6 Stunden ablaufen und durch einen neueren Link oder das Verwerfen der Anfrage sofort ungültig werden (AC-11, AC-12, AC-15). Zu entscheiden war, woraus der Link besteht und wie das System ihn prüft.

## Decision drivers

- Spec §6 NFR „Erratbarkeit eines Reset-Links“: ≥ 128 Bit Zufall; nur in nicht umkehrbarer Form gespeichert.
- Spec AC-11 / AC-12 / AC-15: sofortige Entwertung und Einmaligkeit — das braucht Zustand in der Datenbank, unabhängig vom Format.
- sad.md §2: keine neuen Bibliotheken; Node-`crypto` ist vorhanden.

## Considered options

1. **Zufalls-Token, SHA-256-Hash in der DB** — `crypto.randomBytes(32)` (256 Bit), im Link base64url-kodiert; die DB speichert nur `SHA-256(token)` mit UNIQUE-Index, Einmaligkeit und Entwertung über den DB-Zustand.
2. **Signiertes JWT plus DB-Status** — der Link enthält ein mit `JWT_SECRET` signiertes Token (Account, Ablauf, Link-ID); die DB hält Link-ID und Status.

## Decision outcome

**Chosen:** Option 1. Sie erfüllt das NFR direkt (256 Bit Zufall, nur Hash gespeichert) und braucht keinen geteilten Schlüssel. Weil Einmaligkeit und Entwertung ohnehin einen DB-Lookup verlangen, bringt ein signiertes Token keinen Zusatznutzen, koppelt aber die Fälschbarkeit von Reset-Links an das `JWT_SECRET`. SHA-256 statt bcrypt genügt, weil 256 Bit Zufall nicht per Wörterbuch oder Brute-Force zu raten sind, und erlaubt die Suche über einen Index.

## Consequences

**Positive**
- Ein Datenbank-Leak verrät keine nutzbaren Links (nur Hashes).
- Einfach testbar, gleiches Verfahren wie im Referenz-Branch `feature/password_reset`.

**Negative**
- Jede Prüfung eines Links ist ein DB-Lookup (bei der Last des Tippspiels unkritisch).
- Der Klartext-Link existiert nur einmal in der Antwort an den Admin; geht er verloren, muss der Admin einen neuen erzeugen (so in AC-09 gewollt).

**Neutral**
- Der Hash-Vergleich läuft über die DB-Suche nach dem Hash, nicht über einen Byte-Vergleich in der App; ein Timing-Angriff auf den Vergleich ist damit kein Thema.

## Links

- Spec: [[../spec.md]] §6 (Erratbarkeit), §6.1, AC-09, AC-11, AC-12, AC-15
- SAD: [[../sad.md]] §4, §8
- Related ADR: [[0003-reset-state-as-columns-on-users]], [[0004-conditional-update-and-read-time-deadlines]]
