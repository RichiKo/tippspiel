# Tracker — password-reset

> Status of every task in the epic. `implement` updates **Status** and **Step** after every
> subagent it runs (and commits them with the task), so this table shows where the run is right now.
> Status: `todo` · `in_progress` · `blocked` · `review` · `done`.
> Step: `SELECT` · `RED` · `GREEN` · `REFACTOR` · `GATE` · `REVIEW` · `COMMIT` (`—` before the task starts).
> A `blocked` row carries its reason in Step, e.g. `GATE — lint red after 3 retries`.

| # | Task | Layer | Owner | Estimate | Blocked by | Status | Step |
|---|---|---|---|---|---|---|---|
| T1 | Reset-Spalten an users per Migration anlegen und in der UserEntity abbilden | migration | Richard Kolyadko | S | — | done | COMMIT |
| T2 | Uhr, Fristen-Prädikate und Reset-Token als reine Bausteine bauen | domain | Richard Kolyadko | S | — | done | COMMIT |
| T3 | Reset-Anfrage stellen und Admin-Kontaktadresse liefern im PasswordResetService | app | Richard Kolyadko | M | T1, T2 | done | COMMIT |
| T4 | Offene Anfragen auflisten, Reset-Link erzeugen und Anfrage verwerfen im PasswordResetService | app | Richard Kolyadko | M | T3 | done | COMMIT |
| T5 | Reset-Link prüfen und per bedingtem UPDATE einlösen im PasswordResetService | app | Richard Kolyadko | M | T4 | done | COMMIT |
| T6 | PasswordResetController mit DTOs, Validierung und Admin-Guards anlegen und im UserModule registrieren | ports | Richard Kolyadko | M | T5 | done | COMMIT |
| T7 | Backend-E2E-Tests für Berechtigung, Login nach Reset, paralleles Einlösen und Datenschutz schreiben | tests | Richard Kolyadko | M | T6 | done | COMMIT |
| T8 | Latenz-Test für Reset-Anfrage sowie Link prüfen und Passwort setzen gegen die lokale Docker-Umgebung schreiben | tests | Richard Kolyadko | S | T6 | done | COMMIT |
| T9 | Frontend-Client, Typen und alle i18n-Texte für den Passwort-Reset anlegen | ui | Richard Kolyadko | M | — | done | COMMIT |
| T10 | Formular „Passwort vergessen?“ als standalone Komponente bauen | ui | Richard Kolyadko | M | T9 | done | COMMIT |
| T11 | Seite hinter dem Reset-Link zum Setzen des neuen Passworts bauen | ui | Richard Kolyadko | M | T9 | done | COMMIT |
| T12 | Admin-Übersicht der offenen Reset-Anfragen als Liste bauen | ui | Richard Kolyadko | M | T9 | done | COMMIT |
| T13 | Reset-Link erzeugen mit Kopierfunktion und Anfrage verwerfen in der Admin-Übersicht | ui | Richard Kolyadko | M | T12 | done | COMMIT |
| T14 | Routen, Link „Passwort vergessen?“ im Login und Admin-Einstieg im Header verdrahten | wiring | Richard Kolyadko | S | T10, T11, T13 | done | COMMIT |
| T15 | API-, ERD- und Deployment-Doku für den Passwort-Reset nachziehen | docs | Richard Kolyadko | S | T6 | done | COMMIT |
| T16 | requestReset als ein bedingtes UPDATE ohne vorheriges Lesen umbauen | app | Richard Kolyadko | S | — | done | COMMIT |
| T17 | redeem prüft den Token günstig vor dem bcrypt-Hashing | app | Richard Kolyadko | S | T16 | done | COMMIT |
| T18 | Pflichtfelder und Byte-Grenze im Redeem-DTO prüfen | ports | Richard Kolyadko | S | — | done | COMMIT |
| T19 | UNIQUE-Index auf resetTokenHash in der UserEntity abbilden und Latenz-Anleitung auf Migrationen umstellen | migration | Richard Kolyadko | S | — | done | COMMIT |
| T20 | Formular „Passwort vergessen?“: Link zur Registrierung und Admin-Kontakt in beiden Zuständen | ui | Richard Kolyadko | M | — | done | COMMIT |
| T21 | Seite „Passwort setzen“: eigener Fehlerzustand mit „Erneut versuchen“ bei Netzwerk- und Serverfehlern | ui | Richard Kolyadko | S | — | done | COMMIT |
| T22 | Seitenlayout für „Passwort vergessen?“ und „Passwort setzen“ im Stil der Auth-Seiten, Stile zusammenführen | ui | Richard Kolyadko | S | T20, T21 | done | COMMIT |
| T23 | Passwortgrenzen in den Fehlermeldungen nennen und als Hinweis am Passwortfeld zeigen | ui | Richard Kolyadko | S | T18, T22 | done | COMMIT |
| T24 | Admin-Aktionen „Link erzeugen“ und „Verwerfen“ während des Requests sperren | ui | Richard Kolyadko | S | — | done | COMMIT |
| T25 | Admin-Übersicht meldet bei 401 ab und führt zum Login statt im Kreis | ui | Richard Kolyadko | S | T24 | done | COMMIT |
| T26 | Admin-Übersicht ans Seitenmuster anpassen, Tabelle mobil scrollbar | ui | Richard Kolyadko | S | T25 | done | COMMIT |
| T27 | Eigenes Icon für „Reset-Anfragen“ im Header, auch im mobilen Menü | ui | Richard Kolyadko | S | — | done | COMMIT |
| T28 | Vertrag und Doku auf die Byte-Grenze (AC-14) und die Vorab-Prüfung in redeem nachziehen | docs | Richard Kolyadko | S | — | done | COMMIT |
| T29 | 7-Tage-Grenze in requestReset gegen echte DB und im Unit-Test absichern | tests | Richard Kolyadko | S | — | done | COMMIT |
| T30 | E2E-Interleave-Fall: Verwerfen zwischen Lesen und UPDATE in requestReset | tests | Richard Kolyadko | S | T29 | done | COMMIT |
| T31 | Typfehler im Redeem-Body liefern genau einen Grund invalid | ports | Richard Kolyadko | S | — | done | COMMIT |
| T32 | p95-Werte der Latenz-Anleitung mit dem Migrations-Aufbau neu messen | tests | Richard Kolyadko | S | T31 | done | COMMIT |
| T33 | Passwort-Hinweistexte korrekt formulieren und Umlaute im Block passwordReset vereinheitlichen | ui | Richard Kolyadko | S | — | done | COMMIT |
| T34 | Während einer Admin-Aktion alle Aktionen sperren statt Klicks still zu verwerfen | ui | Richard Kolyadko | S | — | done | COMMIT |
| T35 | „Erneut laden“ auf der Admin-Seite als ui-button | ui | Richard Kolyadko | S | T34 | done | COMMIT |
| T36 | Mobile Abstände für Admin-Seite und Auth-Panel, .auth-panel nur einmal definieren | ui | Richard Kolyadko | S | T35 | done | COMMIT |
| T37 | Auth-Formularstile im Partial zusammenführen, register darauf umstellen | ui | Richard Kolyadko | S | T36 | done | COMMIT |
| T38 | Zustandswechsel auf „Passwort setzen“ für Screenreader ansagen | ui | Richard Kolyadko | S | T37 | done | COMMIT |

**Total:** 38 tasks (T16–T27: Fixes aus review-2026-12-18, T28–T38: Fixes aus review-2026-12-18-2), ~22 person-days (S ≈ 0,5 Tag, M ≈ 1 Tag).
