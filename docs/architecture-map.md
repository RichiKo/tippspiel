---
status: current
mode: current            # current (brownfield scan) | greenfield-bootstrap (target foundation)
updated_at: "2026-12-12"
reflects_commit: "634bd35"
# machine-readable keys — filled by survey from the explorer's findings; "" = unknown, NEVER guessed.
# implement's command-detection cascade reads test_cmd/lint_cmd right after the settings override.
language: "typescript 5.7 (node 20)"
build_cmd: "cd backend && npm run build; cd frontend && npm run build"
test_cmd: "cd backend && npm test; cd frontend && npm test"
lint_cmd: "cd backend && npm run lint"
migration_tool: "typeorm migrations (cli)"
frontend: "angular 19 + angular material 19 + eigene ui-lib (scss)"
---

# Architecture map — tippspiel

> Die **aktuelle** Architektur (Ist-Stand), erzeugt von `survey`. Sie wird gelesen von
> specify / design / data-model / implement. Mit `survey` auffrischen, sobald das Repo über `reflects_commit` hinaus
> driftet. Die handgepflegten Regeln in `AGENTS.md` und `.ai/rules/*.md` sind maßgeblich und unten abgeglichen,
> nicht ersetzt.

## Stack

- Sprache / Runtime: TypeScript ^5.7 auf Node 20 (`backend/package.json`, `backend/Dockerfile:1`, `frontend/package.json:42`)
- Backend: NestJS ^11, TypeORM ^0.3.20, PostgreSQL 15 (pg ^8.13), class-validator, jsonwebtoken, bcrypt, web-push (`backend/package.json`, `docker-compose.yml:3`)
- Frontend: Angular 19.1, Angular Material/CDK 19.1.5, @ngx-translate 16, @angular/service-worker (PWA), lucide-angular, chart.js (`frontend/package.json:13-26`)
- Build / Test / Lint:
  - Backend: `npm run build` (nest build), `npm test` (Jest, `*.spec.ts` in `src/`), `npm run test:e2e` (`test/jest-e2e.json`), `npm run lint` (eslint --fix)
  - Frontend: `npm run build` (ng build), `npm test` (Karma + Jasmine). Ein Lint-Script gibt es nicht.
- Deployment: `docker-compose.yml` (postgres, backend, frontend), Frontend als nginx mit `/api`-Proxy (`frontend/nginx.conf:53-62`)

## C4 — system as it is

```mermaid
C4Container
    title Current containers — tippspiel
    Person(participant, "Teilnehmer", "Tippt Spiele, sieht Ranglisten")
    Person(admin, "Organisator/Admin", "Verwaltet Meisterschaften, Spiele, Bonus, Notifications")
    Container(spa, "Frontend", "Angular 19 PWA hinter nginx", "UI, Tippabgabe, Admin-Ansichten")
    Container(api, "Backend", "NestJS 11 / Node 20", "Geschäftslogik, Punkteberechnung, Auth via JWT")
    ContainerDb(db, "tippspiel_prod", "PostgreSQL 15", "User, Meisterschaften, Spiele, Tipps, Rankings, Bonus, Archiv, Push-Abos")
    Container(files, "uploads", "Docker-Volume", "Bilder von Teams, Usern und Meisterschaften")
    System_Ext(push, "Web-Push-Dienste", "FCM, Mozilla, Apple")
    Rel(participant, spa, "nutzt", "HTTPS")
    Rel(admin, spa, "nutzt", "HTTPS")
    Rel(spa, api, "REST /api", "JSON, Bearer-JWT")
    Rel(api, db, "liest/schreibt", "TypeORM")
    Rel(api, files, "speichert/liefert", "Multer, static /uploads")
    Rel(api, push, "sendet", "web-push VAPID")
```

## Module inventory

Backend (`backend/src/`, alle Module registriert in `backend/src/app.module.ts:29-40`):

| Module | Path | Layers | Wired at | Responsibility |
|---|---|---|---|---|
| user | `backend/src/user/` | controller, service, entity, dto, types, decorator, middleware | `backend/src/app.module.ts:29` | Registrierung, Login, JWT, Profil |
| championship | `backend/src/championship/` | controller, service, entity, dto, types | `backend/src/app.module.ts:30` | Meisterschaften |
| team | `backend/src/team/` | controller, service, entity, dto | `backend/src/app.module.ts:31` | Teams |
| round | `backend/src/round/` | controller, service, entity, dto | `backend/src/app.module.ts:32` | Spieltage |
| game | `backend/src/game/` | controller, service, entity, dto | `backend/src/app.module.ts:33` | Spiele, Ergebnisse (forwardRef zu tip/ranking) |
| tip | `backend/src/tip/` | controller, service, entity, dto, reine Funktion | `backend/src/app.module.ts:34` | Tippabgabe, Punkteberechnung (`tip-calculation.ts`) |
| ranking | `backend/src/ranking/` | controller, service, entity | `backend/src/app.module.ts:35` | Ranglisten |
| membership | `backend/src/membership/` | controller, service, entity, dto, guard | `backend/src/app.module.ts:36` | Teilnahme an Meisterschaften, Owner-Guard |
| upload | `backend/src/upload/` | controller, service | `backend/src/app.module.ts:37` | Datei-Uploads (Multer) |
| bonus | `backend/src/bonus/` | controller, service, entities, dto, guard | `backend/src/app.module.ts:38` | Bonusfragen, Picks, Auswertung |
| archive | `backend/src/archive/` | controller, service, entity, dto | `backend/src/app.module.ts:39` | Archiv, Sieger |
| notification | `backend/src/notification/` | controller, service, push-transport, entities, dto | `backend/src/app.module.ts:40` | Web-Push-Abos und Versand |
| guards | `backend/src/guards/` | AuthGuard, AdminGuard | Provider in `backend/src/app.module.ts` | Querschnitt Auth |

Frontend (`frontend/src/app/`, Routen in `frontend/src/app/app.routes.ts`):

| Module | Path | Layers | Wired at | Responsibility |
|---|---|---|---|---|
| auth | `frontend/src/app/auth/` | components (landing, login, register), services, types | `frontend/src/app/app.routes.ts:20-26` | Login/Registrierung, aktueller User |
| dashboard | `frontend/src/app/dashboard/` | components, services, types | `frontend/src/app/app.routes.ts:27-53` | Meisterschaftsübersicht, Anlegen/Bearbeiten |
| championship | `frontend/src/app/championship/` | components, services, types, utils | `frontend/src/app/app.routes.ts:54-89` | Spiele, Tipps, Ranglisten, Statistiken |
| bonus | `frontend/src/app/bonus/` | components, services, types | `frontend/src/app/app.routes.ts:90-98` | Bonus-Admin und Picks |
| teams | `frontend/src/app/teams/` | components, services, types | `frontend/src/app/app.routes.ts:99-105` | Teamverwaltung |
| archive | `frontend/src/app/archive/` | component, services, types | `frontend/src/app/app.routes.ts:106-112` | Archiv |
| user-settings | `frontend/src/app/user-settings/` | component | `frontend/src/app/app.routes.ts:113-121` | Profil |
| notifications | `frontend/src/app/notifications/` | components, services | keine Route (eingebettet) | Push-Einstellungen |
| shared | `frontend/src/app/shared/` | components, guards, interceptors, services, types | — | Querschnitt |
| ui-lib | `frontend/src/app/ui-lib/` | components, foundation (Tokens), icons | `frontend/src/app/ui-lib/public-api.ts:1-5` | Eigene UI-Primitive |

## Conventions (cited — the rules a new feature must match)

- **Module wiring / registration:** Pro Feature gibt es ein Nest-Modul mit controller/service/entity/dto. Das Modul wird in `AppModule` importiert, andere Module erreichen es über Exports (`backend/src/bonus/bonus.module.ts:22-26`). Im Frontend sind alle Komponenten standalone und werden lazy per `loadComponent` geladen (`frontend/src/app/app.routes.ts:31-34`).
- **Controller / Validierung:** Controller sind dünn (`backend/src/tip/tip.controller.ts:24-32`). `ValidationPipe` gilt **pro Route oder Controller**, es gibt keine globale Pipe (`backend/src/main.ts`). Neuere Module nutzen `whitelist/forbidNonWhitelisted/transform` (`backend/src/notification/notification.controller.ts:23-31`), und neue Endpoints sollten dem folgen.
- **Auth:** `AuthMiddleware` läuft global, liest `Authorization: Bearer`, setzt `req.user` und schluckt Fehler (`backend/src/user/middlewares/auth.middleware.ts:17-29`). Geschützte Routen nutzen `@UseGuards(AuthGuard)` bzw. `AdminGuard` (`backend/src/guards/admin.guard.ts:16`). Den aktuellen User liefert der Decorator `@User('id')` (`backend/src/user/decoratos/user.decorator.ts:5-19`).
- **Error handling:** Fehler sind Nest-`HttpException`-Subklassen mit kurzem englischem Text, z. B. `NotFoundException('Game not found')` (`backend/src/tip/tip.service.ts:35-37`).
- **IDs:** Gemischt. `users`, games, tips und teams haben numerische Serial-IDs (`backend/src/user/user.entity.ts:15-16`). Neuere Tabellen nutzen UUID (`backend/src/bonus/bonus-rule.entity.ts:20`).
- **Persistence / DB access:** `@InjectRepository` direkt im Service (`backend/src/tip/tip.service.ts:20-27`). Komplexere Abfragen laufen über den QueryBuilder (`backend/src/bonus/bonus.service.ts:464`). Raw SQL gibt es nur in Migrationen.
- **Migrations:** TypeORM-CLI. Dateien liegen in `backend/src/migrations/<timestamp>-<PascalName>.ts` mit `name`-Feld (`backend/src/migrations/1741000000003-AddBonusPointsToRankings.ts`). `synchronize` ist per Env steuerbar (`backend/src/ormconfig/ormoptions.config.ts:12`). Die Regel verlangt, `migrations.txt` zu pflegen (`.ai/rules/be-architecture.md`).
- **Response-Shaping:** Der Service baut die Antwort mit `build*Response`, z. B. `{ user: {..., token} }` (`backend/src/user/user.service.ts:129-135`).
- **Tests:** Backend-Unit-Specs liegen neben dem Code und mocken mit `getRepositoryToken` (`backend/src/bonus/bonus.service.spec.ts:17-24`). E2E-Tests liegen in `backend/test/` mit Supertest (`backend/test/notification.e2e-spec.ts`). Im Frontend nutzen Jasmine-Specs TestBed und `TranslateFakeLoader` (`frontend/src/app/auth/components/login/login.component.spec.ts`).
- **Inter-module communication:** Module rufen sich direkt per Service-Injection auf, bei Zyklen mit `forwardRef` (`backend/src/game/game.module.ts:14-15`). Events, Cron oder Queues gibt es nicht.
- **UI / styling:** Angular Material plus die eigene `ui-lib` mit `--ts-*`-Tokens, SCSS pro Komponente (`frontend/src/app/ui-lib/foundation/_tokens.scss`). Details im Abschnitt Frontend unten.
- **i18n:** ngx-translate mit `de.json` und `uk.json`, die beiden Dateien müssen dieselben Keys haben (`frontend/src/app/app.config.ts:25-36`). Bei Textänderungen muss die Cache-Busting-Version in `app.config.ts:25` hochgezählt werden.

## Datastores

| Store | Engine | Accessed via | Notes |
|---|---|---|---|
| tippspiel_prod | PostgreSQL 15 | TypeORM Repositories (`backend/src/ormconfig/ormoptions.config.ts:3-13`) | Schema nur per Migration, Zugangsdaten aus `DATABASE_*`-Env |
| uploads | Dateisystem / Docker-Volume | Multer (`backend/src/upload/upload.controller.ts:20-22`), static `/uploads` (`backend/src/main.ts:29-31`) | Volume `backend-uploads` (`docker-compose.yml:26`) |
| localStorage (Client) | Browser | `PersistingService` (`frontend/src/app/auth/services/persisisting.service.ts:4,16-19`) | Key `currentUser` inkl. JWT |

## Frontend / UI foundation

- **Component library / design system:** Angular Material, gebündelt in `frontend/src/app/material.module.ts`, plus die eigene `ui-lib` (`frontend/src/app/ui-lib/public-api.ts:1-5`) mit `ui-button` (Varianten primary/secondary/ghost/danger), `ui-card`, `ui-badge`, `ui-page-header` und lucide-Icons.
- **Design tokens:** CSS-Custom-Properties `--ts-*` für Farben, Abstände, Radien und Schatten (`frontend/src/app/ui-lib/foundation/_tokens.scss`), eingebunden über `frontend/src/styles.scss:1`. Das Material-Theme liegt in `frontend/src/assets/scss/override-component/_theme.scss`. Parallel existiert das ältere SCSS-System `frontend/src/assets/scss/` mit eigenen Variablen.
- **Styling approach:** SCSS pro Komponente (`styleUrl`), lokale Styles, Material-Patterns (`frontend/src/app/ui-lib/components/button/ui-button.component.ts:9`).
- **Shared primitives:** `confirmation-dialog`, `header`, `image-upload`, `member-selector`, `team-selector` (`frontend/src/app/shared/components/`). Dazu die ui-lib-Primitive oben. Dialoge laufen über MatDialog (`frontend/src/app/championship/components/game-dialog/`) oder über einen Inline-`ConfirmationDialog` (`frontend/src/app/bonus/components/bonus-admin/bonus-admin.component.ts`).
- **State / data-fetching:** Komponenten-State über Signals (`signal`, `computed`, `input()`), HTTP läuft über RxJS-Services mit relativem `/api` (`frontend/src/app/bonus/services/bonus.service.ts:18-39`). Den Bearer-Token setzt `authInterceptor` (`frontend/src/app/shared/interceptors/auth.interceptor.ts:5-19`), Seiten schützt die Klasse `AuthGuard` (`frontend/src/app/shared/guards/auth.guard.ts`). Formulare sind typed Reactive Forms mit `fb.nonNullable.group` (`frontend/src/app/auth/components/login/login.component.ts:38-52`).
- **Closest UI precedent:** Öffentliche Formulare orientieren sich am Login (`frontend/src/app/auth/components/login/login.component.ts:16-60`), Admin-Ansichten an `bonus-admin` (`frontend/src/app/bonus/components/bonus-admin/bonus-admin.component.ts:36-70`).

## Where things live / closest precedents

- Ein neues Backend-Feature mit eigener Tabelle kommt nach `backend/src/<feature>/`, nach dem Vorbild von `bonus` (Guard, Entities, Service-Fehlerfälle; `backend/src/bonus/bonus.controller.ts:32-39`) oder `notification` (Controller-Pipe mit whitelist; `backend/src/notification/notification.controller.ts:23-31`).
- Ein neuer Admin-only-Endpoint nutzt `@UseGuards(AuthGuard, AdminGuard)` (`backend/src/user/user.controller.ts:51`).
- Eine Änderung rund um User und Auth gehört nach `backend/src/user/` (`user.service.ts`, `user.controller.ts`).
- Eine neue Seite kommt als Feature-Ordner unter `frontend/src/app/<feature>/` mit lazy `loadComponent`-Route (`frontend/src/app/app.routes.ts`). Öffentliche Auth-Seiten liegen unter `frontend/src/app/auth/components/`.
- Neue UI-Komponenten werden aus `ui-lib` und Material zusammengesetzt (§Frontend), nach dem Vorbild von Login bzw. `bonus-admin`.

## Constraints & known tech-debt

- **Self-Role-Escalation:** `role` wird bei `POST /users` und `PUT /user` übernommen (`backend/src/user/dto/create-user.dto.ts:24-26`, `backend/src/user/user.service.ts:60`). Das ist sicherheitskritisch, siehe `docs/idea-brief.md`.
- **JWT ohne `expiresIn` und ohne Revocation** (`backend/src/user/user.service.ts:119-126`). Der Token liegt im localStorage.
- **`users.email` ohne UNIQUE-Constraint**, Vergleich case-sensitiv (`backend/src/user/user.entity.ts:22`).
- **Keine globale ValidationPipe:** Jeder Endpoint muss sie selbst setzen.
- **Kein Rate-Limiting**, kein Mailserver (owner-reported).
- **CORS fest auf `http://localhost:4200`** (`backend/src/main.ts:21-26`). Produktiv läuft alles same-origin über nginx.
- **Rollenvergleich als String-Literal** `'admin'` ohne `SUPER_ADMIN` (`backend/src/tip/tip.controller.ts:54`)
- **Zwei `migrations.txt`** (`backend/migrations.txt`, `backend/src/migrations.txt`). Die zweite ist laut Scan seit Migration `1741500000000` nicht mehr gepflegt.
- **Zwei Styling-Systeme** parallel (`ui-lib` `--ts-*` vs. `assets/scss`), dazu häufig `::ng-deep` und gemischte Selektor-Präfixe (`ts-` / `app-`).
- **Namens-Tippfehler** in Pfaden: `persisisting.service.ts`, `decoratos/`. Nicht umbenennen ohne Absprache, die Pfade werden importiert.
- Komponenten-Style-Budget: 19 kB als Fehlergrenze (`frontend/angular.json:39-44`)

## Reconciliation with the authored architecture doc

Die maßgeblichen Dokumente sind `AGENTS.md` und `.ai/rules/{be,fe}-architecture.md`, `.ai/rules/boundaries.md`, `.ai/rules/testing.md`. Abgleich:

- **Übereinstimmung:** dünne Controller und Logik im Service, TypeORM-Repositories, Migrationen statt `synchronize`, Standalone-Komponenten mit Lazy Loading, Signals für UI-State, typed Reactive Forms, `/api`-Proxy, Material-Patterns.
- **Abweichung 1:** Die Regel nennt „Eingaben über DTOs mit `ValidationPipe`“. Ohne `whitelist` entfernt die Pipe aber keine Zusatzfelder, und genau daraus entsteht die Rollen-Lücke. Neuere Module (notification) setzen `whitelist`, ältere nicht.
- **Abweichung 2:** Die Regel nennt „`synchronize: false` beibehalten“. Tatsächlich ist der Wert per Env (`TYPEORM_SYNCHRONIZE`) schaltbar.
- **Abweichung 3:** Die Regel nennt `backend/migrations.txt`. Es gibt zusätzlich `backend/src/migrations.txt`.
- **Abweichung 4:** Die FE-Regel nennt „Guards in `shared/guards/`“. Das stimmt, aber der Guard ist eine Klasse statt eines funktionalen Guards. Das ist nur ein Hinweis, keine Regelverletzung.
