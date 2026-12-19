---
slug: admin-role-lockdown
date: 2026-12-19
triage: no-spec
acs: []
commit: b8404b5
recurrence_of: none
---

# Fix: Registrierung und Profil-Update übernehmen ein mitgeschicktes `role`

## Symptom

`POST /users` mit `{"user": {…, "role": "admin"}}` legt einen Admin-Account an. Erwartet wird ein Account mit Rolle `user`. Ebenso setzt `PUT /user` mit `"role": "super_admin"` die Rolle des angemeldeten Accounts. Damit kann sich jeder Account selbst zum Admin machen. Das betrifft alle Accounts seit Einführung der Rollen und ist auf `develop` (634bd35) vorhanden.

Für den Passwort-Reset ist das die Vorbedingung für den Go-live: Ohne den Fix kann sich jeder selbst Reset-Links für fremde Accounts erzeugen ([password-reset spec](../../password-reset/spec.md) §1, §6.1; Roadmap Schritt 1).

## Root cause

- `CreateUserDto` und `UpdateUserDto` deklarierten ein optionales `role`.
- `UserService.createUser` übergab das DTO komplett an `userRepository.create(...)`.
- `updatetUser` setzte `user.role = updateUserDto.role` (`backend/src/user/user.service.ts:60`).

Wenn man nur `role` aus den DTOs entfernt, reicht das nicht. Die `ValidationPipe` in `UserController` läuft ohne `whitelist` und ohne `transform`, deshalb erreicht der rohe Request-Body den Service samt aller Felder. Es gab keinen Test, der unerwünschte Felder im Body prüft.

## The pinning test

Unit, `backend/src/user/user.service.spec.ts`, Block „role from the request body is ignored (admin-role-lockdown)“:

- `createUser never takes over a role sent at registration`: RED mit `Expected path: not "role"` / `Received value: "admin"`
- `updatetUser never changes the role of the current user`: RED mit `Expected: "user"` / `Received: "super_admin"`

Nach dem Fix sind beide grün. Gate: Backend `jest` 352/352, `tsc --noEmit` und `eslint` ohne Befund.

Zusätzlich lief das Backend lokal gegen eine frische DB:

- Registrierung mit `"role":"admin"` → 201, Antwort `"role":"user"`
- `PUT /user` mit `"role":"super_admin"` → 200, Rolle bleibt `user`
- `GET /password-reset/requests` mit diesem Account → 403

## Spec patch

Keine Spec zum Patchen: `admin-role-lockdown` ist Roadmap-Schritt 1 und wurde bewusst ohne eigene Spec über `/sdd:fix` geplant. Die password-reset-Spec nennt den Fix nur als Vorbedingung (§1) und braucht keine Änderung.

Die Rolle wird nur noch direkt in der Datenbank vergeben. Das Frontend schickt `role` nirgends mit (`frontend/src/app/user-settings/user-settings.component.ts:151`).

## Follow-ups

- `UserController` nutzt `new ValidationPipe()` ohne `whitelist`/`forbidNonWhitelisted`. Unbekannte Felder gelangen weiter bis in den Service. Besser ist das Muster aus `PasswordResetController` (`whitelist`, `forbidNonWhitelisted`, `transform`).
- `POST /users` und `PUT /user` liefern den Passwort-Hash in der Antwort aus, weil `buildUserResponse` die gespeicherte Entity per Spread übernimmt.
- Bei der Registrierung wird ein Passwort, das schon mit `$2b$` beginnt, nicht gehasht (`UserEntity.hashPassword`). Ein Client kann so einen eigenen Hash setzen.
- `backend/API.md:1640` nennt den Enum-Wert `superadmin`, im Code heißt er `super_admin`.
