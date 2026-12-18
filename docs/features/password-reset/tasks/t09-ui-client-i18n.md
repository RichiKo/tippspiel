---
id: T9
title: "Frontend-Client, Typen und alle i18n-Texte für den Passwort-Reset anlegen"
layer: "ui"
deps: []
blocks: ["T10", "T11", "T12"]
acs: ["AC-15"]
files_hint: ["frontend/src/app/password-reset/services/", "frontend/src/app/password-reset/types/", "frontend/src/assets/i18n/de.json", "frontend/src/assets/i18n/uk.json", "frontend/src/app/app.config.ts"]
owner: "Richard Kolyadko"
estimate: "M"
context_budget: "M"   # measured: 63 inlined lines
status: "done"
step: "COMMIT"
---

# T9 — Frontend-Client, Typen und alle i18n-Texte für den Passwort-Reset anlegen

## Place in the sequence

- **Blocked by:** — (kann sofort starten)
- **Blocks:** T10 — Formular „Passwort vergessen?“ als standalone Komponente bauen · T11 — Seite hinter dem Reset-Link zum Setzen des neuen Passworts bauen · T12 — Admin-Übersicht der offenen Reset-Anfragen als Liste bauen
- **Wave:** 1 — arbeitet nur gegen den Vertrag in openapi.yaml (HTTP gemockt); startet parallel zu T1 und T2
- **Lane:** eigene Lane.

## Why (user story)

> **As a** Teilnehmer
> **I want** über „Passwort vergessen?“ auf dem Login meine E-Mail eingeben und sehen, wie ich den Admin erreiche
> **So that** der Admin weiß, dass ich einen Passwort-Reset brauche
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

> **As a** Teilnehmer
> **I want** über den Reset-Link ein neues Passwort setzen
> **So that** ich wieder Zugang zu meinem Account habe
>
> — `spec.md §4, US-05, verbatim` · full text: [spec.md](../spec.md)

Diese Aufgabe legt die gemeinsame Grundlage der drei Oberflächen (T10–T13) an: den HTTP-Client nach dem Vertrag, die Typen und **alle** neuen Texte. Weil die Texte hier vollständig entstehen, können T10–T13 parallel laufen, ohne `de.json`/`uk.json` gleichzeitig zu ändern.

## Inlined context

> - **State / data-fetching:** Komponenten-State über Signals (`signal`, `computed`, `input()`), HTTP läuft über RxJS-Services mit relativem `/api` (`frontend/src/app/bonus/services/bonus.service.ts:18-39`). Den Bearer-Token setzt `authInterceptor` (`frontend/src/app/shared/interceptors/auth.interceptor.ts:5-19`) […]
>
> — `docs/architecture-map.md §Frontend / UI foundation, State / data-fetching, abridged` · full text: [architecture-map.md](../../../architecture-map.md)

> - **i18n:** ngx-translate mit `de.json` und `uk.json`, die beiden Dateien müssen dieselben Keys haben (`frontend/src/app/app.config.ts:25-36`). Bei Textänderungen muss die Cache-Busting-Version in `app.config.ts:25` hochgezählt werden.
>
> — `docs/architecture-map.md §Conventions, i18n, verbatim` · full text: [architecture-map.md](../../../architecture-map.md)

> **Chosen:** Option 1. Der Browser sendet das Fragment nie an einen Server, daher erscheint der Token weder im nginx-Access-Log (Frontend und API) noch im Referer-Header, und nach `replaceState` auch nicht in der Browser-History.
>
> — `adr/0005-token-in-url-fragment-and-request-body.md §Decision outcome, Chosen, abridged` · full text: [ADR-0005](../adr/0005-token-in-url-fragment-and-request-body.md)

Pflicht-Texte (Meldungsinhalt aus den ACs; Formulierung frei, Inhalt nicht):

| Key-Gruppe | muss sagen | Quelle |
|---|---|---|
| `passwordReset.forgot.success` | Anfrage ist eingegangen, jetzt beim Admin melden | AC-01, AC-06 |
| `passwordReset.forgot.contact` / `.messengerHint` | konfigurierte Admin-Kontaktadresse (Parameter `{{contact}}`) / Hinweis auf die Messenger-Gruppe | AC-02 |
| `passwordReset.errors.account_not_found` | kein Account mit dieser E-Mail, Registrierung möglich | AC-03 |
| `passwordReset.reasons.email_invalid` / `.required` | gültige E-Mail-Adresse nötig | AC-04 |
| `passwordReset.errors.account_ambiguous` | direkt beim Admin melden | AC-05 |
| `passwordReset.admin.linkValidUntil` / `.notLinkable` | „Link erzeugt, gültig bis {{expiresAt}}“ / „kein neuer Link möglich, bis erneut angefragt“ | AC-07 |
| `passwordReset.admin.forbidden` / `.loginRequired` | keine Berechtigung / Anmeldung nötig | AC-08 |
| `passwordReset.admin.linkShownOnce` | Link wird nur dieses eine Mal angezeigt; Ablaufzeitpunkt | AC-09 |
| `passwordReset.errors.request_not_linkable` | Link nur möglich, wenn der Account innerhalb der letzten 7 Tage angefragt hat | AC-10 |
| `passwordReset.reset.success` | Erfolg mit gespeicherter E-Mail (`{{email}}`) und Weg zum Login | AC-13 |
| `passwordReset.reasons.password_too_short` / `_too_long` / `_mismatch` | konkreter Grund | AC-14 |
| `passwordReset.errors.link_invalid` | Link ungültig oder abgelaufen, beim Admin melden — **ohne** Grund | AC-15, AC-17 |

— `spec.md §5, AC-01…AC-17 Then-Teile, abridged` · full text: [spec.md](../spec.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) ·
[openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

| Methode | Pfad (relativ `/api`) | Body | Erfolg |
|---|---|---|---|
| `getContact()` | `GET /password-reset/contact` | — | `{ adminContact: string \| null }` |
| `requestReset(email)` | `POST /password-reset/requests` | `{ email }` | `204` |
| `listRequests()` | `GET /password-reset/requests` | — | `PasswordResetRequest[]` (`userId`, `username`, `email`, `lastRequestedAt`, `linkExpiresAt: string \| null`, `linkable`) |
| `createLink(userId)` | `POST /password-reset/requests/{userId}/link` | — | `{ token, expiresAt }` |
| `discard(userId)` | `DELETE /password-reset/requests/{userId}` | — | `204` |
| `verifyLink(token)` | `POST /password-reset/link/verify` | `{ token }` | `204` |
| `redeem(token, newPassword, newPasswordRepeat)` | `POST /password-reset/link/redeem` | `{ token, newPassword, newPasswordRepeat }` | `{ email }` |

- Fehler-Body `{ code, message, details?: { fields: { field, reason }[] } }`; Codes `password_reset.validation_failed | account_not_found | account_ambiguous | request_not_open | request_not_linkable | link_invalid`; `401`/`403` mit Nest-Body `{ statusCode, message }`.
- Token nur im Body, nie in Pfad oder Query (ADR-0005).

— `contracts/openapi.yaml, paths + components.schemas, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-15 (US-05) — domain invariant

> **Given** ein Reset-Link ist älter als 6 Stunden, wurde schon benutzt, durch einen neueren ersetzt oder seine Anfrage wurde verworfen
> **When** jemand diesen Link öffnet
> **Then** das System zeigt kein Passwort-Formular, sondern die Meldung, dass der Link ungültig oder abgelaufen ist und er sich beim Admin melden soll, ohne den genauen Grund zu nennen; allein das Erreichen der 7 Tage der Reset-Anfrage macht einen innerhalb seiner 6 Stunden liegenden Link nicht ungültig
>
> — `spec.md §5, AC-15, verbatim` · full text: [spec.md](../spec.md)

Hier gilt davon: Der Client unterscheidet für Link-Fehler nur `link_invalid`, und es gibt genau einen Text dafür ohne Grund. Die übrigen ACs setzen T10–T13 mit diesen Texten um.

## Checklist

- [ ] `frontend/src/app/password-reset/types/password-reset.types.ts`: Interfaces aus der Tabelle + `PasswordResetErrorCode`-Union + `ValidationReason`-Union.
- [ ] `frontend/src/app/password-reset/services/password-reset.service.ts`: `@Injectable({ providedIn: 'root' })`, `HttpClient`, Basis `/api/password-reset` (Vorbild `bonus.service.ts:18-39`); Hilfsfunktion `toPasswordResetError(err: HttpErrorResponse)` → `{ status, code?, reasons[] }`.
- [ ] `frontend/src/assets/i18n/de.json` und `uk.json`: alle Keys der Tabelle oben plus Formular-/Tabellen-Labels (`passwordReset.forgot.*`, `passwordReset.reset.*`, `passwordReset.admin.*`, `passwordReset.errors.*`, `passwordReset.reasons.*`, `auth.login.forgotPassword` = „Passwort vergessen?“); beide Dateien mit identischen Keys.
- [ ] `frontend/src/app/app.config.ts:25`: Cache-Busting-Version hochzählen.
- [ ] Spec `password-reset.service.spec.ts` mit `HttpTestingController`.

## Edge cases

| Case | Behaviour |
|---|---|
| Fehler ohne `code` (z. B. 401/403, Netzwerk) | `code` undefined, `status` gesetzt; Komponenten zeigen dann `loginRequired`/`forbidden` bzw. einen generischen Fehler |
| `validation_failed` mit mehreren `reasons` | alle Gründe im Ergebnis |
| `adminContact: null` | Typ erlaubt `null` |

## Definition of Done

- [ ] `cd frontend && npm test` grün; die Service-Specs prüfen Methode, URL und Body je Operation sowie das Fehler-Mapping
- [ ] ein Spec (oder Skript im Test) belegt: `de.json` und `uk.json` haben denselben Key-Satz unter `passwordReset`
- [ ] every Hard Rule inlined above still holds (Token nur im Body; Cache-Version hochgezählt)
- [ ] `cd frontend && npm run build` grün
