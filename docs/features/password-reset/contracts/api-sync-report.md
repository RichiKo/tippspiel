---
updated_at: "2026-12-18"
feature_size: "M"
route: "standard"
---

# API sync report — password-reset

> **Contract:** [openapi.yaml](./openapi.yaml) · **Sources:** [data-model.md](../data-model.md), [sad.md](../sad.md) §6 + §8, [spec.md](../spec.md) §4/§5, ADR-0002 bis ADR-0005

Interface-Art aus `sad.md` `target_surfaces: [backend-service, web-frontend]`: HTTP/REST, OpenAPI 3.1. Das Web-Frontend konsumiert diesen Vertrag. Keine asynchronen Abläufe (sad.md §6 Critical flow 4, §8 Events), daher kein `events.md` und kein `Idempotency-Key`.

## Endpoints

| Operation | Methode + Pfad | Zugriff | User Story | ACs |
|---|---|---|---|---|
| `getPasswordResetContact` | `GET /password-reset/contact` | öffentlich | US-01 | AC-02 |
| `requestPasswordReset` | `POST /password-reset/requests` | öffentlich | US-01 | AC-01, AC-03, AC-04, AC-05, AC-06 |
| `listPasswordResetRequests` | `GET /password-reset/requests` | Admin | US-02 | AC-07, AC-08 |
| `createPasswordResetLink` | `POST /password-reset/requests/{userId}/link` | Admin | US-03 | AC-08, AC-09, AC-10, AC-11 |
| `discardPasswordResetRequest` | `DELETE /password-reset/requests/{userId}` | Admin | US-04 | AC-08, AC-12 |
| `verifyPasswordResetLink` | `POST /password-reset/link/verify` | öffentlich | US-05 | AC-15 |
| `redeemPasswordResetLink` | `POST /password-reset/link/redeem` | öffentlich | US-05 | AC-13, AC-14, AC-17 |
| — (bestehend, unverändert) | `POST /users/login` | öffentlich | US-06 | AC-16 |

US-06 / AC-16 nutzt den bestehenden Login unverändert (sad.md Ablauf 9); er gehört nicht in diesen Vertrag.

## Error codes

| Code | Status | Wo | Quelle |
|---|---|---|---|
| `password_reset.validation_failed` | 400 | alle Endpoints mit Body bzw. `userId` | Ablauf 5, Ablauf 8; ValidationPipe mit `exceptionFactory`, `details.fields[].reason` |
| `password_reset.account_not_found` | 404 | `requestPasswordReset` | Ablauf 1 „kein Account“ (AC-03) |
| `password_reset.account_ambiguous` | 409 | `requestPasswordReset` | Ablauf 1 „mehrere Accounts“ (AC-05) |
| `password_reset.request_not_linkable` | 409 | `createPasswordResetLink` | Ablauf 2 „keine offene Anfrage“ (AC-10) |
| `password_reset.request_not_open` | 409 | `discardPasswordResetRequest` | Ablauf 7 „nicht mehr offen“ |
| `password_reset.link_invalid` | 410 | `verifyPasswordResetLink`, `redeemPasswordResetLink` | Ablauf 3 „Link ungültig“ und „keine Zeile geändert“ (AC-15, AC-17) |
| — (Nest-Standard-Body) | 401 / 403 | Admin-Endpoints | Ablauf 6, gemeinsame `AuthGuard`/`AdminGuard` |

`details.fields[].reason` für AC-14: `password_too_short`, `password_too_long`, `password_mismatch` (mehrere gleichzeitig möglich); für AC-04: `email_invalid` bzw. `required`.

## A — Field origins

| schema_path | origin | confidence |
|---|---|---|
| getPasswordResetContact.adminContact | Konfiguration `PASSWORD_RESET_ADMIN_CONTACT` (sad.md §5, §7), keine Spalte | medium |
| requestPasswordReset.email | existing schema — `1739907893835-CreateUsersTable` → `users.email` (`character varying`, ohne Länge); Format per `@IsEmail` (sad.md §8) | high |
| listPasswordResetRequests[].userId | existing schema — `users.id` (`SERIAL`) | high |
| listPasswordResetRequests[].username | existing schema — `users.username` | high |
| listPasswordResetRequests[].email | existing schema — `users.email` | high |
| listPasswordResetRequests[].lastRequestedAt | data-model.md → `users.resetLastRequestedAt` (timestamptz) | high |
| listPasswordResetRequests[].linkExpiresAt | data-model.md → `users.resetTokenExpiresAt` (timestamptz), nur wenn > jetzt, sonst `null` | high |
| listPasswordResetRequests[].linkable | abgeleitet: `resetLastRequestedAt ≥ jetzt − 7 d` (CONTEXT.md „Linkfähige Reset-Anfrage“, AC-07) | medium |
| createPasswordResetLink.userId (path) | existing schema — `users.id` | high |
| createPasswordResetLink.token | ADR-0002 (256 Bit, base64url, 43 Zeichen); gespeichert nur als data-model.md → `users.resetTokenHash` | high |
| createPasswordResetLink.expiresAt | data-model.md → `users.resetTokenExpiresAt` (Erzeugung + 6 h) | high |
| discardPasswordResetRequest.userId (path) | existing schema — `users.id` | high |
| verifyPasswordResetLink.token | ADR-0002, ADR-0005; Abgleich gegen `users.resetTokenHash` | high |
| redeemPasswordResetLink.token | wie oben | high |
| redeemPasswordResetLink.newPassword | existing schema — `users.password` (bcrypt); 8 Zeichen bis 72 Bytes (UTF-8) aus AC-14 / sad.md §8 | high |
| redeemPasswordResetLink.newPasswordRepeat | spec AC-14, keine Spalte | medium |
| redeemPasswordResetLink(200).email | existing schema — `users.email` (AC-13) | high |
| Error.code / message / details | Fehler-Envelope, owner-entschieden 2026-12-18 | high |

**Nicht im Vertrag:** `users.resetFirstRequestedAt` — wird nur intern für AC-06 geführt; keine User Story zeigt den Zeitpunkt der ersten Anfrage (`# unused-in-spec`, bewusst nicht ausgeliefert).

## B — Drift checklist

1. **Endpoint ↔ data-model** *(core)* — ✓ Jeder Endpoint liest oder schreibt `users` und die Reset-Spalten aus data-model.md; Ausnahme `getPasswordResetContact` liest nur Konfiguration (sad.md §5) — akzeptiert.
2. **Error code ↔ repo error definition** *(core)* — ✓ mit Vermerk: Das Repo hat keine Fehler-Registry, nur `HttpException`-Subklassen mit englischem Text. Die sechs `password_reset.*`-Codes sind der Vorschlag dieses Vertrags; `implement` legt sie als Konstanten im Modul `user/password-reset` an.
3. **Validation ↔ constraint** *(core)* — ✓ `users.email` ist `character varying` ohne Länge, daher kein `maxLength`; Passwort 8–72 aus AC-14 und sad.md §8 (kein Konflikt, `users.password` ist unbegrenzt); `token` in der Antwort `^[A-Za-z0-9_-]{43}$` passend zu 32 Byte base64url (ADR-0002); in der Eingabe bewusst ohne `pattern`, damit ein fehlerhafter Token denselben Fehler wie jeder ungültige ergibt (AC-15). `userId` positive Ganzzahl wie `users.id` (`SERIAL`).
4. **OpenAPI ↔ sequence** *(supporting)* — ✓ Jeder `alt`-Zweig aus den Abläufen 1–3 und 5–9 hat eine Antwort (Tabelle „Error codes“). Zwei Antworten ohne eigenen Zweig in §6, siehe Back-feed.

### Back-feed (coverage)

- Jedes AC aus spec.md §5 ist mindestens einer Operation bzw. Antwort zugeordnet (Tabelle „Endpoints“; AC-16 über den bestehenden Login).
- Jede Operation hat eine User Story und mindestens ein AC.
- **Antworten ohne Zweig in §6 (Sequenz-Lücken, akzeptiert):**
  - `400 validation_failed` für eine ungültige `userId` an `createPasswordResetLink` und `discardPasswordResetRequest` — reine Pfad-Validierung, kein fachlicher Zweig.
  - `400 validation_failed` an `verifyPasswordResetLink`, wenn `token` fehlt oder Zusatzfelder kommen — reine Body-Validierung; verrät keinen Grund für einen ungültigen Link.
- Eine unbekannte `userId` an `createPasswordResetLink` bzw. `discardPasswordResetRequest` ergibt `409` wie „keine (linkfähige/offene) Anfrage“, kein eigenes `404` — das bedingte UPDATE per `id` unterscheidet die Fälle nicht (ADR-0004).

## Deviations from the skill defaults

| Default | Hier | Grund |
|---|---|---|
| URL-Versionierung `/api/v1/…` | `/password-reset/…`, Server `/api` | Repo hat keine Versionierung; nginx leitet `/api/` an den Backend-Root weiter (`frontend/nginx.conf:53-54`) |
| Cursor-Paginierung auf Listen | `listPasswordResetRequests` ohne Paginierung | Repo paginiert nirgends; höchstens eine offene Anfrage je Account (Spec §3); AC-07 verlangt alle offenen Anfragen |
| snake_case im Page-Wrapper | camelCase-Properties | Spalten und bestehende Antworten sind camelCase |
| Envelope `{code, message, details?}` überall | nur für Antworten des `PasswordResetController`; 401/403 aus den gemeinsamen Guards behalten Nests Standard-Body (`NestHttpError`) | Owner-Entscheidung 2026-12-18; die Guards sind repo-weit und bleiben unverändert |
| Envelope repo-weit | Abweichung vom Rest des Repos (sad.md §8 „Error handling“ nennt Nest-Text) | Owner-Entscheidung 2026-12-18: stabile Codes für die i18n-Texte in de/uk und die Gründe aus AC-14 |

## Lint

Kein Spectral im Repo. YAML parst, alle `$ref` lösen auf (geprüft mit js-yaml aus `frontend/node_modules`). Empfehlung: `npx @stoplight/spectral-cli lint docs/features/password-reset/contracts/openapi.yaml`.

## Open

- sad.md §8 „Error handling“ beschreibt noch nur Nest-Texte; der Fehler-Envelope des Reset-Controllers sollte dort nachgezogen werden (owner: `design`, due: vor `/sdd:tasks`).
