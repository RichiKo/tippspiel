# Changelog — password-reset

## password-reset — Passwort-Reset über einen vom Admin erzeugten Link, ohne Mailserver

**What:** Wer sein Passwort vergessen hat, stellt auf dem Login über „Passwort vergessen?“ eine Reset-Anfrage und sieht dort, wie er den Admin erreicht. Der Admin sieht unter „Reset-Anfragen“ alle offenen Anfragen, erzeugt für einen anfragenden Account einen einmal nutzbaren, 6 Stunden gültigen Reset-Link oder verwirft die Anfrage. Er schickt den Link per Direktnachricht. Über den Link setzt der Teilnehmer ein neues Passwort und meldet sich damit an. Bestehende Anmeldungen auf anderen Geräten bleiben gültig.

**Why:** Bisher setzte der Admin vergessene Passwörter per Datenbankeingriff zurück, und ein Teilnehmer ohne Zugang legte im Zweifel einen zweiten Account an ([spec](../spec.md) §1, §2). Ein Reset per E-Mail scheidet aus, weil es keinen Mailserver gibt. Deshalb prüft der Admin die Identität selbst und erzeugt Links nur für Accounts, die selbst angefragt haben. Tragende Entscheidungen:

- [ADR-0001](../adr/0001-build-as-backend-service-plus-web-frontend.md): Backend-Service im Modul `user` plus Web-Frontend, keine neue Infrastruktur.
- [ADR-0002](../adr/0002-random-token-stored-as-sha256-hash.md): Der Link trägt 256 Bit Zufall, gespeichert wird nur der SHA-256-Hash.
- [ADR-0003](../adr/0003-reset-state-as-columns-on-users.md): Der Reset-Stand liegt als vier Spalten an `users`, ohne Historie.
- [ADR-0004](../adr/0004-conditional-update-and-read-time-deadlines.md): Zustandswechsel als bedingtes `UPDATE`, Fristen werden beim Lesen ausgewertet. Paralleles Einlösen gelingt genau einmal.
- [ADR-0005](../adr/0005-token-in-url-fragment-and-request-body.md): Der Token steht im URL-Fragment und im Request-Body, nie in Pfad oder Query.

**How to use:** Vertrag in [openapi.yaml](../contracts/openapi.yaml), Kurzfassung in `backend/API.md`.

- Teilnehmer: Login → „Passwort vergessen?“ (`/forgot-password`) → E-Mail absenden (`POST /password-reset/requests`, `{"email": "…"}` → 204). Die Groß-/Kleinschreibung spielt keine Rolle.
- Admin: Header → „Reset-Anfragen“ (`/password-reset`, `GET /password-reset/requests`) → „Link erzeugen“ (`POST /password-reset/requests/{userId}/link` → `{"token", "expiresAt"}`) → Link kopieren und per Direktnachricht schicken. „Verwerfen“ (`DELETE /password-reset/requests/{userId}`) entwertet Anfrage und Link.
- Teilnehmer: Link öffnen (`/reset-password#<token>`, prüft `POST /password-reset/link/verify`) → neues Passwort zweimal eingeben (`POST /password-reset/link/redeem` → `{"email"}`) → mit dem neuen Passwort anmelden.

**Operational notes:**

- **Vorbedingung für den Go-live (erledigt, im selben Branch):** Roadmap-Schritt 1 „Admin-Rolle absichern“. `POST /users` und `PUT /user` übernehmen kein mitgeschicktes `role` mehr, sonst könnte sich jeder Account zum Admin machen und Reset-Links für fremde Accounts erzeugen ([spec](../spec.md) §1, §6.1; [Fix-Record](../../admin-role-lockdown/_fixes/2026-12-19-role-from-request-body.md)). Rollen werden nur noch direkt in der Datenbank vergeben. Den Fix nicht getrennt von diesem Feature zurückrollen.
- Migration: `1794000000000-AddPasswordResetToUsers` fügt `users` vier nullable Spalten, drei CHECKs und einen UNIQUE-Index auf `resetTokenHash` hinzu. Vor dem Backend-Release ausführen: `npm run db:run:prod`. Bestehende Zeilen bleiben unverändert (alle Spalten `NULL`).
- Konfiguration: optionale Umgebungsvariable `PASSWORD_RESET_ADMIN_CONTACT` im Backend (`.env.production` bzw. `docker-compose.yml`). Leer heißt: Das Formular zeigt nur den Messenger-Hinweis.
- Frontend: Die i18n-Cache-Version in `frontend/src/app/app.config.ts` ist hochgezählt, damit der Service Worker die neuen Texte lädt. Kein weiterer Schritt nötig.
- Rollback: Deploy zurückrollen, dann `npm run db:revert:prod`. Dabei gehen offene Reset-Anfragen und gültige Links verloren. Passwörter, die über einen Link gesetzt wurden, bleiben gesetzt.

**Acceptance criteria delivered:** AC-01 bis AC-17. Eine Reset-Anfrage ist ohne Rücksicht auf Groß-/Kleinschreibung möglich, unbekannte, ungültige und mehrdeutige E-Mails werden abgewiesen, und es gibt höchstens eine offene Anfrage je Account (AC-01 bis AC-06). Nur Admins sehen offene Anfragen, erzeugen Links und verwerfen Anfragen (AC-07, AC-08, AC-12). Ein Link entsteht nur bei einer Anfrage aus den letzten 7 Tagen, ist 6 Stunden gültig und wird durch einen neueren ersetzt (AC-09 bis AC-11). Das Passwort ist 8 Zeichen bis 72 Bytes lang, ein Link funktioniert genau einmal, ein ungültiger Link nennt keinen Grund, und vor dem Speichern wird der Link erneut geprüft (AC-13 bis AC-15, AC-17). Die Anmeldung gelingt mit dem neuen Passwort und scheitert mit dem alten (AC-16).
