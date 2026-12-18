---
status: Draft
owner: "Richard Kolyadko"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-12-13"
feature_size: "M"
---

# Spec — password-reset

> **Glossary:** [CONTEXT](./CONTEXT.md) · [Projekt-CONTEXT](../../../CONTEXT.md)
> **Reference module / docs / channels used:** [`docs/idea-brief.md`](../../idea-brief.md), [`docs/architecture-map.md`](../../architecture-map.md), [`docs/roadmap.md`](../../roadmap.md) (Schritt 2), Code-Stichproben in `backend/src/user/` und `frontend/src/app/auth/components/register/`.

## 1. Context

Teilnehmer, die ihr Passwort vergessen haben, können sich heute nicht selbst wieder Zugang verschaffen. Ein Reset per E-Mail scheidet aus, weil das Projekt keinen Mailserver hat. Betroffen sind alle Teilnehmer des Tippspiels; der Admin kennt sie persönlich und erreicht sie über die eigene Messenger-Gruppe oder per E-Mail (Brief §2, §3).

Laut Owner gibt es einen konkreten Anlass für die Umsetzung jetzt; Details dazu sind nicht bekannt (Brief §4, siehe §8).

Der Ansatz: Ein Teilnehmer stellt über „Passwort vergessen?“ auf dem Login eine Reset-Anfrage und sieht dort, wie er den Admin erreicht. Der Admin sieht die offenen Reset-Anfragen, erzeugt nur für diese Accounts einen einmal nutzbaren, 6 Stunden gültigen Reset-Link und schickt ihn per Direktnachricht; über diesen Link setzt der Teilnehmer ein neues Passwort (Brief §7, owner-accepted). Die Identitätsprüfung geschieht bewusst manuell durch den Admin.

Traceability: Problem, Nutzer, Out-of-scope und Risiken stammen aus `docs/idea-brief.md` §2–§7. **Vorbedingung für den Go-live:** Die Lücke, über die sich jeder Account selbst die Admin-Rolle geben kann, wird vorher separat geschlossen (Brief §6 Risiko 1, Roadmap Schritt 1 „Admin-Rolle absichern“); ohne diesen Fix ist die Regel „nur der Admin erzeugt Reset-Links“ wirkungslos. Der alte Branch `feature/password_reset` wird nicht erweitert (Brief §5/§7, verworfene Alternative); er dient höchstens als Referenz. Im Spec-Interview vom Owner entschieden: alte Sessions bleiben nach dem Reset gültig; höchstens eine offene Reset-Anfrage je Account; einen neuen Reset-Link gibt es nur innerhalb von 7 Tagen nach der letzten Anfrage (linkfähige Reset-Anfrage); eine fest konfigurierte Admin-Kontaktadresse; Spam-Schutz allein über diese Deduplizierung; Reset-Links sind einmal nutzbar und ein neuer ersetzt den alten; das Formular vergleicht E-Mails ohne Groß-/Kleinschreibung. Nach dem Design-Schritt vom Owner entschieden (2026-12-13): Gespeichert wird je Account nur der aktuelle Reset-Stand ohne Historie (sad.md ADR-0003); die KPIs 1–3 in §7 erhebt der Admin deshalb von Hand.

## 2. Goals

- Ein Teilnehmer mit vergessenem Passwort kommt ohne Datenbankeingriff des Admins wieder in seinen Account (heute setzt der Admin Passwörter per Datenbankeingriff zurück, owner-reported).
- Nur der Admin kann einen Reset auslösen, und nur für Accounts, die selbst darum gebeten haben.
- Ein vergessenes Passwort soll nicht dazu führen, dass ein Teilnehmer einen zweiten Account anlegt.

## 3. Non-goals

- **Automatischer Versand des Reset-Links per E-Mail** — es gibt keinen Mailserver (Brief §5).
- **Identitätsprüfung des Anfragenden in der App** — der Admin kennt alle Teilnehmer persönlich und schickt den Link nur per Direktnachricht (Brief §5).
- **Beenden bestehender Anmeldungen nach dem Reset** — vom Owner im Spec-Interview entschieden: Das hält das Feature klein; ein Reset sperrt ein verlorenes Gerät daher nicht aus (Brief §6 Risiko 2). Bei Bedarf wird es ein eigener Roadmap-Schritt.
- **Vereinheitlichung der E-Mail-Identität bei Login und Registrierung** (Groß-/Kleinschreibung, Duplikate) — das ist Roadmap-Schritt 3 „E-Mail-Identität“; dieses Feature ignoriert die Schreibweise nur im eigenen Anfrageformular.
- **Angleichen der Mindestlänge bei der Registrierung** — das Registrierungsformular verlangt 8 Zeichen, das Backend der Registrierung akzeptiert 6; der Reset verlangt 8 Zeichen wie das Formular, die Registrierung bleibt außerhalb dieses Features.
- **Zusätzliches Rate-Limiting** — vom Owner entschieden: Die Regel „höchstens eine offene Reset-Anfrage je Account“ begrenzt die Admin-Liste bereits auf die Zahl der Accounts.

## 4. User stories

### US-01: Reset anfragen

**As a** Teilnehmer
**I want** über „Passwort vergessen?“ auf dem Login meine E-Mail eingeben und sehen, wie ich den Admin erreiche
**So that** der Admin weiß, dass ich einen Passwort-Reset brauche

### US-02: Offene Reset-Anfragen sehen

**As a** Admin
**I want** alle offenen Reset-Anfragen mit Account und Zeitpunkt sehen
**So that** ich weiß, welche Anfragen offen sind und für welche Accounts ich einen Reset-Link erzeugen darf

### US-03: Reset-Link erzeugen

**As a** Admin
**I want** für einen Account mit linkfähiger Reset-Anfrage einen Reset-Link erzeugen und kopieren
**So that** ich ihn dem Teilnehmer per Direktnachricht schicken kann

### US-04: Reset-Anfrage verwerfen

**As a** Admin
**I want** eine Reset-Anfrage verwerfen, die ich nicht zuordnen kann oder die verdächtig ist
**So that** dafür kein Reset-Link möglich ist und die Liste übersichtlich bleibt

### US-05: Neues Passwort setzen

**As a** Teilnehmer
**I want** über den Reset-Link ein neues Passwort setzen
**So that** ich wieder Zugang zu meinem Account habe

### US-06: Mit neuem Passwort anmelden

**As a** Teilnehmer
**I want** mich nach dem Reset mit dem neuen Passwort anmelden
**So that** ich ohne zweiten Account weiter tippen kann

## 5. Acceptance criteria

### AC-01 (US-01) — happy path

**Given** ein Besucher kennt die E-Mail-Adresse seines Accounts, auch in anderer Groß-/Kleinschreibung, und für den Account gibt es keine offene Reset-Anfrage
**When** er auf dem Login „Passwort vergessen?“ wählt und diese E-Mail absendet
**Then** das System speichert eine Reset-Anfrage für genau diesen Account und bestätigt, dass die Anfrage eingegangen ist und er sich jetzt beim Admin melden soll

### AC-02 (US-01) — happy path

**Given** ein Besucher öffnet das Formular „Passwort vergessen?“
**When** das Formular angezeigt wird
**Then** er sieht die konfigurierte Admin-Kontaktadresse und den Hinweis auf die Messenger-Gruppe; ist keine Kontaktadresse konfiguriert, sieht er nur den Messenger-Hinweis

### AC-03 (US-01) — error

**Given** ein Besucher gibt eine formal gültige E-Mail ein, zu der es keinen Account gibt
**When** er das Formular absendet
**Then** das System speichert keine Reset-Anfrage und teilt ihm mit, dass es keinen Account mit dieser E-Mail gibt und er sich registrieren kann

### AC-04 (US-01) — error

**Given** ein Besucher gibt etwas ein, das keine gültige E-Mail-Adresse ist, oder lässt das Feld leer
**When** er das Formular absendet
**Then** das System nimmt die Eingabe nicht an und zeigt, dass eine gültige E-Mail-Adresse nötig ist

### AC-05 (US-01) — error

**Given** zur eingegebenen E-Mail passen ohne Berücksichtigung der Groß-/Kleinschreibung mehrere Accounts
**When** der Besucher das Formular absendet
**Then** das System speichert keine Reset-Anfrage und bittet ihn, sich direkt beim Admin zu melden

### AC-06 (US-01) — domain invariant

**Given** für den Account gibt es bereits eine offene Reset-Anfrage
**When** der Teilnehmer erneut eine Reset-Anfrage für dieselbe E-Mail absendet
**Then** das System legt keine zweite Anfrage an (höchstens eine offene Reset-Anfrage je Account), setzt den Zeitpunkt der letzten Anfrage auf jetzt, behält den Zeitpunkt der ersten Anfrage bei und zeigt dieselbe Bestätigung wie bei einer neuen Anfrage; ein bereits erzeugter, noch gültiger Reset-Link bleibt gültig

### AC-07 (US-02) — happy path

**Given** es gibt offene, verworfene, erledigte und über 7 Tage alte Reset-Anfragen
**When** ein angemeldeter Admin die Übersicht der Reset-Anfragen öffnet
**Then** er sieht nur die offenen Anfragen — nicht verworfen, nicht erledigt und entweder mit letzter Anfrage vor höchstens 7 Tagen oder mit einem noch gültigen Reset-Link — jeweils mit Benutzername, E-Mail und Zeitpunkt der letzten Anfrage, die neueste zuerst; hat eine Anfrage bereits einen gültigen Reset-Link, sieht er „Link erzeugt, gültig bis <Ablaufzeitpunkt>“; ist eine Anfrage nicht mehr linkfähig, sieht er zusätzlich „kein neuer Link möglich, bis erneut angefragt“

### AC-08 (US-02, US-03, US-04) — authorization

**Given** ein angemeldeter Teilnehmer ohne Admin-Rolle oder ein nicht angemeldeter Besucher
**When** er versucht, die Reset-Anfragen zu sehen, einen Reset-Link zu erzeugen oder eine Anfrage zu verwerfen
**Then** das System verweigert die Aktion, zeigt keine Anfragen an und erzeugt keinen Link, denn nur ein Admin darf Resets auslösen

### AC-09 (US-03) — happy path

**Given** ein Account hat eine linkfähige Reset-Anfrage (offen, letzte Anfrage höchstens 7 Tage her)
**When** der Admin dafür einen Reset-Link erzeugt
**Then** das System zeigt den Link mit einer Kopierfunktion und dem Ablaufzeitpunkt, der 6 Stunden nach der Erzeugung liegt; der Link wird nur dieses eine Mal angezeigt, und um ihn erneut zu schicken, erzeugt der Admin einen neuen Link, solange die Anfrage linkfähig ist (AC-11)

### AC-10 (US-03) — domain invariant

**Given** ein Account hat keine offene Reset-Anfrage, weil sie nie gestellt, verworfen, erledigt oder älter als 7 Tage ohne gültigen Reset-Link ist
**When** der Admin versucht, dafür einen Reset-Link zu erzeugen
**Then** das System erzeugt keinen Link und erklärt, dass ein Reset-Link nur möglich ist, wenn der Account innerhalb der letzten 7 Tage eine Reset-Anfrage gestellt hat; ein bereits vorher erzeugter Link behält dagegen seine eigenen 6 Stunden, auch wenn die Anfrage inzwischen ihre 7 Tage erreicht hat; solange dieser Link gültig ist, bleibt die Anfrage offen, erscheint in der Übersicht und kann verworfen werden, aber auch für sie erzeugt das System keinen neuen Link, bis der Account erneut eine Reset-Anfrage stellt

### AC-11 (US-03) — domain invariant

**Given** für einen Account mit linkfähiger Reset-Anfrage wurde bereits ein noch gültiger Reset-Link erzeugt
**When** der Admin für denselben Account einen neuen Reset-Link erzeugt
**Then** der vorherige Link ist sofort ungültig (höchstens ein gültiger Reset-Link je Account), und nur der neue funktioniert

### AC-12 (US-04) — happy path

**Given** ein Account hat eine offene Reset-Anfrage, eventuell schon mit erzeugtem Reset-Link
**When** der Admin die Anfrage verwirft
**Then** die Anfrage verschwindet aus der Übersicht, für den Account kann bis zu einer neuen Reset-Anfrage kein Link erzeugt werden, und ein bereits erzeugter Link ist ungültig

### AC-13 (US-05) — happy path

**Given** ein Teilnehmer öffnet einen gültigen Reset-Link
**When** er ein neues Passwort und dessen Wiederholung eingibt und speichert
**Then** das System setzt das neue Passwort, bestätigt den Erfolg mit der am Account gespeicherten E-Mail und einem Weg zum Login, der Link ist verbraucht, und die Reset-Anfrage dieses Links ist erledigt, auch wenn ihre letzte Anfrage älter als 7 Tage ist

### AC-14 (US-05) — error

**Given** ein Teilnehmer ist im Formular eines gültigen Reset-Links
**When** er ein Passwort mit weniger als 8 Zeichen oder mehr als 72 Bytes (UTF-8, also höchstens 72 Zeichen ohne Umlaute, mit Umlauten weniger) eingibt oder die Wiederholung nicht übereinstimmt
**Then** das System speichert nichts, zeigt den konkreten Grund, und der Link bleibt gültig; weitere Passwortregeln gibt es nicht, auch das bisherige Passwort ist erlaubt

### AC-15 (US-05) — domain invariant

**Given** ein Reset-Link ist älter als 6 Stunden, wurde schon benutzt, durch einen neueren ersetzt oder seine Anfrage wurde verworfen
**When** jemand diesen Link öffnet
**Then** das System zeigt kein Passwort-Formular, sondern die Meldung, dass der Link ungültig oder abgelaufen ist und er sich beim Admin melden soll, ohne den genauen Grund zu nennen; allein das Erreichen der 7 Tage der Reset-Anfrage macht einen innerhalb seiner 6 Stunden liegenden Link nicht ungültig

### AC-16 (US-06) — cross-context

**Given** ein Teilnehmer hat über einen Reset-Link ein neues Passwort gesetzt
**When** er sich auf dem Login mit seiner E-Mail in der am Account gespeicherten Schreibweise anmeldet
**Then** die Anmeldung gelingt mit dem neuen Passwort und scheitert mit dem alten; bereits bestehende Anmeldungen auf anderen Geräten bleiben bestehen (siehe Non-goals)

### AC-17 (US-05) — domain invariant

**Given** ein Teilnehmer hat das Formular eines gültigen Reset-Links geöffnet, und der Link ist danach abgelaufen, durch einen neueren ersetzt oder seine Anfrage wurde verworfen
**When** er ein gültiges neues Passwort eingibt und speichert
**Then** das System prüft den Link erneut, speichert nichts und zeigt dieselbe Meldung wie in AC-15

## 6. Non-functional requirements

| Aspect | Target | Measurement |
|---|---|---|
| Latency p95 Absenden einer Reset-Anfrage | ≤ 500 ms | E2E-Test gegen die lokale Docker-Umgebung (kein Produktions-Monitoring vorhanden) |
| Latency p95 Öffnen eines Reset-Links und Speichern des neuen Passworts | ≤ 800 ms (inkl. Passwort-Hashing) | E2E-Test gegen die lokale Docker-Umgebung |
| Gültigkeit eines Reset-Links | genau 6 h ab Erzeugung, Toleranz ≤ 1 min | Unit-Test mit fixierter Uhr |
| Ablauf einer offenen Reset-Anfrage | 7 Tage ab letzter Anfrage | Unit-Test mit fixierter Uhr |
| Erratbarkeit eines Reset-Links | ≥ 128 Bit Zufall; nur in nicht umkehrbarer Form gespeichert | Code-Review + Unit-Test |
<!-- N/A: Availability — die App hat kein SLO; dieses Feature führt keines ein. -->

## 6.1 Security / privacy

- **Data classification:** confidential — der Reset-Link ist ein Zugang zu einem Account und damit gleichwertig zu einem Passwort.
- **Personal data touched:** keine neuen personenbezogenen Felder; gespeichert wird je Account nur der aktuelle Reset-Stand: die offene Reset-Anfrage mit Zeitpunkt der ersten und der letzten Anfrage sowie der aktuelle Reset-Link in nicht umkehrbarer Form mit Ablaufzeitpunkt. Erledigte, verworfene und ersetzte Stände werden überschrieben; es gibt keine Historie (Owner-Entscheidung, sad.md ADR-0003). Ein abgelaufener letzter Stand (Zeitpunkte der Anfrage, Link-Hash, Ablaufzeitpunkt) bleibt ohne Aufräumen unbegrenzt gespeichert, bis eine neue Anfrage, ein Verwerfen oder ein Reset ihn überschreibt — vom Owner bewusst akzeptiert, weil er keine neuen Personendaten enthält und der Hash nach Ablauf wertlos ist. Die angezeigte Admin-Kontaktadresse ist eine bewusst veröffentlichte Konfiguration.
- **AuthZ/AuthN impact:** neue Admin-Fähigkeiten „Reset-Anfragen sehen“, „Reset-Anfrage verwerfen“ und „Reset-Link erzeugen“, jeweils nur mit Admin-Rolle. Öffentlich und ohne Anmeldung: Reset-Anfrage stellen, Reset-Link öffnen, neues Passwort setzen; die letzten beiden nur mit gültigem Reset-Link, der genau einen Account bestimmt.
- **Abuse cases:**
  - Selbsternennung zum Admin, um sich selbst Reset-Links für fremde Accounts zu erzeugen: verhindert durch die Vorbedingung „Admin-Rolle absichern“ (Roadmap Schritt 1), die vor dem Go-live erledigt sein muss.
  - Abfragen, welche E-Mails registriert sind: bewusst akzeptiert, weil die offene Registrierung das schon heute verrät (Brief §6 Risiko 4).
  - Anfragen für fremde E-Mails bzw. Massenanfragen: höchstens eine offene Reset-Anfrage je Account begrenzt die Liste; der Admin verwirft verdächtige Anfragen und erzeugt Links nur nach persönlichem Kontakt.
  - Ein Admin erzeugt sich einen Reset-Link für einen Account mit gleicher oder höherer Rolle (z. B. admin → super_admin), nachdem er selbst die Anfrage dafür gestellt hat: vom Owner im Clarify-Schritt bewusst akzeptiert; jeder Admin darf für jeden Account mit linkfähiger Reset-Anfrage einen Link erzeugen, weil alle Admins voll vertrauenswürdig sind. Kommt ein weniger vertrauenswürdiger Admin hinzu, ist diese Entscheidung neu zu treffen.
  - Reset-Link bleibt im Messenger-Verlauf liegen oder wird weitergeleitet: einmal nutzbar, nach 6 Stunden ungültig, durch neueren Link oder Verwerfen sofort entwertet.
  - Raten von Reset-Links: ≥ 128 Bit Zufall; ein ungültiger Link verrät nicht, ob er abgelaufen, benutzt oder ersetzt ist.
- **Security review:** Required — neue Berechtigungsgrenze (Admin-Fähigkeiten) und ein neuer Weg, Zugangsdaten zu ändern.

## 7. Metrics / KPIs

- **Passwort-vergessen-Fälle ohne Datenbankeingriff** — baseline: 0 % (heute nur per Datenbankeingriff des Admins, owner-reported), target: 100 % der gemeldeten Fälle innerhalb von 3 Monaten nach Go-live. Messung: Strichliste des Admins — gemeldete Passwort-vergessen-Fälle vs. davon über einen Reset-Link gelöste Fälle.
- **Median-Zeit von Reset-Anfrage bis erfolgreichem Reset** — baseline: TBD (kein Flow vorhanden; Messplan: Strichliste des Admins mit Datum und Uhrzeit von Meldung bzw. Anfrage und von der Bestätigung des Teilnehmers, dass er wieder drin ist, ausgewertet 3 Monate nach Go-live), target: ≤ 24 h.
- **Anteil erzeugter Reset-Links, die ungenutzt verfallen** — baseline: 0 (neu), target: ≤ 25 % in den ersten 3 Monaten. Messung: Strichliste des Admins — Links, zu denen sich der Teilnehmer nicht innerhalb von 6 Stunden als „wieder drin“ meldet, vs. alle erzeugten Links; durch einen neueren Link ersetzte oder durch Verwerfen entwertete Links zählen nicht als „ungenutzt verfallen“.
- **Neue Doppel-Accounts wegen vergessenem Passwort** — baseline: unbekannt (Messplan: Abfrage auf Accounts mit gleicher E-Mail ohne Beachtung der Schreibweise, siehe §8), target: 0 neue in 3 Monaten nach Go-live.

## 8. Open questions

- [ ] Gibt es in Produktion Accounts, deren E-Mails sich nur in der Groß-/Kleinschreibung unterscheiden? Default now: AC-05 behandelt mehrdeutige Treffer, indem der Teilnehmer an den Admin verwiesen wird. — owner: Richard Kolyadko, due: vor `sdd:data-model`
- [ ] Was ist der konkrete Anlass für die Umsetzung jetzt (Brief §4), und betrifft er ein verlorenes oder fremdes Gerät? Default now: bestehende Anmeldungen bleiben nach dem Reset gültig (Non-goal). — owner: Richard Kolyadko, due: vor `sdd:ship`
- [ ] Contract-Test: Antworten der E2E-Suite (Erfolg und jeder Fehlercode) gegen die Schemas aus `contracts/openapi.yaml` validieren (test-plan.md:78; Review 2026-12-18, F-02). Default now: manueller Abgleich im Review ergab keine Abweichung. — owner: Richard Kolyadko, due: nach Go-live
