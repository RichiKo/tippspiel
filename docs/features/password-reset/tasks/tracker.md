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
| T4 | Offene Anfragen auflisten, Reset-Link erzeugen und Anfrage verwerfen im PasswordResetService | app | Richard Kolyadko | M | T3 | blocked | GATE — test defect: logSpy installed before Nest compile trips not.toHaveBeenCalled (spec lines 366, 407) |
| T5 | Reset-Link prüfen und per bedingtem UPDATE einlösen im PasswordResetService | app | Richard Kolyadko | M | T4 | todo | — |
| T6 | PasswordResetController mit DTOs, Validierung und Admin-Guards anlegen und im UserModule registrieren | ports | Richard Kolyadko | M | T5 | todo | — |
| T7 | Backend-E2E-Tests für Berechtigung, Login nach Reset, paralleles Einlösen und Datenschutz schreiben | tests | Richard Kolyadko | M | T6 | todo | — |
| T8 | Latenz-Test für Reset-Anfrage sowie Link prüfen und Passwort setzen gegen die lokale Docker-Umgebung schreiben | tests | Richard Kolyadko | S | T6 | todo | — |
| T9 | Frontend-Client, Typen und alle i18n-Texte für den Passwort-Reset anlegen | ui | Richard Kolyadko | M | — | done | COMMIT |
| T10 | Formular „Passwort vergessen?“ als standalone Komponente bauen | ui | Richard Kolyadko | M | T9 | done | COMMIT |
| T11 | Seite hinter dem Reset-Link zum Setzen des neuen Passworts bauen | ui | Richard Kolyadko | M | T9 | done | COMMIT |
| T12 | Admin-Übersicht der offenen Reset-Anfragen als Liste bauen | ui | Richard Kolyadko | M | T9 | done | COMMIT |
| T13 | Reset-Link erzeugen mit Kopierfunktion und Anfrage verwerfen in der Admin-Übersicht | ui | Richard Kolyadko | M | T12 | done | COMMIT |
| T14 | Routen, Link „Passwort vergessen?“ im Login und Admin-Einstieg im Header verdrahten | wiring | Richard Kolyadko | S | T10, T11, T13 | todo | — |
| T15 | API-, ERD- und Deployment-Doku für den Passwort-Reset nachziehen | docs | Richard Kolyadko | S | T6 | todo | — |

**Total:** 15 tasks, ~12.5 person-days (S ≈ 0,5 Tag, M ≈ 1 Tag).
