---
status: Draft
owner: "Richard Kolyadko"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-12-13"
feature_size: "M"
target_surfaces: [backend-service, web-frontend]
---

# Software Architecture Document — password-reset

> **Spec:** [spec.md](./spec.md) · **Glossary:** [CONTEXT](./CONTEXT.md) · [Projekt-CONTEXT](../../../CONTEXT.md) · **Ist-Architektur:** [architecture-map.md](../../architecture-map.md)

## 1. Introduction and goals

**Intent.** Ein Teilnehmer, der sein Passwort vergessen hat, stellt über „Passwort vergessen?“ auf dem Login eine Reset-Anfrage und sieht dort, wie er den Admin erreicht. Der Admin sieht die offenen Reset-Anfragen, erzeugt nur für diese Accounts einen einmal nutzbaren, 6 Stunden gültigen Reset-Link und schickt ihn per Direktnachricht; über diesen Link setzt der Teilnehmer ein neues Passwort. So kommt ein Teilnehmer ohne Mailserver und ohne Datenbankeingriff des Admins wieder in seinen Account, und ein vergessenes Passwort führt nicht mehr zu einem zweiten Account (Spec §1, §2).

**Top-3 quality goals (1-liners; full scenarios in §10):**

1. **Sicherheit des Reset-Zugangs:** Reset-Links sind nicht erratbar und nur in nicht umkehrbarer Form gespeichert, nur ein Admin erzeugt sie, sie sind einmal nutzbar, und ein ungültiger Link verrät nicht, warum er ungültig ist.
2. **Korrekte Gültigkeitsfristen:** Ein Reset-Link gilt genau 6 h ab Erzeugung, eine Reset-Anfrage bleibt 7 Tage ab der letzten Anfrage offen und darüber hinaus, solange ihr Reset-Link gültig ist.
3. **Antwortzeit:** Absenden einer Reset-Anfrage sowie Öffnen eines Reset-Links und Speichern des neuen Passworts bleiben innerhalb der p95-Ziele aus Spec §6.

**Stakeholders.**

| Role | Interest | Sign-off owner? |
|---|---|---|
| Teilnehmer | Stellt eine Reset-Anfrage und setzt über den Reset-Link ein neues Passwort | No |
| Admin | Sieht offene Reset-Anfragen, erzeugt Reset-Links oder verwirft Anfragen | No |
| Tech Lead | Freigabe des SAD | Yes |
| Security Lead | Security-Review (Spec §6.1: neue Berechtigungsgrenze, neuer Weg zur Änderung von Zugangsdaten) | Yes |

**Decision overrides.**

- Decision overrides: keine offenen. Der frühere Override „Reset-Zustand ohne Historie (ADR-0003)“ ist seit 2026-12-13 aufgelöst: Die Spec wurde per `/sdd:specify` angepasst (§6.1 ohne Historie, KPIs 1–3 per Strichliste des Admins).

## 2. Constraints

**Technical.**
- TypeScript ^5.7 auf Node 20 (`backend/package.json`, `backend/Dockerfile:1`)
- Backend: NestJS ^11, TypeORM ^0.3.20, class-validator, bcrypt, jsonwebtoken; Frontend: Angular 19.1, Angular Material/CDK 19.1.5, eigene `ui-lib`, @ngx-translate 16, PWA (`frontend/package.json:13-26`)
- PostgreSQL 15 (`docker-compose.yml:3`), Schema nur per TypeORM-Migration
- Ein Nest-Modul pro Feature (controller / service / entity / dto), im Frontend standalone Komponenten mit lazy `loadComponent` (`docs/architecture-map.md` §Conventions)
- Keine neuen Bibliotheken: Zufall und Einweg-Hash des Reset-Links kommen aus dem in Node eingebauten `crypto`; das neue Passwort hasht der `PasswordResetService` selbst mit bcrypt (Cost 10, wie der Entity-Hook `hashPassword` in `backend/src/user/user.entity.ts`), weil Entity-Hooks beim bedingten UPDATE nicht laufen (ADR-0004)
- Keine neue Infrastruktur: kein Scheduler, keine Queue, keine Änderung an den Diensten in `docker-compose.yml` oder an der nginx-Konfiguration

**Organisational.**
- Owner: Richard Kolyadko; Reviewer: Tech Lead, Security Lead
- Deadline und Aufwandsbudget: nicht festgelegt; der Anlass für die Umsetzung ist offen (Spec §8), siehe §11
- **Harte Vorbedingung für den Go-live:** Roadmap-Schritt 1 „Admin-Rolle absichern“ (`admin-role-lockdown`) ist erledigt; ohne ihn ist „nur der Admin erzeugt Reset-Links“ wirkungslos (Spec §1, §6.1)
- Der alte Branch `feature/password_reset` wird nicht erweitert und dient höchstens als Referenz (Spec §1)

**Conventions.**
- Maßgeblich: `AGENTS.md`, `.ai/rules/be-architecture.md`, `.ai/rules/fe-architecture.md`, `.ai/rules/boundaries.md`, `.ai/rules/testing.md`
- Ausnahme von „ein Nest-Modul pro Feature“: Die Reset-Logik ist kein eigenes Modul, sondern ein Unterordner von `backend/src/user/`, weil der Reset-Zustand an `users` liegt (ADR-0003) und Änderungen rund um User und Auth laut `docs/architecture-map.md` nach `backend/src/user/` gehören (§5)
- `ValidationPipe` mit `whitelist`, `forbidNonWhitelisted`, `transform` pro Controller, da es keine globale Pipe gibt (Vorbild `backend/src/notification/notification.controller.ts:23-31`)
- Fehler als Nest-`HttpException`-Subklassen mit kurzem englischem Text (`backend/src/tip/tip.service.ts:35-37`)
- Migrationen unter `backend/src/migrations/<timestamp>-<PascalName>.ts`, Eintrag in `backend/migrations.txt`
- i18n: dieselben Keys in `de.json` und `uk.json`, Cache-Busting-Version in `frontend/src/app/app.config.ts:25` hochzählen

**Regulatory / external.**
- Datenklasse confidential: Ein Reset-Link ist gleichwertig zu einem Passwort (Spec §6.1)
- Keine neuen personenbezogenen Felder; der Reset-Stand am Account besteht nur aus Zeitstempeln und dem Einweg-Hash des Links
- Aufbewahrung: Je Account nur der aktuelle Reset-Stand als Spalten an `users` (ADR-0003); keine Historie, daher keine Aufbewahrungsfrist und kein Cleanup
- Die angezeigte Admin-Kontaktadresse ist eine bewusst veröffentlichte Konfiguration (Spec §6.1)

## 3. Context and scope

Teilnehmer des Tippspiels, die ihr Passwort vergessen haben, erhalten den Zugang zu ihrem Account zurück, ohne dass das System E-Mails verschickt. Die Identitätsprüfung und die Zustellung des Reset-Links laufen bewusst außerhalb des Systems: Der Admin kennt alle Teilnehmer persönlich und schickt den Link per Direktnachricht über einen Messenger oder per E-Mail aus seinem eigenen Postfach. Das System selbst bleibt ohne neue externe Abhängigkeit; die Vertrauensgrenze verläuft am öffentlichen Formular „Passwort vergessen?“ und am öffentlich aufrufbaren Reset-Link.

<!-- brownfield: architecture-map.md (reflects_commit 634bd35; HEAD 2f6132b; alle Commits seit 634bd35 ändern nur Dokumente unter docs/) — NestJS-11-Backend + Angular-19-PWA hinter nginx, PostgreSQL 15, JWT ohne Revocation, kein Mailserver, kein Rate-Limiting -->

**External systems (in / out):**

| Actor or system | Type | Interaction |
|---|---|---|
| Teilnehmer | Person | Stellt über „Passwort vergessen?“ eine Reset-Anfrage, öffnet den Reset-Link, setzt ein neues Passwort und meldet sich an |
| Admin | Person | Sieht offene Reset-Anfragen, erzeugt Reset-Links oder verwirft Anfragen, schickt den Link per Direktnachricht |
| Messenger / privates E-Mail-Postfach des Admins | System (extern, ohne Integration) | Überträgt den Reset-Link vom Admin zum Teilnehmer; das System kennt diesen Kanal nicht und ruft ihn nicht auf |
| Mailserver | — | Bewusst keiner: Es gibt keinen, und das Feature führt keinen ein (Spec §3) |

**C4 Context (L1):**

```mermaid
C4Context
    title password-reset — System Context

    Person(teilnehmer, "Teilnehmer", "Hat sein Passwort vergessen und will wieder in seinen Account")
    Person(admin, "Admin", "Account mit Rolle admin oder super_admin, kennt alle Teilnehmer persönlich")
    System(tippspiel, "Tippspiel", "Web-App für Tipps und Ranglisten, ergänzt um Reset-Anfragen und Reset-Links")
    System_Ext(messenger, "Messenger / E-Mail des Admins", "Direktnachricht außerhalb des Systems, keine Integration")

    Rel(teilnehmer, tippspiel, "Stellt Reset-Anfrage, öffnet Reset-Link, setzt neues Passwort", "HTTPS")
    Rel(admin, tippspiel, "Sieht Reset-Anfragen, erzeugt Reset-Link, verwirft Anfrage", "HTTPS")
    Rel(admin, messenger, "Schickt Reset-Link per Direktnachricht", "manuell")
    Rel(messenger, teilnehmer, "Stellt Reset-Link zu", "manuell")
```

## 4. Solution strategy

**Top strategic choices (the seeds for ADRs):**

1. **Zielplattformen: Backend-Service plus Web-Frontend** — Das bestehende NestJS-Backend bekommt die Reset-Logik, die bestehende Angular-PWA das Formular „Passwort vergessen?“, die Seite zum Setzen des neuen Passworts und die Admin-Übersicht. So bleibt jede Admin-Fähigkeit an die Admin-Rolle gebunden (Qualitätsziel 1, AC-08). → [ADR-0001](adr/0001-build-as-backend-service-plus-web-frontend.md)
2. **UI-Architektur: Integration in die bestehende Angular-SPA** — Drei standalone Komponenten mit lazy `loadComponent`-Route, gebaut aus Angular Material und `ui-lib` nach den Vorbildern Login (öffentliche Seiten) und `bonus-admin` (Admin-Übersicht); kein zweites UI-System. Die Alternative, die Seite hinter dem Reset-Link serverseitig als schlichtes HTML auszuliefern, ist verworfen, weil sie eine zweite UI-Technik ohne `ui-lib` und i18n einführen würde. Inline entschieden, kein ADR: Die Wahl folgt aus dem vorhandenen Stack.
3. **Reset-Link als Zufalls-Token, gespeichert nur als SHA-256-Hash** — 256 Bit aus `crypto.randomBytes`, im Link base64url-kodiert; Einmaligkeit und Entwertung über den Datenbankzustand, kein signiertes JWT. Erfüllt das NFR „≥ 128 Bit Zufall; nur in nicht umkehrbarer Form gespeichert“ ohne geteilten Schlüssel (Qualitätsziel 1). → [ADR-0002](adr/0002-random-token-stored-as-sha256-hash.md)
4. **Reset-Zustand als Spalten an `users`** — Je Account der aktuelle Stand von Reset-Anfrage (erste und letzte Anfrage) und Reset-Link (Hash, Ablaufzeitpunkt); ein neuer Stand überschreibt den alten. Kleinste Schemaänderung, und die Höchstens-eins-Invarianten sind strukturell erfüllt; ohne Historie, wie Spec §6.1 es seit 2026-12-13 festlegt. → [ADR-0003](adr/0003-reset-state-as-columns-on-users.md)
5. **Einlösen per bedingtem UPDATE, Fristen beim Lesen** — Ein Link wird mit einem einzigen bedingten UPDATE eingelöst, das zugleich das Passwort setzt und Link- und Anfragespalten leert; ein gleichzeitiger zweiter Versuch findet nichts mehr. Die 6 h und 7 Tage werden beim Lesen gegen eine injizierbare Uhr geprüft, ohne Scheduler (Qualitätsziel 2). → [ADR-0004](adr/0004-conditional-update-and-read-time-deadlines.md)

Each tactical decision in later sections should trace to one of these seeds. Tactical decisions that *contradict* a strategic choice are red flags — surface them in §11.

## 5. Building block view

Das Feature folgt dem Schichtenstil des Repos: ein Nest-Modul mit dünnem Controller, Logik im Service, TypeORM-Repository direkt im Service, DTOs mit `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) pro Controller. Weil der Reset-Zustand als Spalten an `users` liegt (ADR-0003), lebt die Reset-Logik als Unterordner im Modul `user`: So schreibt nur ein Modul in `users`, und die `UserEntity` bleibt in einer Hand. Im Container-Diagramm ist das Backend ein einziger Container (ein NestJS-Prozess); die Modulgrenze zeigt die interne Zerlegung unten. Im Frontend kommen drei standalone Komponenten mit lazy `loadComponent`-Route hinzu, gebaut aus Angular Material und `ui-lib` (Vorbilder: Login für die öffentlichen Seiten, `bonus-admin` für die Admin-Übersicht). Die Admin-Kontaktadresse kommt aus der Backend-Umgebungsvariable `PASSWORD_RESET_ADMIN_CONTACT` (über `ConfigService`, wie beim Push-Public-Key) und wird über einen öffentlichen Lese-Endpoint ans Formular geliefert; ist sie leer, zeigt das Formular nur den Messenger-Hinweis (AC-02).

**Internal decomposition:**

```
backend/src/user/
├── password-reset/
│   ├── password-reset.controller.ts   öffentlich: Anfrage stellen, Kontaktadresse lesen, Link prüfen, Passwort setzen
│   │                                  Admin (AuthGuard + AdminGuard): Anfragen sehen, Link erzeugen, Anfrage verwerfen
│   ├── password-reset.service.ts      Fristen, Token-Erzeugung + SHA-256, bedingtes UPDATE beim Einlösen
│   ├── dto/                           Anfrage (E-Mail), neues Passwort + Wiederholung, Token
│   └── clock.provider.ts              injizierbare Uhr (fixierbar in Tests)
├── user.entity.ts                     + Reset-Spalten, alle select: false
└── user.module.ts                     registriert PasswordResetController + PasswordResetService
backend/src/migrations/<timestamp>-AddPasswordResetToUsers.ts   + Eintrag in backend/migrations.txt

frontend/src/app/auth/components/forgot-password/   öffentliches Formular „Passwort vergessen?“ (Link vom Login)
frontend/src/app/auth/components/reset-password/    Seite hinter dem Reset-Link
frontend/src/app/password-reset/                    Admin-Übersicht der Reset-Anfragen (lazy Route)
```

**C4 Container (L2):**

```mermaid
C4Container
    title password-reset — Containers

    Person(teilnehmer, "Teilnehmer", "Hat sein Passwort vergessen")
    Person(admin, "Admin", "Rolle admin oder super_admin")
    System_Ext(messenger, "Messenger / E-Mail des Admins", "Manuelle Direktnachricht, keine Integration")

    Container_Boundary(tippspiel, "Tippspiel") {
        Container(spa, "Frontend", "Angular 19 PWA hinter nginx", "Formular Passwort vergessen, Seite zum Setzen des Passworts, Admin-Übersicht der Reset-Anfragen")
        Container(api, "Backend", "NestJS 11 / Node 20", "Modul user mit Unterordner password-reset: Reset-Anfragen, Reset-Links, Einlösen per bedingtem UPDATE, Login, AuthMiddleware, AdminGuard")
    }

    ContainerDb(db, "tippspiel_prod", "PostgreSQL 15", "Tabelle users mit Reset-Spalten")

    Rel(teilnehmer, spa, "Stellt Reset-Anfrage, setzt neues Passwort, meldet sich an", "HTTPS")
    Rel(admin, spa, "Sieht Anfragen, erzeugt Reset-Link, verwirft Anfrage", "HTTPS")
    Rel(admin, messenger, "Schickt Reset-Link", "manuell")
    Rel(messenger, teilnehmer, "Stellt Reset-Link zu", "manuell")
    Rel(spa, api, "Reset-Endpoints und Login unter /api", "JSON, Bearer-JWT für Admin")
    Rel(api, db, "Liest und schreibt users", "TypeORM")
```

## 6. Runtime view

Die Teilnehmer der Abläufe sind die Container aus §5: Frontend, Backend (dort das Modul `user/password-reset`) und `tippspiel_prod`. Die Nachrichten sind fachlich formuliert; Endpoints, HTTP-Methoden und Statuscodes legt die Stufe `api` fest. Hier stehen die drei kritischen Abläufe, die Stufe `sequences` ergänzt danach Abläufe bzw. Zweige für jedes AC aus Spec §5.

**Critical flow 1: Reset-Anfrage stellen (AC-01 bis AC-06)**

```mermaid
sequenceDiagram
    actor Teilnehmer
    participant Frontend
    participant Reset as Backend user/password-reset
    participant DB as tippspiel_prod
    Teilnehmer->>Frontend: öffnet Passwort vergessen
    Frontend->>Reset: liest Admin-Kontaktadresse
    Reset-->>Frontend: Adresse oder leer
    Frontend-->>Teilnehmer: Formular mit Kontaktadresse und Messenger-Hinweis
    Teilnehmer->>Frontend: sendet E-Mail
    Frontend->>Reset: Reset-Anfrage für E-Mail
    Reset->>DB: sucht Accounts mit dieser E-Mail ohne Groß-/Kleinschreibung
    alt genau ein Account
        Reset->>DB: setzt letzte Anfrage auf jetzt, erste Anfrage nur ohne offene Anfrage
        Note over Reset,DB: Link-Spalten bleiben unberührt, ein gültiger Link bleibt gültig (AC-06)
        Reset-->>Frontend: Anfrage eingegangen
        Frontend-->>Teilnehmer: Bestätigung und Hinweis, sich beim Admin zu melden
    else kein Account
        Reset-->>Frontend: kein Account mit dieser E-Mail
        Frontend-->>Teilnehmer: Hinweis auf Registrierung
    else mehrere Accounts
        Reset-->>Frontend: Treffer nicht eindeutig
        Frontend-->>Teilnehmer: Bitte direkt beim Admin melden
    end
```

**Critical flow 2: Admin erzeugt einen Reset-Link (AC-07 bis AC-11)**

```mermaid
sequenceDiagram
    actor Admin
    participant Frontend
    participant Reset as Backend user/password-reset
    participant DB as tippspiel_prod
    Admin->>Frontend: öffnet Übersicht der Reset-Anfragen
    Frontend->>Reset: offene Reset-Anfragen mit Admin-Token
    Note over Reset: AuthGuard und AdminGuard prüfen die Rolle
    Reset->>DB: liest offene Anfragen, letzte Anfrage innerhalb von 7 Tagen oder Link noch gültig
    Reset-->>Frontend: Anfragen, neueste zuerst, ggf. mit Link gültig bis
    Admin->>Frontend: erzeugt Reset-Link für einen Account
    Frontend->>Reset: Reset-Link erzeugen
    Reset->>DB: speichert neuen Hash und Ablauf nur bei offener Anfrage mit letzter Anfrage innerhalb von 7 Tagen, alter Link wird überschrieben
    alt Anfrage linkfähig
        Reset-->>Frontend: Link im Klartext und Ablaufzeitpunkt, nur dieses eine Mal
        Frontend-->>Admin: Link mit Kopierfunktion
        Note over Admin: schickt den Link per Direktnachricht an den Teilnehmer
    else keine offene Anfrage
        Reset-->>Frontend: kein Link möglich
        Frontend-->>Admin: Erklärung, dass nur offene Anfragen einen Link erlauben
    end
```

**Critical flow 3: Neues Passwort über den Reset-Link setzen (AC-13 bis AC-17)**

```mermaid
sequenceDiagram
    actor Teilnehmer
    participant Frontend
    participant Reset as Backend user/password-reset
    participant DB as tippspiel_prod
    Teilnehmer->>Frontend: öffnet Reset-Link
    Frontend->>Reset: prüft Token
    Reset->>DB: sucht Account per SHA-256 des Tokens mit Ablauf nach jetzt
    alt Link gültig
        Reset-->>Frontend: Link gültig
        Frontend-->>Teilnehmer: Formular für neues Passwort
        Teilnehmer->>Frontend: neues Passwort und Wiederholung
        Frontend->>Reset: Passwort setzen mit Token
        Reset->>Reset: prüft Länge 8 Zeichen bis 72 Bytes (UTF-8) und Wiederholung
        Reset->>DB: prüft günstig, ob der Link noch gültig ist (SHA-256 des Tokens, Ablauf nach jetzt), sonst sofort Link ungültig ohne bcrypt
        Reset->>Reset: hasht mit bcrypt
        Reset->>DB: bedingtes UPDATE setzt Passwort und leert Link und Anfrage, nur wenn Hash passt und Link nicht abgelaufen
        Note over Reset,DB: Anfrage gilt als erledigt, auch wenn ihre letzte Anfrage älter als 7 Tage ist (AC-13)
        alt eine Zeile geändert
            Reset-->>Frontend: Erfolg mit gespeicherter E-Mail
            Frontend-->>Teilnehmer: Erfolg und Weg zum Login
        else keine Zeile geändert
            Reset-->>Frontend: Link ungültig
            Frontend-->>Teilnehmer: Link ungültig oder abgelaufen, beim Admin melden
        end
    else Link ungültig
        Reset-->>Frontend: Link ungültig
        Frontend-->>Teilnehmer: Link ungültig oder abgelaufen, beim Admin melden
    end
```

**Critical flow 4: asynchrone Verarbeitung** — N/A: Das Feature hat keine asynchronen Abläufe, keine Events und keinen Scheduler (ADR-0004).

Die folgenden Abläufe ergänzt die Stufe `sequences`, damit jede User Story und jedes AC aus Spec §5 gezeigt ist. Ihre Teilnehmer sind generisch: `<user>` ist die handelnde Person (Teilnehmer, Besucher oder Admin), `<ui>` das Frontend, `<service>` das Backend mit dem Modul `user/password-reset` und `<data-store>` die Datenbank. Mit „persists“ markierte Notizen sind Schreibzugriffe für `data-model`.

### Ablauf 5: Ergänzung zu Ablauf 1 — ungültige E-Mail-Eingabe (US-01, AC-04)

```mermaid
sequenceDiagram
    autonumber
    actor P as <user>
    participant U as <ui>
    participant S as <service>
    Note over P,U: Vorbedingung: Besucher hat das Formular Passwort vergessen geöffnet (Ablauf 1)
    P->>U: sendet leeres Feld oder keine gültige E-Mail-Adresse
    alt Formular erkennt die ungültige Eingabe
        U-->>P: Hinweis, dass eine gültige E-Mail-Adresse nötig ist
    else Eingabe erreicht das Backend trotzdem
        U->>S: Reset-Anfrage mit ungültiger E-Mail
        S->>S: Eingabeprüfung lehnt die E-Mail ab
        S-->>U: Eingabe ungültig
        U-->>P: Hinweis, dass eine gültige E-Mail-Adresse nötig ist
    end
    Note over P,S: Nachbedingung: keine Reset-Anfrage gespeichert, kein Zugriff auf den data-store
```

### Cross-cutting: Ablauf 6 — Admin-Aktion ohne Admin-Rolle (US-02, US-03, US-04, AC-08)

```mermaid
sequenceDiagram
    autonumber
    actor P as <user>
    participant U as <ui>
    participant S as <service>
    participant D as <data-store>
    Note over P,S: Vorbedingung: Teilnehmer ohne Admin-Rolle oder nicht angemeldeter Besucher
    P->>U: ruft Übersicht der Reset-Anfragen auf oder löst Link erzeugen bzw. Verwerfen aus
    U->>S: Admin-Aktion mit Teilnehmer-Token oder ohne Token
    S->>S: Anmeldung und Admin-Rolle prüfen, bevor die Aktion läuft
    alt nicht angemeldet
        S-->>U: Anmeldung erforderlich
        U-->>P: keine Anfragen, kein Link, Verweis auf Login
    else angemeldet, aber ohne Admin-Rolle
        S-->>U: Aktion nicht erlaubt
        U-->>P: keine Anfragen, kein Link, Hinweis auf fehlende Berechtigung
    end
    Note over S,D: kein Lese- oder Schreibzugriff auf den data-store
    Note over P,S: Nachbedingung: keine Reset-Anfrage angezeigt, kein Link erzeugt, keine Anfrage verworfen
```

### Ablauf 7: Reset-Anfrage verwerfen (US-04, AC-12)

```mermaid
sequenceDiagram
    autonumber
    actor A as <user>
    participant U as <ui>
    participant S as <service>
    participant D as <data-store>
    Note over A,S: Vorbedingung: Admin ist angemeldet und sieht die Übersicht der Reset-Anfragen (Ablauf 2)
    A->>U: verwirft die Reset-Anfrage eines Accounts
    U->>S: Reset-Anfrage verwerfen für Account
    S->>D: bedingtes Update leert Anfrage und Link des Accounts, nur wenn die Anfrage offen ist
    Note over S,D: persists Reset-Stand des Accounts (Anfrage verworfen, ein erzeugter Link entwertet)
    alt Anfrage war offen
        S-->>U: Anfrage verworfen
        U-->>A: Anfrage verschwindet aus der Übersicht
    else Anfrage ist nicht mehr offen
        S-->>U: keine offene Anfrage
        U-->>A: Hinweis und neu geladene Übersicht ohne diese Anfrage
    end
    Note over A,S: Nachbedingung: kein Link erzeugbar bis zu einer neuen Reset-Anfrage, ein vorher erzeugter Link ist ungültig
```

### Ablauf 8: Ergänzung zu Ablauf 3 — ungültiges neues Passwort (US-05, AC-14)

```mermaid
sequenceDiagram
    autonumber
    actor P as <user>
    participant U as <ui>
    participant S as <service>
    participant D as <data-store>
    Note over P,U: Vorbedingung: Teilnehmer ist im Formular eines gültigen Reset-Links (Ablauf 3)
    P->>U: gibt Passwort mit weniger als 8 Zeichen oder mehr als 72 Bytes (UTF-8) ein oder eine abweichende Wiederholung
    alt Formular erkennt den Fehler
        U-->>P: konkreter Grund, zu kurz, zu lang oder Wiederholung stimmt nicht
    else Eingabe erreicht das Backend trotzdem
        U->>S: Passwort setzen mit Token
        S->>S: prüft Länge 8 Zeichen bis 72 Bytes (UTF-8) und Wiederholung vor jedem Datenbankzugriff
        S-->>U: Eingabe ungültig mit konkretem Grund
        U-->>P: konkreter Grund, Formular bleibt offen
    end
    Note over S,D: kein Schreibzugriff, der Reset-Stand des Accounts bleibt unverändert
    Note over P,S: Nachbedingung: nichts gespeichert, der Link bleibt gültig und kann erneut verwendet werden
```

### Ablauf 9: Mit neuem Passwort anmelden (US-06, AC-16)

```mermaid
sequenceDiagram
    autonumber
    actor P as <user>
    participant U as <ui>
    participant S as <service>
    participant D as <data-store>
    Note over P,S: Vorbedingung: Teilnehmer hat über einen Reset-Link ein neues Passwort gesetzt (Ablauf 3)
    P->>U: meldet sich mit E-Mail in der gespeicherten Schreibweise und Passwort an
    U->>S: Login mit E-Mail und Passwort
    S->>D: liest Account zur E-Mail wie bisher beim Login
    D-->>S: Account mit Passwort-Hash
    S->>S: vergleicht Passwort mit dem gespeicherten Hash
    alt neues Passwort
        S-->>U: Anmeldung erfolgreich mit neuer Sitzung
        U-->>P: angemeldet, kann weiter tippen
    else altes oder falsches Passwort
        S-->>U: Anmeldedaten falsch
        U-->>P: Hinweis wie bei jedem fehlgeschlagenen Login
    end
    Note over P,S: Nachbedingung: bestehende Anmeldungen auf anderen Geräten bleiben gültig (Spec §3), der Login selbst bleibt unverändert
```

**Abdeckung (User Stories und ACs → Abläufe):**

| Spec | Gezeigt in |
|---|---|
| US-01 | Ablauf 1, Ablauf 5 |
| US-02 | Ablauf 2, Ablauf 6 |
| US-03 | Ablauf 2, Ablauf 6 |
| US-04 | Ablauf 7, Ablauf 6 |
| US-05 | Ablauf 3, Ablauf 8 |
| US-06 | Ablauf 9 |
| AC-01 | Ablauf 1, Zweig „genau ein Account“ |
| AC-02 | Ablauf 1, Lesen der Admin-Kontaktadresse („Adresse oder leer“) |
| AC-03 | Ablauf 1, Zweig „kein Account“ |
| AC-04 | Ablauf 5 |
| AC-05 | Ablauf 1, Zweig „mehrere Accounts“ |
| AC-06 | Ablauf 1, Schreibschritt „setzt letzte Anfrage auf jetzt, erste Anfrage nur ohne offene Anfrage“ und Notiz „Link-Spalten bleiben unberührt“ |
| AC-07 | Ablauf 2, Lesen der offenen Anfragen (letzte Anfrage innerhalb von 7 Tagen oder Link noch gültig) |
| AC-08 | Ablauf 6 (Cross-cutting, beide Zweige) |
| AC-09 | Ablauf 2, Zweig „Anfrage offen“ |
| AC-10 | Ablauf 2, Zweig „keine offene Anfrage“ |
| AC-11 | Ablauf 2, Schreibschritt „alter Link wird überschrieben“ |
| AC-12 | Ablauf 7 |
| AC-13 | Ablauf 3, Zweig „eine Zeile geändert“ |
| AC-14 | Ablauf 8 |
| AC-15 | Ablauf 3, Zweig „Link ungültig“ |
| AC-16 | Ablauf 9 |
| AC-17 | Ablauf 3, Zweig „keine Zeile geändert“ |

**Hinweise für design und data-model (nur markiert, kein ADR):**

- Die Abläufe 1–3 aus `design` nennen konkrete Teilnehmer (Frontend, Backend `user/password-reset`, `tippspiel_prod`) und tragen keine „persists“-Notizen. Sie bleiben unverändert. Ihre Schreibschritte für `data-model`: Ablauf 1 schreibt die Zeitpunkte der Anfrage, Ablauf 2 Hash und Ablauf des Links, Ablauf 3 das Passwort und leert Link und Anfrage per bedingtem UPDATE.
- „Offen“ heißt in jedem Ablauf dasselbe Prädikat beim Lesen: Anfragespalten gesetzt und entweder letzte Anfrage innerhalb von 7 Tagen oder Link-Ablauf nach jetzt (Spec AC-07, AC-10; ADR-0004). Es gilt für die Übersicht (Ablauf 2), das Verwerfen (Ablauf 7) und die erste Anfrage (Ablauf 1). Ein **neuer** Link verlangt zusätzlich eine letzte Anfrage innerhalb von 7 Tagen (Ablauf 2); eine Anfrage, die nur noch durch ihren Link offen ist, lässt sich nicht per neuem Link verlängern.
- Ablauf 7 braucht für das Verwerfen ein bedingtes Update „nur wenn die Anfrage offen ist“, analog zum Einlösen (ADR-0004). Ein eigenes ADR ist nicht nötig. Verwerfen leert den Stand ohne Historie (ADR-0003).
- Ablauf 9 nutzt den bestehenden Login unverändert, es gibt keinen neuen Teilnehmer und keine Schemaänderung.
- Für keinen Ablauf ist ein Teilnehmer nötig, den §5 nicht deklariert. Asynchrone Abläufe gibt es nicht (Critical flow 4).

## 7. Deployment view

Keine neue Infrastruktur: Das Feature läuft in den bestehenden Containern aus `docker-compose.yml` (postgres, backend, frontend als nginx mit `/api`-Proxy), jeweils eine Instanz. Neu sind eine TypeORM-Migration, die die Reset-Spalten an `users` anfügt (Eintrag in `backend/migrations.txt`), die optionale Backend-Umgebungsvariable `PASSWORD_RESET_ADMIN_CONTACT` (in `.env.*` bzw. `docker-compose.yml`; leer bedeutet: nur Messenger-Hinweis) und ein Frontend-Release mit hochgezählter i18n-Cache-Version in `frontend/src/app/app.config.ts:25`, damit der Service Worker die neuen Routen und Texte ausliefert.

**Release-Reihenfolge (Go-live-Bedingung):**
- Roadmap-Schritt 1 „Admin-Rolle absichern“ (`admin-role-lockdown`) ist **vor** diesem Feature in Produktion. Durchgesetzt über die Release-Reihenfolge, nicht über ein Feature-Flag; `/sdd:ship` prüft den Punkt vor dem Pull Request (Risiko in §11).
- Reihenfolge des Deploys: Migration → Backend → Frontend. Die neuen Spalten sind nullable, ein Rollback des Backends lässt sie unbenutzt stehen.

**Monitoring:**
- Produktions-Monitoring gibt es nicht (Spec §6); die Latenzziele werden per E2E-Test gegen die lokale Docker-Umgebung gemessen (§10).
- Das Backend loggt Reset-Anfrage, Link erzeugt, Anfrage verworfen und Passwort gesetzt mit Account-ID und, bei Admin-Aktionen, Admin-ID — nie den Token, den Link oder das Passwort (§8).
- Keine Alerts, kein Tracing (nicht vorhanden im Repo).

**Scaling thresholds:**
- Je Account nur die vorhandene `users`-Zeile mit zusätzlichen Spalten (ADR-0003); Datenmenge wächst nicht mit der Zahl der Resets.
- Die Suche nach einem Reset-Link läuft über einen UNIQUE-Index auf den Token-Hash; die Suche per E-Mail ohne Groß-/Kleinschreibung ist bei der Teilnehmerzahl des Tippspiels ohne eigenen Index unkritisch.

## 8. Crosscutting concepts

| Concept | Convention | Where defined |
|---|---|---|
| Authentication | Globale `AuthMiddleware` liest `Authorization: Bearer` und setzt `req.user`; öffentlich ohne Anmeldung: Reset-Anfrage stellen, Admin-Kontaktadresse lesen, Reset-Link prüfen, neues Passwort setzen | `backend/src/user/middlewares/auth.middleware.ts:17-29` |
| Authorization | Reset-Anfragen sehen, Reset-Link erzeugen, Anfrage verwerfen nur mit `@UseGuards(AuthGuard, AdminGuard)` (Rolle admin oder super_admin); jeder Admin darf für jeden Account mit linkfähiger Reset-Anfrage einen Link erzeugen (Spec §6.1, owner-accepted) | `backend/src/guards/admin.guard.ts:16`, `backend/src/user/user.controller.ts:51` |
| Validation | `ValidationPipe` mit `whitelist`, `forbidNonWhitelisted`, `transform` am `PasswordResetController`; E-Mail per `@IsEmail`, neues Passwort 8 Zeichen bis 72 Bytes UTF-8 (`@MinLength(8)`, `@MaxPasswordBytes()`), Pflichtfelder per `@IsDefined()`/`@IsNotEmpty()`, Wiederholung muss übereinstimmen; keine weiteren Regeln, das bisherige Passwort ist erlaubt (AC-04, AC-14) | `backend/src/notification/notification.controller.ts:23-31` |
| Error handling | Nest-`HttpException`-Subklassen mit kurzem englischem Text; jeder ungültige Reset-Link (abgelaufen, benutzt, ersetzt, verworfen, unbekannt) ergibt **denselben** Fehler ohne Grund (AC-15, AC-17) | `backend/src/tip/tip.service.ts:35-37`, hier |
| Token-Transport | Token nur im URL-Fragment des Links und im JSON-Body der Requests, nie in Pfad oder Query; die Seite entfernt ihn nach dem Lesen aus der Adresszeile | [ADR-0005](adr/0005-token-in-url-fragment-and-request-body.md) |
| Token-Speicherung | 256 Bit aus `crypto.randomBytes`, base64url im Link, in der DB nur `SHA-256(token)` mit UNIQUE-Index | [ADR-0002](adr/0002-random-token-stored-as-sha256-hash.md) |
| Password hashing | Das neue Passwort hasht der `PasswordResetService` selbst mit bcrypt (Cost 10, wie der Entity-Hook), bevor er das bedingte UPDATE ausführt — Entity-Hooks laufen bei QueryBuilder-Updates nicht | `backend/src/user/user.entity.ts` (`hashPassword`), [ADR-0004](adr/0004-conditional-update-and-read-time-deadlines.md) |
| Data exposure | Alle Reset-Spalten an `users` sind `select: false`, damit `buildUserResponse` (Spread der Entity) sie nie ausliefert; der Klartext-Token erscheint nur einmal in der Antwort an den Admin (AC-09) | `backend/src/user/user.service.ts:129-135`, [ADR-0003](adr/0003-reset-state-as-columns-on-users.md) |
| Time | Injizierbare Uhr als Provider statt `new Date()`; Zeitstempel als `timestamptz`; Fristen werden beim Lesen geprüft; „offen“ ist ein gemeinsames Prädikat im Service (letzte Anfrage ≥ jetzt − 7 Tage oder Link-Ablauf > jetzt) | [ADR-0004](adr/0004-conditional-update-and-read-time-deadlines.md) |
| E-Mail-Vergleich | Nur in der Reset-Anfrage ohne Groß-/Kleinschreibung (`lower()` auf beiden Seiten); mehrere Treffer → kein Speichern, Verweis an den Admin (AC-05); Login und Registrierung bleiben unverändert (Spec §3) | hier |
| Logging | Nest-Logger; Ereignisse Reset-Anfrage, Link erzeugt, Anfrage verworfen, Passwort gesetzt mit Account-ID bzw. Admin-ID; nie Token, Link, Hash oder Passwort | hier |
| ID strategy | Keine neuen IDs; Bezug über die numerische Account-ID von `users` | `backend/src/user/user.entity.ts:15-16` |
| Internationalisation | Neue Texte als Keys in `de.json` und `uk.json` (gleiche Keys), Cache-Busting-Version in `app.config.ts:25` hochzählen | `frontend/src/app/app.config.ts:25-36` |
| Observability | Kein Tracing, keine Metriken im Repo; nur die Logzeilen oben | — |
| Events | Keine; alle Abläufe synchron im Request | — |
| Rate limiting | Keins; Begrenzung allein über „höchstens eine offene Reset-Anfrage je Account“ (Spec §3, owner-decided) | Spec §3 |

## 9. Architecture decisions

| # | Title | Status | Section |
|---|---|---|---|
| 0001 | Build password reset as backend service plus web frontend | Accepted | §4 |
| 0002 | Use random tokens stored as SHA-256 hashes for reset links | Accepted | §4 |
| 0003 | Store reset state as columns on the users table | Accepted | §4 |
| 0004 | Redeem reset links with a conditional update and evaluate deadlines at read time | Accepted | §4 |
| 0005 | Carry the reset token in the URL fragment and the request body only | Accepted | §8 |

ADR files live under `docs/features/password-reset/adr/NNNN-<title>.md`.

## 10. Quality requirements

Each top-3 goal from §1 expanded into a full scenario. Zielwerte unverändert aus Spec §6; die Prüfmethoden konkretisieren die dort genannte Messung.

**QG-1a. Sicherheit — Erratbarkeit eines Reset-Links**
- **When:** Der Admin erzeugt einen Reset-Link.
- **Then:** Der Token hat ≥ 128 Bit Zufall; nur in nicht umkehrbarer Form gespeichert (Spec §6) — konkret 256 Bit aus `crypto.randomBytes`, in der DB nur `SHA-256(token)` (ADR-0002).
- **How verify:** Unit-Test: erzeugter Token dekodiert auf 32 Byte, der gespeicherte Wert ist der SHA-256-Hash und ungleich dem Token, der Klartext steht in keiner gespeicherten Spalte; dazu Code-Review (Spec §6: „Code-Review + Unit-Test“).

**QG-1b. Sicherheit — Einmaligkeit auch bei Parallelität**
- **When:** Zwei Requests „neues Passwort setzen“ mit demselben gültigen Reset-Link kommen gleichzeitig an (Doppelklick, zwei Tabs).
- **Then:** Genau einer setzt das Passwort; der andere erhält den einheitlichen Fehler „Link ungültig oder abgelaufen“ (AC-13, AC-15, ADR-0004).
- **How verify:** Integrationstest gegen echtes PostgreSQL in der lokalen Docker-Umgebung: zwei parallele Requests, Assertion auf genau einen Erfolg und auf leere Link-Spalten danach.

**QG-1c. Sicherheit — nur Admins lösen Resets aus**
- **When:** Ein angemeldeter Teilnehmer ohne Admin-Rolle oder ein nicht angemeldeter Besucher versucht, Reset-Anfragen zu sehen, einen Reset-Link zu erzeugen oder eine Anfrage zu verwerfen.
- **Then:** Das System verweigert die Aktion, zeigt keine Anfragen und erzeugt keinen Link (AC-08).
- **How verify:** Backend-E2E-Test (Supertest, `backend/test/`) für alle drei Admin-Aktionen mit Teilnehmer-Token und ohne Token.

**QG-1d. Sicherheit — kein Token in Logs und Antworten**
- **When:** Ein Reset-Link wird erzeugt, geprüft oder eingelöst, oder ein Endpoint liefert einen User aus.
- **Then:** Weder Token noch Hash noch Passwort erscheinen in Logzeilen; keine User-Antwort enthält Reset-Spalten (§8, ADR-0005).
- **How verify:** Unit-Test mit gemocktem Logger auf die Log-Argumente; E2E-Test, dass Login- und Profil-Antworten keine Reset-Felder enthalten.

**QG-2a. Fristen — Gültigkeit eines Reset-Links**
- **When:** Ein Reset-Link wird geöffnet oder eingelöst.
- **Then:** Er ist genau 6 h ab Erzeugung gültig, Toleranz ≤ 1 min (Spec §6).
- **How verify:** Unit-Test mit fixierter Uhr (Spec §6): gültig bei Erzeugung + 5 h 59 min, ungültig bei Erzeugung + 6 h 1 min.

**QG-2b. Fristen — Ablauf einer offenen Reset-Anfrage**
- **When:** Der Admin öffnet die Übersicht oder will einen Link erzeugen.
- **Then:** Eine Reset-Anfrage ist offen bis 7 Tage ab letzter Anfrage (Spec §6); ein vorher erzeugter Link behält seine eigenen 6 h, und solange er gültig ist, bleibt die Anfrage offen (AC-07, AC-10, AC-15).
- **How verify:** Unit-Test mit fixierter Uhr (Spec §6): Anfrage ohne Link bei letzter Anfrage + 7 Tage − 1 min sichtbar und linkfähig, bei + 7 Tage + 1 min nicht; ein bei + 6 Tage 23 h erzeugter Link ist bei + 7 Tage 1 h noch einlösbar, die Anfrage ist dann noch sichtbar und verwerfbar, bei + 7 Tage 5 h 1 min nicht mehr; bei + 7 Tage 1 h wird für diese Anfrage kein neuer Link erzeugt.

**QG-3a. Antwortzeit — Absenden einer Reset-Anfrage**
- **When:** Ein Besucher sendet das Formular „Passwort vergessen?“ ab.
- **Then:** Latency p95 ≤ 500 ms (Spec §6).
- **How verify:** E2E-Test gegen die lokale Docker-Umgebung (Spec §6): 100 Durchläufe, p95 aus den gemessenen Antwortzeiten.

**QG-3b. Antwortzeit — Öffnen eines Reset-Links und Speichern des neuen Passworts**
- **When:** Ein Teilnehmer öffnet einen gültigen Reset-Link und speichert ein neues Passwort.
- **Then:** Latency p95 ≤ 800 ms (inkl. Passwort-Hashing) (Spec §6).
- **How verify:** E2E-Test gegen die lokale Docker-Umgebung (Spec §6): 100 Durchläufe aus Link prüfen und Passwort setzen mit je frisch erzeugtem Link, p95 aus den gemessenen Antwortzeiten.

## 11. Risks and technical debt

| Risk / debt | Severity | Mitigation | Owner |
|---|---|---|---|
| Go-live vor Roadmap-Schritt 1 „Admin-Rolle absichern“: Jeder Account kann sich selbst die Admin-Rolle geben und sich Reset-Links für fremde Accounts erzeugen, also jeden Account übernehmen (Spec §6.1) | High | Release-Reihenfolge (§7): `admin-role-lockdown` ist vorher in Produktion; `/sdd:ship` prüft den Punkt vor dem Pull Request | Richard Kolyadko |
| Bestehende Anmeldungen bleiben nach dem Reset gültig (JWT ohne `expiresIn` und ohne Revocation, `backend/src/user/user.service.ts:119-126`); ein verlorenes oder fremdes Gerät bleibt angemeldet | Medium | Non-goal laut Spec §3; Anlass für die Umsetzung klären (Spec §8), vor `/sdd:ship`; bei Bedarf eigener Roadmap-Schritt | Richard Kolyadko |
| In Produktion gibt es eventuell Accounts, deren E-Mails sich nur in der Groß-/Kleinschreibung unterscheiden (`users.email` ohne UNIQUE, Spec §8) | Low | AC-05 verweist mehrdeutige Treffer an den Admin; Prüfabfrage auf Produktion vor `/sdd:data-model` | Richard Kolyadko |
| Ein Admin kann sich für einen gleich- oder höherrangigen Account (z. B. super_admin) einen Reset-Link erzeugen, nachdem er die Anfrage selbst gestellt hat | Low | Vom Owner akzeptiert (Spec §6.1), alle Admins voll vertrauenswürdig; neu entscheiden, sobald ein weniger vertrauenswürdiger Admin hinzukommt | Richard Kolyadko |
| Es gibt keine globale `ValidationPipe`; ein Controller ohne Pipe würde Zusatzfelder durchlassen (Ursache der Rollen-Lücke) | Low | Pipe mit `whitelist`/`forbidNonWhitelisted` am `PasswordResetController` (§8); E2E-Test mit unerlaubtem Zusatzfeld | Richard Kolyadko |
| Der bcrypt-Hook der `UserEntity` speichert ein Passwort, das mit `$2b$` beginnt, ungehasht (Registrierung, `PUT /user`) | Low | Der Reset-Pfad hasht selbst mit bcrypt (§8) und ist nicht betroffen; Fix der anderen Pfade außerhalb dieses Features | Richard Kolyadko |
| bcrypt verarbeitet nur 72 Byte; ein Passwort mit Mehrbyte-Zeichen über 72 Byte würde beim Hashen abgeschnitten | Low | Behoben (review-2026-12-18 F-10): Spec AC-14 zählt 72 Bytes (UTF-8), Backend (`@MaxPasswordBytes()`) und Frontend (`maxBytes(72)`) prüfen die Byte-Grenze und melden „zu lang“ | Richard Kolyadko |
| Eine alte PWA-Version im Service-Worker-Cache kennt die neuen Routen und Texte nicht | Low | Cache-Busting-Version in `app.config.ts:25` mit dem Release hochzählen (§7) | Richard Kolyadko |
| Die Roadmap-Zone für Schritt 2 nennt `backend/src/password-reset/` (neu); die Reset-Logik liegt jetzt in `backend/src/user/password-reset/` (§5) | Low | Roadmap-Zone bei `/sdd:tasks` anpassen; Parallelität mit Schritt 1 prüfen, weil beide `backend/src/user/` berühren | Richard Kolyadko |
| Deadline und Aufwandsbudget sind nicht festgelegt (§2) | Low | Festlegen, sobald der Anlass bekannt ist (Spec §8) | Richard Kolyadko |

**Accepted debt (acceptable in v1, plan to fix later):**
- Keine Historie von Reset-Anfragen und Reset-Links; ein neuer Stand überschreibt den alten, ein abgelaufener letzter Stand bleibt bis dahin unbegrenzt stehen (ADR-0003, ADR-0004, Spec §6.1). Die KPIs 1–3 erhebt der Admin von Hand (Spec §7). Ein späterer Umbau auf eigene Tabellen oder eine Ereignis-Tabelle ist möglich, verlorene Historie nicht.
- Bestehende Anmeldungen bleiben nach einem Reset gültig (Spec §3).
- E-Mails werden nur im Formular „Passwort vergessen?“ ohne Groß-/Kleinschreibung verglichen; Login und Registrierung bleiben unverändert (Roadmap-Schritt 3).
- Kein Rate-Limiting; Begrenzung allein über „höchstens eine offene Reset-Anfrage je Account“ (Spec §3).
- Das Formular verrät, ob eine E-Mail registriert ist; bewusst akzeptiert, weil die offene Registrierung das schon heute verrät (Spec §6.1).

## 12. Glossary

| Term | Meaning |
|---|---|
| Teilnehmer | Ein registrierter Account, der in Meisterschaften Spiele tippt; NOT Admin (ein Teilnehmer hat keine Verwaltungsrechte). |
| Admin | Ein Account mit der Rolle admin oder super_admin, der Meisterschaften verwaltet und Reset-Links erzeugt; NOT Owner einer Meisterschaft. |
| Reset-Anfrage | Die gespeicherte Bitte eines Accounts um einen Passwort-Reset, ausgelöst über das Formular „Passwort vergessen?“; berechtigt zu nichts, erlaubt dem Admin nur, einen Reset-Link zu erzeugen. Hier als Spalten an `users` (ADR-0003). |
| Offene Reset-Anfrage | Eine Reset-Anfrage, die weder verworfen noch erledigt ist und deren letzte Anfrage höchstens 7 Tage zurückliegt oder die einen noch gültigen Reset-Link hat (Spec AC-07, AC-10); die Fristen werden beim Lesen geprüft (ADR-0004). |
| Reset-Link | Eine vom Admin erzeugte, einmal nutzbare und 6 Stunden gültige Adresse, über die ein Account ein neues Passwort setzt; Form `/reset-password#<token>` (ADR-0005). |
| Token | Der zufällige Teil eines Reset-Links (256 Bit, base64url); nur der Admin sieht ihn einmal im Klartext, gespeichert wird nur sein SHA-256-Hash (ADR-0002). |
| Gültiger Reset-Link | Ein Reset-Link, dessen Hash am Account gespeichert und dessen Ablaufzeitpunkt noch nicht erreicht ist; ein neuerer Link, das Verwerfen der Anfrage oder das Einlösen machen ihn ungültig. |
| Einlösen | Das Setzen des neuen Passworts über einen gültigen Reset-Link; ein einziges bedingtes UPDATE, das den Link verbraucht und die Anfrage erledigt, auch wenn ihre letzte Anfrage älter als 7 Tage ist (AC-13, ADR-0004). |
| Admin-Kontaktadresse | Die in `PASSWORD_RESET_ADMIN_CONTACT` konfigurierte, bewusst veröffentlichte Adresse, die das Formular „Passwort vergessen?“ zeigt. |
| Höchstens eine offene Reset-Anfrage | Invariante: Ein Account hat höchstens eine offene Reset-Anfrage; eine erneute Anfrage aktualisiert nur den Zeitpunkt der letzten Anfrage, ein gültiger Reset-Link bleibt gültig (AC-06). |
| Höchstens ein gültiger Reset-Link | Invariante: Ein Account hat höchstens einen gültigen Reset-Link; ein neu erzeugter Link entwertet den vorherigen. |
| Linkfähige Reset-Anfrage | Eine offene Reset-Anfrage, deren letzte Anfrage höchstens 7 Tage zurückliegt; nur für sie kann ein Reset-Link erzeugt werden (CONTEXT.md). |
| Link nur bei linkfähiger Anfrage | Invariante: Ein Reset-Link kann nur für einen Account mit linkfähiger Reset-Anfrage erzeugt werden. |
