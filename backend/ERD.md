# Datenmodell (Entity-Relationship-Diagramm)

Dokumentation des Datenbankschemas für das Tipp-Spiel.

---

## Übersicht

Das Datenmodell besteht aus 10 Kernentitäten, die die gesamte Geschäftslogik des Tippspiels abbilden:

1. **User** - Benutzer (Teilnehmer und Administratoren)
2. **Championship** - Wettbewerbe (z. B. "WM 2026")
3. **ChampionshipParticipant** - Teilnahme an Championships
4. **Round** - Spielrunden innerhalb einer Championship
5. **Team** - Mannschaften (spezifisch pro Championship)
6. **Game** - Einzelne Spiele
7. **Tip** - Tipps der Benutzer auf Spiele
8. **ChampionGuessRule** - Regeln für Meister-Tipps
9. **ChampionGuess** - Meister-Tipps der Benutzer
10. **ChampionGuessEvaluation** - Auswertung der Meister-Tipps
11. **Ranking** - Ranglisten pro Championship
12. **ArchiveEntry** - Sieger vergangener Championships

---

## Kernentitäten

### User

Repräsentiert einen Benutzer des Systems (Teilnehmer oder Administrator).

**Felder:**
- `id` (UUID) - Primärschlüssel
- `username` (string) - Benutzername, max 30 Zeichen
- `email` (string) - Email-Adresse, eindeutig
- `password` (string) - Gehashtes Passwort, `select: false`
- `role` (enum) - Rolle: `user`, `admin`, `superadmin`
- `createdAt` (Date) - Erstellungsdatum
- `resetFirstRequestedAt` (Date, nullable) - Erste Reset-Anfrage
- `resetLastRequestedAt` (Date, nullable) - Letzte Reset-Anfrage
- `resetTokenHash` (varchar(64), nullable, UNIQUE) - SHA-256 des Reset-Tokens
- `resetTokenExpiresAt` (Date, nullable) - Ablauf des Reset-Links

**Beziehungen:**
- Hat viele `ChampionshipParticipant` (Teilnahmen an Championships)
- Hat viele `Tip` (Tipps auf Spiele)
- Hat viele `ChampionGuess` (Meister-Tipps)
- Hat viele `Ranking` (Ranglisten-Einträge)

**Geschäftslogik:**
- Passwort wird mit bcrypt gehasht
- JWT-Token wird bei Login/Registrierung generiert
- Rolle bestimmt Berechtigungen (User vs. Admin)
- Passwort-Reset: die vier Reset-Spalten sind nullable; Rollback (`down`) entfernt den Reset-Stand

---

### Championship

Repräsentiert einen Wettbewerb (z. B. "WM 2026", "EM 2024").

**Felder:**
- `id` (UUID) - Primärschlüssel
- `name` (string) - Name des Wettbewerbs
- `description` (string) - Beschreibung
- `isPublic` (boolean) - Öffentlich sichtbar?
- `isActive` (boolean) - Aktiv (läuft gerade)?
- `createdByUserId` (UUID) - Ersteller (Foreign Key → User)
- `createdAt` (Date) - Erstellungsdatum
- `updatedAt` (Date) - Letzte Änderung
- `entryFeeMinorUnits` (bigint, NOT NULL, Default 0) - Einsatz in Kopeken; API überträgt einen Dezimalstring
- `prizeFundRule` (jsonb, NOT NULL) - Default `{ tieMode: "share_equal_points", prizeAmountsMinorUnits: ["0", "0", "0"] }`; alternativ `tie_breakers`. Geordnetes, nicht leeres Array fester Kopekenbeträge (Dezimalstrings), ein Betrag pro Platz.

**Beziehungen:**
- Hat viele `ChampionshipParticipant` (Teilnehmer)
- Hat viele `Round` (Spielrunden)
- Hat viele `Team` (Mannschaften)
- Hat viele `Tip` (Tipps)
- Hat viele `ChampionGuessRule` (Meister-Regeln)
- Hat viele `ChampionGuess` (Meister-Tipps)
- Hat viele `Ranking` (Ranglisten)

**Geschäftslogik:**
- Nur der Ersteller oder Admins können die Championship bearbeiten
- `isActive` steuert, ob neue Tipps abgegeben werden können
- Preisgeldkonfiguration ist ausschließlich für private Championships verfügbar; Owner, Admin und Super-Admin dürfen sie ändern.
- Fonds, Gewinner und Prozentwerte werden nicht persistiert. Das Frontend berechnet den Fonds aus Einsatz × aktiven Teilnehmern der Standings-API. Die vereinbarten Platzbeträge werden unabhängig vom Fonds gespeichert; ihre Summe wird nicht gegen den Fonds geprüft und die Beträge werden nicht automatisch angepasst.
- Gemeinsame Plätze teilen den festen Platzbetrag bei gleichen Gesamtpunkten (dichte Rangfolge); alternativ entscheiden Trefferzahlen über genau einen Gewinner je Platz. Nicht belegte Preise werden nicht umverteilt. Prozentanzeigen sind ausschließlich informativ.

---

### ChampionshipParticipant

Verknüpft User mit Championships (Teilnahme-Relation).

**Felder:**
- `id` (UUID) - Primärschlüssel
- `userId` (UUID) - Foreign Key → User
- `championshipId` (UUID) - Foreign Key → Championship
- `createdAt` (Date) - Teilnahmedatum
- `isPaid` (boolean) - Teilnahmegebühr bezahlt?
- `isApproved` (boolean) - Teilnahme genehmigt?

**Beziehungen:**
- Gehört zu einem `User`
- Gehört zu einer `Championship`

**Geschäftslogik:**
- User kann nur an einer Championship teilnehmen, wenn `isApproved = true`
- Der Fonds verwendet aktive Mitgliedschaften; Zahlungsstatus wird bei der Preisgeldberechnung nicht zusätzlich ausgewertet.

---

### Round

Repräsentiert eine Spielrunde innerhalb einer Championship (z. B. "Vorrunde 1", "Achtelfinale").

**Felder:**
- `id` (UUID) - Primärschlüssel
- `name` (string) - Name der Runde
- `startDate` (Date) - Startdatum
- `championshipId` (UUID) - Foreign Key → Championship
- `createdAt` (Date) - Erstellungsdatum

**Beziehungen:**
- Gehört zu einer `Championship`
- Hat viele `Game` (Spiele)

**Geschäftslogik:**
- Spiele werden nach Runden gruppiert
- `startDate` kann für UI-Filterung verwendet werden

---

### Team

Repräsentiert eine Mannschaft innerhalb einer Championship.

**Felder:**
- `id` (UUID) - Primärschlüssel
- `name` (string) - Name der Mannschaft (z. B. "Deutschland")
- `shortName` (string) - Kurzname (z. B. "GER")
- `logoUrl` (string) - URL zum Logo
- `championshipId` (UUID) - Foreign Key → Championship
- `createdAt` (Date) - Erstellungsdatum

**Beziehungen:**
- Gehört zu einer `Championship`
- Hat viele `Game` als Home-Team
- Hat viele `Game` als Away-Team
- Hat viele `ChampionGuess` (Meister-Tipps auf dieses Team)

**Geschäftslogik:**
- Teams sind spezifisch pro Championship
- Gleiche Mannschaft kann in verschiedenen Championships unterschiedliche IDs haben

---

### Game

Repräsentiert ein einzelnes Spiel zwischen zwei Teams.

**Felder:**
- `id` (UUID) - Primärschlüssel
- `homeTeamId` (UUID) - Foreign Key → Team (Heimmannschaft)
- `awayTeamId` (UUID) - Foreign Key → Team (Auswärtsmannschaft)
- `kickoffTime` (DateTime) - Anstoßzeit (wichtig für Tipp-Deadline!)
- `roundId` (UUID) - Foreign Key → Round
- `createdAt` (Date) - Erstellungsdatum
- `homeScore` (number) - Tore Heimmannschaft (nullable)
- `awayScore` (number) - Tore Auswärtsmannschaft (nullable)
- `isClosed` (boolean) - Spiel abgeschlossen?

**Beziehungen:**
- Gehört zu einer `Round`
- Hat ein Home-Team (`Team`)
- Hat ein Away-Team (`Team`)
- Hat viele `Tip` (Tipps auf dieses Spiel)

**Geschäftslogik:**
- **Zentrale Deadline-Regel:** Tipps können nur vor `kickoffTime` abgegeben/geändert werden
- `isClosed = true` bedeutet: Ergebnis ist eingetragen, Punkte werden berechnet
- `homeScore` und `awayScore` werden vom Admin gesetzt

---

### Tip

Repräsentiert einen Tipp eines Users auf ein Spiel.

**Felder:**
- `id` (UUID) - Primärschlüssel
- `userId` (number) - Foreign Key → User
- `championshipId` (UUID) - Foreign Key → Championship
- `gameId` (UUID) - Foreign Key → Game
- `homeTeamGoals` (number, nullable) - Getippte Tore Heimmannschaft (null wenn nicht getippt)
- `awayTeamGoals` (number, nullable) - Getippte Tore Auswärtsmannschaft (null wenn nicht getippt)
- `points` (number, nullable) - Erreichte Punkte (0-3), null vor Spielende
- `outcomeType` (enum, nullable) - Tipp-Ergebnis: `exact`, `goalDiff`, `tendency`, `missed`, `notTipped`, null vor Spielende
- `createdAt` (Date) - Erstellungsdatum
- `updatedAt` (Date) - Letzte Änderung

**Beziehungen:**
- Gehört zu einem `User`
- Gehört zu einer `Championship`
- Gehört zu einem `Game`

**Geschäftslogik:**
- Ein User kann pro Game nur einen Tipp abgeben (eindeutig: `userId` + `gameId`)
- Tipp kann nur vor `game.kickoffTime` abgegeben/geändert werden
- Wenn User keinen Tipp abgibt: Beim Schließen des Spiels wird automatisch ein Tip-Eintrag mit `homeTeamGoals = null`, `awayTeamGoals = null`, `points = 0`, `outcomeType = 'notTipped'` erstellt
- Nach Spielende: Automatische Punkteberechnung basierend auf Vergleich `homeTeamGoals/awayTeamGoals` vs. `game.homeScore/awayScore`
- `points` und `outcomeType` werden beim Schließen des Spiels (`isClosed = true`) automatisch gesetzt

**Punkteverteilung:**
- **Exakter Tipp (exact):** 3 Punkte (Ergebnis exakt richtig)
- **Tordifferenz (goalDiff):** 2 Punkte (Tendenz und Tordifferenz korrekt)
- **Tendenz (tendency):** 1 Punkt (nur Sieger/Unentschieden korrekt)
- **Falsch (missed):** 0 Punkte
- **Nicht getippt (notTipped):** 0 Punkte (User hat vergessen zu tippen)

---

### ChampionGuessRule

Definiert Regeln für Meister-Tipps (z. B. "Weltmeister", "Torschützenkönig").

**Felder:**
- `id` (UUID) - Primärschlüssel
- `championshipId` (UUID) - Foreign Key → Championship
- `code` (string) - Eindeutiger Code (z. B. "champion", "top_scorer")
- `label` (string) - Anzeigename (z. B. "Weltmeister")
- `points` (number) - Punkte bei richtigem Tipp
- `createdAt` (Date) - Erstellungsdatum

**Beziehungen:**
- Gehört zu einer `Championship`
- Hat viele `ChampionGuessEvaluation` (Auswertungen)

**Geschäftslogik:**
- Pro Championship können verschiedene Meister-Regeln definiert werden
- Punkte werden zusätzlich zur normalen Tipp-Punktzahl vergeben

---

### ChampionGuess

Repräsentiert einen Meister-Tipp eines Users.

**Felder:**
- `id` (UUID) - Primärschlüssel
- `userId` (UUID) - Foreign Key → User
- `championshipId` (UUID) - Foreign Key → Championship
- `teamId` (UUID) - Foreign Key → Team (getippte Mannschaft)
- `createdAt` (Date) - Erstellungsdatum

**Beziehungen:**
- Gehört zu einem `User`
- Gehört zu einer `Championship`
- Gehört zu einem `Team`
- Hat viele `ChampionGuessEvaluation` (Auswertungen)

**Geschäftslogik:**
- User kann vor Turnierbeginn auf den Meister tippen
- Tipp kann nur einmal abgegeben werden (oder bis Deadline änderbar)

---

### ChampionGuessEvaluation

Verknüpft Meister-Tipps mit Regeln und speichert Auswertung.

**Felder:**
- `id` (UUID) - Primärschlüssel
- `championGuessId` (UUID) - Foreign Key → ChampionGuess
- `ruleId` (UUID) - Foreign Key → ChampionGuessRule
- `fulfilled` (boolean) - Regel erfüllt?

**Beziehungen:**
- Gehört zu einem `ChampionGuess`
- Gehört zu einer `ChampionGuessRule`

**Geschäftslogik:**
- Nach Turnierenden: Admin setzt `fulfilled = true` für korrekte Tipps
- Punkte aus `ChampionGuessRule.points` werden zur Gesamtpunktzahl addiert

---

### Ranking

Repräsentiert die Rangliste pro Championship.

**Felder:**
- `id` (UUID) - Primärschlüssel
- `userId` (UUID) - Foreign Key → User
- `championshipId` (UUID) - Foreign Key → Championship
- `rank` (number) - Platzierung
- `exactHits` (number) - Anzahl exakter Tipps
- `goalDiffHits` (number) - Anzahl Tordifferenz-Tipps
- `tendencyHits` (number) - Anzahl Tendenz-Tipps
- `missedTips` (number) - Anzahl verpasster Tipps
- `updatedAt` (Date) - Letzte Aktualisierung

**Beziehungen:**
- Gehört zu einem `User`
- Gehört zu einer `Championship`

**Geschäftslogik:**
- Wird automatisch berechnet nach jedem abgeschlossenen Spiel
- Sortierung: Gesamtpunkte (absteigend), dann `exactHits` (absteigend)
- `missedTips` reduziert Gesamtpunktzahl nicht, aber wird transparent angezeigt

**Punkteberechnung (Beispiel):**
```
Gesamtpunkte = (exactHits * 3) + (goalDiffHits * 2) + (tendencyHits * 1)
```

---

### ArchiveEntry

Speichert die Sieger vergangener Championships unabhängig von aktiven Championship-Datensätzen.

**Felder:**
- `id` (UUID) - Primärschlüssel
- `championshipName` (string) - Historischer Championship-Name
- `year` (number) - Jahr der Championship
- `firstPlaceUserId`, `secondPlaceUserId`, `thirdPlaceUserId` (number, nullable) - Optionaler Foreign Key → User
- `firstPlaceManualName`, `secondPlaceManualName`, `thirdPlaceManualName` (string, nullable) - Freier Name für Gewinner ohne Account
- `firstPlaceDisplayName`, `secondPlaceDisplayName`, `thirdPlaceDisplayName` (string) - Gespeicherter Anzeige-Snapshot
- `firstPlacePoints`, `secondPlacePoints`, `thirdPlacePoints` (number) - Historisch erreichte Punktzahl
- `createdAt`, `updatedAt` (Date)

**Beziehungen:**
- Optionaler Bezug zu `User` pro Platz mit `onDelete: SET NULL`

**Geschäftslogik:**
- Pro Platz ist genau eine Quelle erlaubt: registrierter User oder manueller Name
- Platz 1, 2 und 3 müssen eindeutig sein
- Manuelle Gewinner werden nicht als User angelegt

---

## Beziehungsdiagramm

```
User ↔ ChampionshipParticipant ↔ Championship
  ↓                                    ↓
  Tip ← Game ← Round ←──────────────────┘
  ↓      ↑              ↓
  └────→ ↓            Team
    ChampionGuess ───→ ↑
         ↓
    ChampionGuessEvaluation → ChampionGuessRule
         
User → Ranking ← Championship
User → ArchiveEntry (optional pro Platz)
```

---

## Wichtige Constraints

### Unique Constraints
- `User.email` - eindeutig
- `User.username` - eindeutig
- `Tip(userId, gameId)` - ein Tipp pro User und Spiel
- `ChampionshipParticipant(userId, championshipId)` - Teilnahme nur einmal
- `ArchiveEntry` erzwingt eindeutige Plätze in der Service-Logik

### Foreign Keys
Alle `*Id` Felder sind Foreign Keys mit `onDelete: CASCADE` (außer dokumentiert).
Archive-User-Foreign-Keys nutzen `onDelete: SET NULL`, damit historische Einträge erhalten bleiben.

### Validierung
- `Game.kickoffTime` muss in der Zukunft liegen (bei Erstellung)
- `Tip` nur vor `game.kickoffTime` erlaubt
- `homeScore`, `awayScore`, `homeTeamGoals`, `awayTeamGoals` >= 0

---

## Migrations

Schema-Änderungen werden über TypeORM Migrations verwaltet:

1. `1739907893835-CreateUsersTable.ts` - User-Tabelle
2. `1739978213001-CreateRoleField.ts` - Role-Enum hinzugefügt
3. `1740000000000-CreateChampionshipsTable.ts` - Championship-Tabelle

Siehe `backend/migrations.txt` für Details zu Migrationen.

---

## Sicherheit

### Sensitive Felder
- `User.password` hat `select: false` → wird nie in Queries zurückgegeben
- Passwort wird mit bcrypt gehasht (Salt-Rounds: 10)

### Zugriffskontrolle
- JWT-Token enthält `userId`, `email`, `role`
- AuthGuard prüft Token bei geschützten Endpunkten
- Role-basierte Berechtigungen für Admin-Aktionen

---

## Performance-Überlegungen

### Indizes (empfohlen)
- `User.email` - für Login
- `Tip(userId, championshipId)` - für Benutzer-Tipps
- `Game.kickoffTime` - für Deadline-Checks
- `Ranking(championshipId, rank)` - für Ranglisten

### Caching (zukünftig)
- Ranglisten können gecacht werden (invalidieren nach jedem Spiel)
- Game-Liste pro Round kann gecacht werden

---

## Erweiterungen (zukünftig)

### Geplante Features
- **Notifications:** Benachrichtigungen vor Spielbeginn
- **Live-Updates:** WebSocket für Echtzeit-Ranglisten
- **Statistics:** Detaillierte Statistiken pro User
- **Achievements:** Badges für besondere Leistungen
- **Social Features:** Kommentare, Reactions

### Mögliche Entitäten
- `Notification` - Benachrichtigungen
- `Comment` - Kommentare zu Spielen
- `Achievement` - Erfolge
- `UserStatistics` - Detaillierte Statistiken
