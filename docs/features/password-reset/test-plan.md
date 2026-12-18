---
status: Draft
owner: "Richard Kolyadko"
reviewers: ["Implementing engineer", "Tech Lead"]
updated_at: "2026-12-18"
feature_size: "M"
---

# Test plan — password-reset

> **Spec:** [spec.md](./spec.md) §5, §6 · **SAD:** [sad.md](./sad.md) §6, §10 · **Data model:** [data-model.md](./data-model.md) · **Contract:** [contracts/openapi.yaml](./contracts/openapi.yaml) · **Tasks:** [tasks.json](./tasks.json)

Ein Teilnehmer stellt eine Reset-Anfrage, nur ein Admin erzeugt dafür einen einmal nutzbaren, 6 Stunden gültigen Reset-Link, und über diesen Link setzt der Teilnehmer ein neues Passwort, mit dem er sich danach anmeldet.

## Levels

Oberflächen laut `sad.md` `target_surfaces`: `backend-service`, `web-frontend`.

| Level | Scope | Strategy (generic — no tool names) |
|---|---|---|
| Unit | Reine Regeln ohne I/O: Fristen-Prädikate (6 h, 7 Tage) mit fixierter Uhr, Reset-Token und Hash, Passwortregeln, Validierung der Eingaben, Lieferung der Admin-Kontaktadresse aus der Konfiguration. | Im Speicher, Uhr injiziert und fixiert, keine externe Abhängigkeit. |
| Integration | `PasswordResetService` gegen die echte Datenbank: alle Zustandswechsel des Reset-Stands an `users`, die bedingten UPDATEs aus ADR-0004, paralleles Einlösen. | Wegwerf-PostgreSQL, je Suite frisch aufgesetzt, mit den Projekt-Migrationen inklusive der Reset-Migration; Uhr injiziert. Kein gemocktes Repository. |
| Contract | Grenze Frontend ↔ Backend: Antworten und Fehlerformen der Reset-Endpoints. | Die echten Antworten des Backends werden gegen `contracts/openapi.yaml` geprüft; keine handgeschriebenen Stubs. |
| E2E | Backend über seinen echten HTTP-Einstieg mit Guards, Validierung und Login: Berechtigung, Eingabevalidierung am Endpoint, Login nach Reset, Datenschutz der Antworten. | Die App wird mit ihrem echten Modul-Setup gestartet, gegen dasselbe Wegwerf-PostgreSQL. |
| Load | Die beiden Latenz-NFRs aus spec.md §6. | Das Lasttool, das schon im Repo ist, sonst z. B. k6 oder Locust; gegen die lokale Container-Umgebung aus `docker-compose.yml`. |
| Component | Die drei neuen Oberflächen isoliert: Formular „Passwort vergessen?“, Seite hinter dem Reset-Link, Admin-Übersicht samt Aktionen. | Komponente im Test-Harness des Frontends rendern, HTTP-Antworten an der Client-Grenze vorgeben, Ausgabe und Interaktion prüfen; kein App-Start. |
| Visual-regression | — | <!-- N/A: kein Werkzeug und keine Referenzbilder im Repo; die neuen Ansichten nutzen nur bestehende ui-lib-Bausteine, das Aussehen prüft das Review (Owner-Entscheidung 2026-12-18). --> |
| E2E-through-UI | — | <!-- N/A: im Repo ist kein Browser-Testwerkzeug eingeführt; abgesichert wird getrennt über component-Tests im Frontend, e2e-Tests im Backend und den contract-Test. Die Verdrahtung von Route, Login-Link und Admin-Einstieg (T14) wird manuell geprüft (Owner-Entscheidung 2026-12-18). --> |

## AC coverage

| AC (spec.md §5) | Test name (intent-based) | Level | Expected outcome |
|---|---|---|---|
| AC-01 (happy path) | `request for known email in other casing stores one open request for that account` | integration | Für genau diesen Account ist eine Anfrage offen, erste und letzte Anfrage tragen den Zeitpunkt der fixierten Uhr; kein anderer Account ist verändert. |
| AC-01 (happy path) | `forgot-password form shows confirmation after successful submit` | component | Das Formular zeigt die Bestätigung, dass die Anfrage eingegangen ist, und den Hinweis, sich beim Admin zu melden. |
| AC-02 (happy path) | `admin contact is the configured address or empty when none is configured` | unit | Mit Konfiguration wird die Adresse geliefert, ohne Konfiguration nichts. |
| AC-02 (happy path) | `forgot-password form shows admin contact and messenger hint` | component | Kontaktadresse und Messenger-Hinweis sind sichtbar. |
| AC-02 (happy path) | `forgot-password form shows only messenger hint without configured address` | component | Nur der Messenger-Hinweis ist sichtbar, keine leere Adresszeile. |
| AC-03 (error) | `unknown email stores no request and reports no account` | integration | Keine Reset-Anfrage gespeichert; das Ergebnis meldet „kein Account mit dieser E-Mail“. |
| AC-03 (error) | `forgot-password form shows no-account message with registration hint` | component | Meldung „kein Account mit dieser E-Mail“ mit Weg zur Registrierung; keine Bestätigung. |
| AC-04 (error) | `malformed or empty email is rejected by request validation` | unit | Leere und formal ungültige Eingaben werden abgelehnt, gültige angenommen. |
| AC-04 (error) | `malformed email is refused at the request endpoint` | e2e | Der Endpoint lehnt die Eingabe ab und speichert nichts; zusätzliche, unbekannte Felder im Request werden nicht übernommen. |
| AC-04 (error) | `forgot-password form blocks submit and asks for valid email` | component | Absenden ist nicht möglich, der Hinweis auf eine gültige E-Mail-Adresse ist sichtbar, es geht kein Request raus. |
| AC-05 (error) | `email matching several accounts case-insensitively stores no request` | integration | Bei zwei Accounts, die sich nur in der Schreibweise unterscheiden, wird nichts gespeichert; das Ergebnis meldet „bitte direkt beim Admin melden“. |
| AC-05 (error) | `forgot-password form asks to contact admin for ambiguous email` | component | Meldung, sich direkt beim Admin zu melden; keine Bestätigung. |
| AC-06 (domain invariant) | `repeated request keeps first timestamp and moves last timestamp` | integration | Weiterhin genau eine offene Anfrage; erster Zeitpunkt unverändert, letzter auf jetzt; das Ergebnis ist dieselbe Bestätigung wie bei einer neuen Anfrage. |
| AC-06 (domain invariant) | `repeated request keeps an existing valid reset link valid` | integration | Der zuvor erzeugte Link lässt sich danach noch einlösen. |
| AC-07 (happy path) | `open-request predicate honours 7-day window and valid link` | unit | Mit fixierter Uhr: offen bei letzter Anfrage + 7 Tage − 1 min, nicht offen bei + 7 Tage + 1 min ohne Link, offen bei + 7 Tage + 1 h mit noch gültigem Link; linkfähig nur innerhalb der 7 Tage. |
| AC-07 (happy path) | `open request list shows only open requests newest first` | integration | Verworfene, erledigte und über 7 Tage alte Anfragen ohne gültigen Link fehlen; die übrigen erscheinen mit Benutzername, E-Mail und letzter Anfrage, die neueste zuerst. |
| AC-07 (happy path) | `open request list reports link expiry and missing link eligibility` | integration | Eine Anfrage mit gültigem Link trägt dessen Ablaufzeitpunkt; eine nicht mehr linkfähige Anfrage ist als solche gekennzeichnet. |
| AC-07 (happy path) | `admin list renders link-valid-until and no-new-link hint` | component | „Link erzeugt, gültig bis …“ und „kein neuer Link möglich, bis erneut angefragt“ erscheinen an den richtigen Einträgen. |
| AC-08 (authorization) | `participant without admin role is refused for list, link creation and discard` | e2e | Alle drei Aktionen werden verweigert; die Antwort enthält keine Anfragen, es entsteht kein Link, der Reset-Stand in der DB ist unverändert. |
| AC-08 (authorization) | `anonymous visitor is refused for list, link creation and discard` | e2e | Wie oben, ohne Anmeldung. |
| AC-08 (authorization) | `admin reset entry is hidden from non-admin users` | component | Teilnehmer ohne Admin-Rolle sehen keinen Einstieg zur Übersicht; die Route ist für sie gesperrt. |
| AC-09 (happy path) | `reset token carries 256 random bits and only its hash is stored` | unit | Token dekodiert auf 32 Byte; gespeichert wird nur der SHA-256-Hash, der sich vom Token unterscheidet. |
| AC-09 (happy path) | `link expiry is creation time plus 6 hours` | unit | Mit fixierter Uhr liegt der Ablauf genau 6 h nach der Erzeugung. |
| AC-09 (happy path) | `creating link for linkable request stores hash and expiry and returns token once` | integration | In der DB stehen Hash und Ablauf, nie der Klartext; der Token kommt nur in der Antwort dieser Erzeugung vor, die Übersicht liefert ihn nicht. |
| AC-09 (happy path) | `generated link is shown once with copy action and expiry` | component | Link, Kopierfunktion und Ablaufzeitpunkt sind sichtbar; nach Neuladen der Übersicht ist der Link nicht mehr zu sehen. |
| AC-10 (domain invariant) | `no link for account without linkable request` | integration | Für nie gestellte, verworfene, erledigte und über 7 Tage alte Anfragen entsteht kein Link; das Ergebnis erklärt, dass eine Anfrage aus den letzten 7 Tagen nötig ist. |
| AC-10 (domain invariant) | `link created before 7-day limit stays valid but no new link is possible` | integration | Ein bei + 6 Tage 23 h erzeugter Link ist bei + 7 Tage 1 h noch einlösbar, die Anfrage bleibt sichtbar und verwerfbar, ein neuer Link wird abgelehnt; bei + 7 Tage 5 h 1 min ist sie nicht mehr offen. |
| AC-10 (domain invariant) | `admin sees explanation when link creation is refused` | component | Die Erklärung zur 7-Tage-Regel erscheint; kein Link wird angezeigt. |
| AC-11 (domain invariant) | `new link invalidates the previous link` | integration | Nach der zweiten Erzeugung ist der erste Link ungültig, nur der neue lässt sich einlösen. |
| AC-12 (happy path) | `discard removes request and invalidates existing link` | integration | Die Anfrage fehlt in der Übersicht, ein vorher erzeugter Link ist ungültig, und bis zu einer neuen Anfrage lässt sich kein Link erzeugen. |
| AC-12 (happy path) | `discarded request disappears from admin list` | component | Nach dem Verwerfen ist der Eintrag aus der Liste verschwunden. |
| AC-13 (happy path) | `valid link sets new password, consumes link and completes request` | integration | Das neue Passwort ist gespeichert (nur als Hash), alle Reset-Spalten sind leer, das Ergebnis enthält die am Account gespeicherte E-Mail; das gilt auch, wenn die letzte Anfrage älter als 7 Tage ist. |
| AC-13 (happy path) | `parallel redemptions of the same link succeed only once` | integration | Von zwei gleichzeitigen Einlösungen gelingt genau eine, die andere bekommt die einheitliche Meldung „ungültig oder abgelaufen“; danach sind die Link-Spalten leer (sad.md QG-1b). |
| AC-13 (happy path) | `reset page shows success with stored email and login link` | component | Erfolgsmeldung mit der gelieferten E-Mail und ein Weg zum Login. |
| AC-14 (error) | `password rule accepts 8 characters to 72 bytes (UTF-8) and requires matching repeat` | unit | 7 und 73 ASCII-Zeichen werden abgelehnt, 8 und 72 angenommen; 36 × „ä“ (72 Bytes) angenommen, 37 × „ä“ (74 Bytes) abgelehnt; abweichende Wiederholung wird abgelehnt; das bisherige Passwort ist erlaubt. |
| AC-14 (error) | `invalid new password stores nothing and keeps link valid` | integration | Passwort und Reset-Stand sind unverändert, derselbe Link lässt sich danach mit einem gültigen Passwort einlösen. |
| AC-14 (error) | `reset page shows concrete reason for invalid password` | component | Der konkrete Grund (zu kurz, zu lang, Wiederholung passt nicht) erscheint, das Formular bleibt offen. |
| AC-15 (domain invariant) | `link validity boundary is 6 hours within one minute` | unit | Mit fixierter Uhr: gültig bei Erzeugung + 5 h 59 min, ungültig bei + 6 h 1 min; das Erreichen der 7 Tage der Anfrage allein macht ihn nicht ungültig. |
| AC-15 (domain invariant) | `expired, used, replaced or discarded link is reported uniformly invalid` | integration | Alle vier Fälle liefern dasselbe Ergebnis „ungültig oder abgelaufen“, ohne Hinweis auf den Grund. |
| AC-15 (domain invariant) | `reset page shows invalid-link message instead of form` | component | Kein Passwort-Formular, nur die Meldung „ungültig oder abgelaufen, beim Admin melden“. |
| AC-16 (cross-context) | `login succeeds with new password and fails with old one` | e2e | Nach dem Reset gelingt die Anmeldung mit der E-Mail in gespeicherter Schreibweise und dem neuen Passwort; mit dem alten scheitert sie. |
| AC-16 (cross-context) | `existing session stays valid after password reset` | e2e | Eine vor dem Reset ausgestellte Anmeldung funktioniert danach weiter. |
| AC-17 (domain invariant) | `link invalidated after page was opened stores nothing on submit` | integration | Link geprüft, dann abgelaufen, ersetzt oder verworfen: Das Einlösen speichert nichts und liefert die Meldung wie in AC-15. |
| AC-17 (domain invariant) | `reset page shows invalid-link message when submit is refused` | component | Nach dem abgelehnten Speichern erscheint dieselbe Meldung wie in AC-15, keine Erfolgsmeldung. |
| AC-01 – AC-17 (boundary) | `password reset responses match the agreed API contract` | contract | Jede Erfolgs- und Fehlerantwort der Reset-Endpoints entspricht in Form und Feldern `contracts/openapi.yaml`. |

## Edge cases / error paths

Jedes Fehler- und Berechtigungs-AC (AC-03, AC-04, AC-05, AC-08, AC-14) hat oben eigene Zeilen. Zusätzlich:

- E-Mail mit führenden oder abschließenden Leerzeichen → erwartet: behandelt wie in AC-04 bzw. AC-01, je nachdem, was die Validierung in T6 festlegt. Der Test prüft, dass dabei kein Account verfehlt und keine zweite Anfrage angelegt wird.
- Reset-Link ohne Token oder mit einem Token, der zu keinem Hash passt → erwartet: dieselbe Meldung „ungültig oder abgelaufen“ wie AC-15 (integration + component).
- Admin erzeugt einen Link für einen Account, den es nicht gibt → erwartet: kein Link, Ablehnung wie in AC-10 (integration).
- Admin verwirft eine Anfrage, die nicht mehr offen ist → erwartet: nichts wird geändert, die Übersicht bleibt gleich (integration).
- Token und Hash tauchen nie in Logzeilen auf → erwartet: kein Klartext-Token, kein Hash, kein Passwort in den Log-Argumenten (unit, sad.md QG-1d).
- Antworten von Login und Profil enthalten keine Reset-Felder → erwartet: keine der vier Reset-Spalten in einer User-Antwort (e2e, sad.md QG-1d).
- Datenbank nicht erreichbar → erwartet: Spec legt kein eigenes Fallback fest; es gilt das bestehende Fehlerverhalten der App. Dafür gibt es keinen eigenen Test.

## Test data

- Seed strategy: Objektliterale bzw. kleine Hilfsfunktionen in den Testdateien nach dem Muster aus `data-model.md` „Test fixtures“: Account ohne Reset-Stand; Account mit offener, linkfähiger Anfrage (`resetLastRequestedAt = now − 1 d`); Account, dessen Anfrage nur noch über den Link offen ist (`now − 7 d − 1 h`, Link läuft bei `now + 5 h` ab); zwei Accounts `User@example.test` und `user@example.test` für AC-05. Alle Zeitpunkte relativ zur fixierten Uhr, nur `example.test`-Adressen.
- Integration dependency: Wegwerf-PostgreSQL. Die Tests starten nur, wenn eine eigene Testdatenbank ausdrücklich angegeben ist, und nie mit den Datenbank-Einstellungen der App (Muster aus `backend/test/notification.e2e-spec.ts`). Die Projekt-Migrationen laufen einmal je Suite. Kein gemocktes Repository.
- Clock: In Service und Fristen-Prädikate wird eine Uhr injiziert (T2); integration- und e2e-Tests stellen sie fest ein, statt zu warten.
- Cleanup boundary: per test. Jeder Test legt seine Accounts selbst an und löscht sie danach, damit die Tests unabhängig voneinander laufen. Die Datenbank wird je Suite aufgesetzt und danach verworfen.

## NFR validation (load)

- NFR „Latency p95 Absenden einer Reset-Anfrage ≤ 500 ms“ → scenario: 1 gleichzeitiger Nutzer, 100 Durchläufe nacheinander (≈ 1–2 min) gegen die lokale Container-Umgebung, abwechselnd neue und wiederholte Anfragen auf angelegte Test-Accounts; assert p95 der Antwortzeit ≤ 500 ms und keine fehlgeschlagenen Requests.
- NFR „Latency p95 Öffnen eines Reset-Links und Speichern des neuen Passworts ≤ 800 ms (inkl. Passwort-Hashing)“ → scenario: 1 gleichzeitiger Nutzer, 100 Durchläufe nacheinander (≈ 1–2 min), je Durchlauf ein frisch erzeugter Link, gemessen wird „Link prüfen + Passwort setzen“; assert p95 ≤ 800 ms und keine fehlgeschlagenen Requests. Das Erzeugen des Links in der Vorbereitung zählt nicht mit.
- Werkzeug: wie unter Levels → Load festgelegt (Task T8).
- Die NFRs zu 6 h, 7 Tagen und ≥ 128 Bit sind keine Last-NFRs; sie stehen oben als unit-Tests mit fixierter Uhr (AC-09, AC-07, AC-15).

## CI placement

- On every PR: unit, component, contract.
- On every PR when a test database is available, sonst vor dem Release: integration und e2e (brauchen das Wegwerf-PostgreSQL).
- Pre-release: load gegen die lokale Container-Umgebung.
