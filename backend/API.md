# API-Dokumentation

## Web-Push

Alle folgenden Endpunkte brauchen einen JWT. Versand und Tour-Status sind nur fuer
`admin` und `super_admin` erlaubt. Spiel- und Tour-Updates senden niemals automatisch Push.

| Methode | Pfad | Body / Antwort |
| --- | --- | --- |
| GET | `/notifications/config` | `{ enabled, publicKey }`, bei deaktiviertem Push `publicKey: null` |
| POST | `/notifications/subscriptions` | `{ endpoint, keys: { p256dh, auth }, locale?: 'uk' \| 'de' }` -> `{ id }` |
| DELETE | `/notifications/subscriptions/:id` | Eigene Subscription entfernen, `204` |
| POST | `/notifications/subscriptions/:id/test` | Eigenes Geraet testen -> `{ accepted }` |
| GET | `/rounds/:roundId/notifications` | `{ enabled, recipientUsers, recipientDevices, announced, previews, dispatches }` |
| POST | `/rounds/:roundId/notifications` | `{ type: 'new_round' \| 'round_results', requestId: UUIDv4 }` -> Versandstatus oder `null` ohne Empfaenger |
| POST | `/notifications/dispatches/:id/retry` | Fehlgeschlagene/ausstehende Geraete erneut bearbeiten -> Versandstatus |

Versandstatus: `{ id, type, createdAt, recipientCount, accepted, failed, pending,
expired, skipped, inProgress, canRetry }`. `accepted` bedeutet Annahme durch den
Push-Anbieter, keine Lese- oder Zustellbestaetigung. Historie: letzte zehn Auftraege.
Empfaenger werden aus aktiven Memberships der Tour-Meisterschaft ermittelt;
vor Wiederholung wird die aktuelle Mitgliedschaft erneut geprueft.

`new_round` kann einmal je Tour gesendet werden (`409` bei bereits angekuendigter
Tour). Ohne Empfaenger wird keine Ankuendigung verbraucht. `round_results` ist
eine allgemeine ukrainische Tour-Meldung, jederzeit manuell wiederholbar, auch
ohne Ergebnisdaten. Gleiche `requestId` liefert den bestehenden Auftrag ohne
erneuten Versand; fuer einen bewussten neuen Versand eine neue UUID verwenden.
Fehlgeschlagene Sendungen ueber `/retry` wiederholen, bereits angenommene Geraete
werden dabei uebersprungen. Netzwerkabbrueche koennen die tatsaechliche Annahme
unklar lassen; Web-Push bietet keine Exactly-once-Zustellung.

Subscriptions sind benutzergebunden; fremde IDs liefern `404`, fremd belegte
Endpoints `409`. Erlaubt sind ausschliesslich HTTPS auf `fcm.googleapis.com`,
`updates.push.services.mozilla.com` und Subdomains von `push.apple.com`, ohne
abweichende Ports oder Zugangsdaten. `404/410` vom Anbieter entfernen abgelaufene
Subscriptions. Ungueltige Eingaben liefern `400`, deaktivierter Versand `503`.

Konfiguration beim Deployment: `PUSH_ENABLED=true`, `VAPID_PUBLIC_KEY`,
`VAPID_PRIVATE_KEY` und `VAPID_SUBJECT` (oeffentliche HTTPS- oder mailto-Adresse).
Ohne vollstaendige, gueltige Konfiguration bleibt Push deaktiviert. Ein stabiles
VAPID-Schluesselpaar extern generieren und als Deployment-Secrets hinterlegen;
ein Schluesselwechsel erfordert neue Browser-Subscriptions. Keine `.env`-Dateien
oder Schluessel committen. Erst Backend und Migration, dann Frontend ausliefern.

Integrationstest gegen eine eigene PostgreSQL-Datenbank namens
`push_notification_test` mit explizitem `PUSH_TEST_DATABASE_URL`:
`npm run test:e2e -- --runInBand notification.e2e-spec.ts`.
Der Test loescht Testdaten; niemals eine produktive Datenbank verwenden.

Vollständige API-Referenz für das Tipp-Spiel Backend.

---

## User API

### **POST** `/users/register`

Registriert einen neuen Benutzer.

#### **Request Body (JSON)**

```json
{
  "user": {
    "username": "testuser",
    "email": "testuser@example.com",
    "password": "123456"
  }
}
```

#### **Response (JSON)**

```json
{
  "user": {
    "id": 1711742364893,
    "username": "testuser",
    "email": "testuser@example.com",
    "role": "user",
    "image": "default.png",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

#### **Status Codes**
- `201 Created` - Erfolgreiche Registrierung
- `400 Bad Request` - Ungültige oder fehlende Eingabe
- `422 Unprocessable Entity` - Email oder Username existiert bereits

---

### **POST** `/users/login`

Meldet einen Benutzer an.

#### **Request Body (JSON)**

```json
{
  "user": {
    "email": "testuser@example.com",
    "password": "123456"
  }
}
```

#### **Response (JSON)**

```json
{
  "user": {
    "id": 1711742364893,
    "username": "testuser",
    "email": "testuser@example.com",
    "role": "user",
    "image": "default.png",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

#### **Status Codes**
- `200 OK` - Erfolgreicher Login
- `400 Bad Request` - Ungültige Eingabe
- `401 Unauthorized` - Falsche Credentials

---

### **GET** `/user`

Ruft den aktuellen Benutzer ab (authentifiziert).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Response (JSON)**

```json
{
  "user": {
    "id": 1711742364893,
    "username": "testuser",
    "email": "testuser@example.com",
    "role": "user",
    "image": "default.png",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

#### **Status Codes**
- `200 OK` - Erfolgreiche Abfrage
- `401 Unauthorized` - Fehlende oder ungültige Authentifizierung

---

### **PUT** `/user`

Aktualisiert den aktuellen Benutzer (authentifiziert).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Request Body (JSON)**

```json
{
  "user": {
    "username": "updatedUser",
    "email": "updateduser@example.com",
    "password": "newpassword",
    "image": "/uploads/users/xyz.webp"
  }
}
```

**Hinweise:**
- Alle Felder sind optional
- `password`: Wird gehashed gespeichert (min. 6 Zeichen)
- `username`: Max. 30 Zeichen
- `image`: URL zum Profilbild (von `/upload/user-image` Endpoint)

#### **Response (JSON)**

```json
{
  "user": {
    "id": 1711742364893,
    "username": "updatedUser",
    "email": "updateduser@example.com",
    "role": "user",
    "image": "/uploads/users/xyz.webp",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

#### **Status Codes**
- `200 OK` - Erfolgreiche Aktualisierung
- `400 Bad Request` - Ungültige Eingabe
- `401 Unauthorized` - Fehlende Authentifizierung
- `404 Not Found` - Benutzer nicht gefunden
- `422 Unprocessable Entity` - Email oder Username bereits vergeben

---

### **GET** `/users/:id`

Ruft Benutzer-Details nach ID ab.

#### **Response (JSON)**

```json
{
  "user": {
    "id": 1711742364893,
    "username": "testuser",
    "email": "testuser@example.com",
    "role": "user",
    "image": "default.png"
  }
}
```

#### **Status Codes**
- `200 OK` - Erfolgreiche Abfrage
- `404 Not Found` - Benutzer existiert nicht

---

## Password Reset

Passwort-Reset ohne E-Mail-Versand: Teilnehmer stellen eine Anfrage, der Admin erzeugt einen Reset-Link und gibt ihn weiter. Vollständiger Vertrag: `docs/features/password-reset/contracts/openapi.yaml`.

| Operation (operationId) | Methode und Pfad | Zugriff | Status Codes |
|---|---|---|---|
| `getPasswordResetContact` | **GET** `/password-reset/contact` | öffentlich | `200` (`{ adminContact: string \| null }`; `null` = nur Messenger-Hinweis) |
| `requestPasswordReset` | **POST** `/password-reset/requests` | öffentlich | `204`, `400` (E-Mail ungültig), `404` (kein Account), `409` (mehrere Accounts) |
| `listPasswordResetRequests` | **GET** `/password-reset/requests` | Admin | `200`, `401`, `403` |
| `discardPasswordResetRequest` | **DELETE** `/password-reset/requests/:userId` | Admin | `204`, `400`, `401`, `403`, `409` (nicht offen) |
| `createPasswordResetLink` | **POST** `/password-reset/requests/:userId/link` | Admin | `201` (`{ token, expiresAt }`, Token nur einmal im Klartext), `400`, `401`, `403`, `409` (nicht linkfähig) |
| `verifyPasswordResetLink` | **POST** `/password-reset/link/verify` | öffentlich | `204`, `400`, `410` (Link ungültig) |
| `redeemPasswordResetLink` | **POST** `/password-reset/link/redeem` | öffentlich | `200` (`{ email }`), `400` (Passwort 8 Zeichen bis 72 Bytes (UTF-8), Wiederholung), `410` (Link ungültig) |

**Hinweise:**
- Fehler-Body: `{ code, message, details? }` mit Codes wie `password_reset.account_not_found`, `password_reset.account_ambiguous`, `password_reset.request_not_open`, `password_reset.request_not_linkable`, `password_reset.validation_failed`.
- Der Reset-Link gilt 6 Stunden; Anfragen sind 7 Tage offen.
- Der Token reist nur im Body (POST), die Admin-Übersicht baut `<origin>/reset-password#<token>`.

---

## Membership API

### **POST** `/championships/:id/join`

Tritt einem Championship bei oder fordert Beitritt an (authentifiziert).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Params**
- `id` (string) - Championship ID

#### **Response (JSON)**

**Public Championship (sofortiger Beitritt):**
```json
{
  "membership": {
    "id": "uuid-v4",
    "userId": 1,
    "championshipId": "championship-uuid",
    "status": "active",
    "createdAt": "2026-01-25T10:00:00.000Z",
    "updatedAt": "2026-01-25T10:00:00.000Z"
  },
  "message": "Successfully joined championship"
}
```

**Private Championship (Beitrittsanfrage):**
```json
{
  "membership": {
    "id": "uuid-v4",
    "userId": 1,
    "championshipId": "championship-uuid",
    "status": "pending",
    "createdAt": "2026-01-25T10:00:00.000Z",
    "updatedAt": "2026-01-25T10:00:00.000Z"
  },
  "message": "Request submitted, waiting for approval"
}
```

#### **Status Codes**
- `200 OK` - Beitritt erfolgreich oder bereits Member
- `400 Bad Request` - Championship ist nicht aktiv
- `401 Unauthorized` - Nicht authentifiziert
- `404 Not Found` - Championship existiert nicht

#### **Idempotenz**
- Wenn User bereits `ACTIVE` Member ist: Gibt existierende Membership zurück
- Wenn User bereits `PENDING` Request hat: Gibt existierende Membership zurück
- Wenn User `REJECTED` wurde: Status wird auf `PENDING` gesetzt (erneute Anfrage)

---

### **GET** `/championships/:id/membership`

Ruft den eigenen Membership-Status für ein Championship ab (authentifiziert).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Params**
- `id` (string) - Championship ID

#### **Response (JSON)**

```json
{
  "membership": {
    "id": "uuid-v4",
    "userId": 1,
    "championshipId": "championship-uuid",
    "status": "active",
    "createdAt": "2026-01-25T10:00:00.000Z",
    "updatedAt": "2026-01-25T10:00:00.000Z"
  }
}
```

**Wenn kein Membership existiert:**
```json
{
  "membership": null
}
```

#### **Status Codes**
- `200 OK` - Erfolgreich
- `401 Unauthorized` - Nicht authentifiziert

---

### **GET** `/championships/:id/members`

Ruft alle Members eines Championships ab (authentifiziert, nur Owner/Admin).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Params**
- `id` (string) - Championship ID

#### **Query Parameters**
- `status` (optional) - Filter nach Status: `active`, `pending`, `rejected`

#### **Response (JSON)**

```json
{
  "members": [
    {
      "id": "uuid-v4",
      "userId": 1,
      "championshipId": "championship-uuid",
      "status": "active",
      "createdAt": "2026-01-25T10:00:00.000Z",
      "updatedAt": "2026-01-25T10:00:00.000Z",
      "user": {
        "id": 1,
        "username": "testuser",
        "email": "testuser@example.com",
        "role": "user",
        "image": "default.png"
      }
    }
  ]
}
```

#### **Status Codes**
- `200 OK` - Erfolgreich
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - Keine Berechtigung (nicht Owner/Admin)
- `404 Not Found` - Championship nicht gefunden

---

### **GET** `/championships/:id/members/pending`

Ruft alle offenen Beitrittsanfragen ab (authentifiziert, nur Owner/Admin).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Params**
- `id` (string) - Championship ID

#### **Response (JSON)**

```json
{
  "pendingRequests": [
    {
      "id": "uuid-v4",
      "userId": 2,
      "championshipId": "championship-uuid",
      "status": "pending",
      "createdAt": "2026-01-25T11:00:00.000Z",
      "updatedAt": "2026-01-25T11:00:00.000Z",
      "user": {
        "id": 2,
        "username": "newuser",
        "email": "newuser@example.com",
        "role": "user",
        "image": "default.png"
      }
    }
  ]
}
```

#### **Status Codes**
- `200 OK` - Erfolgreich
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - Keine Berechtigung (nicht Owner/Admin)
- `404 Not Found` - Championship nicht gefunden

---

### **PUT** `/memberships/:membershipId/approve`

Genehmigt eine Beitrittsanfrage (authentifiziert, nur Owner/Admin).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Params**
- `membershipId` (string) - Membership ID

#### **Response (JSON)**

```json
{
  "membership": {
    "id": "uuid-v4",
    "userId": 2,
    "championshipId": "championship-uuid",
    "status": "active",
    "createdAt": "2026-01-25T11:00:00.000Z",
    "updatedAt": "2026-01-25T11:30:00.000Z",
    "user": {
      "id": 2,
      "username": "newuser",
      "email": "newuser@example.com",
      "role": "user",
      "image": "default.png"
    }
  }
}
```

#### **Status Codes**
- `200 OK` - Erfolgreich genehmigt
- `400 Bad Request` - Ungültige Status-Transition
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - Keine Berechtigung (nicht Owner/Admin)
- `404 Not Found` - Membership nicht gefunden

---

### **PUT** `/memberships/:membershipId/reject`

Lehnt eine Beitrittsanfrage ab (authentifiziert, nur Owner/Admin).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Params**
- `membershipId` (string) - Membership ID

#### **Response (JSON)**

```json
{
  "membership": {
    "id": "uuid-v4",
    "userId": 2,
    "championshipId": "championship-uuid",
    "status": "rejected",
    "createdAt": "2026-01-25T11:00:00.000Z",
    "updatedAt": "2026-01-25T11:30:00.000Z",
    "user": {
      "id": 2,
      "username": "newuser",
      "email": "newuser@example.com",
      "role": "user",
      "image": "default.png"
    }
  }
}
```

#### **Status Codes**
- `200 OK` - Erfolgreich abgelehnt
- `400 Bad Request` - Ungültige Status-Transition
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - Keine Berechtigung (nicht Owner/Admin)
- `404 Not Found` - Membership nicht gefunden

**Hinweis:** User kann nach Ablehnung erneut einen Beitritt anfragen (Status wird wieder auf `pending` gesetzt).

---

### **DELETE** `/memberships/:membershipId`

Entfernt eine Membership (authentifiziert, nur Owner/Admin).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Params**
- `membershipId` (string) - Membership ID

#### **Status Codes**
- `204 No Content` - Erfolgreich entfernt
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - Keine Berechtigung (nicht Owner/Admin)
- `404 Not Found` - Membership nicht gefunden

---

### **GET** `/user/memberships`

Ruft alle eigenen Memberships ab (authentifiziert).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Response (JSON)**

```json
{
  "memberships": [
    {
      "id": "uuid-v4",
      "userId": 1,
      "championshipId": "championship-uuid-1",
      "status": "active",
      "createdAt": "2026-01-25T10:00:00.000Z",
      "updatedAt": "2026-01-25T10:00:00.000Z",
      "championship": {
        "id": "championship-uuid-1",
        "name": "WM 2026",
        "description": "Fußball-Weltmeisterschaft 2026",
        "image": "/uploads/championships/wm2026.png",
        "isPublic": true,
        "isActive": true,
        "createdByUserId": "admin-uuid",
        "createdAt": "2026-01-20T10:00:00.000Z",
        "updatedAt": "2026-01-20T10:00:00.000Z"
      }
    }
  ]
}
```

#### **Status Codes**
- `200 OK` - Erfolgreich
- `401 Unauthorized` - Nicht authentifiziert

---

## Championship API

### **GET / PUT** `/championships/:id/prize-fund`

Preisgeldkonfiguration ausschließlich für private Championships. Beide Endpunkte benötigen `Authorization: Bearer <token>`. Lesen ist für authentifizierte Benutzer möglich; Schreiben nur für den Owner sowie `admin` und `super_admin`.

PUT speichert Einsatz und Regel zusammen. Request und GET-/PUT-Response haben dieselbe Form:

```json
{
  "entryFeeMinorUnits": "10000",
  "prizeFundRule": {
    "tieMode": "share_equal_points",
    "prizeAmountsMinorUnits": ["150000", "100000", "50000"]
  }
}
```

- `entryFeeMinorUnits`: kanonischer ganzzahliger Dezimalstring in Kopeken (10000 = 100 UAH), Bereich `0` bis `9223372036854775807`, Default `"0"`.
- `tieMode`: `share_equal_points` (Default) oder `tie_breakers`.
- `prizeAmountsMinorUnits`: nicht leeres Array kanonischer nichtnegativer Kopeken-Dezimalstrings; Position 0 = Platz 1 usw. Default `["0", "0", "0"]`. JSONB-Platzbeträge unterliegen nicht dem PostgreSQL-bigint-Bereich des Einsatzes. Die Anzahl der Preisplätze ergibt sich aus der Arraylänge.
- Einsatz, Gleichstandsregel und Platzbeträge sind beim PUT erforderlich; zusätzliche Felder, auch innerhalb der Regel, werden abgewiesen. `prizePlaceCount` gehört nicht mehr zum Vertrag.
- Die Summe der Platzbeträge wird nicht gegen den Fonds geprüft. Über- oder Unterzuweisung ist erlaubt; es gibt keine automatische Anpassung.
- Allgemeine Championship-Erstellung/-Aktualisierung konfiguriert diese Werte nicht. Neue Championships erhalten die Defaults.
- `200`: Konfiguration gelesen/gespeichert; `400`: öffentliches Championship oder ungültige Konfiguration; `401`: nicht authentifiziert; `403`: keine Schreibberechtigung; `404`: Championship fehlt.

Die vereinbarten Platzbeträge werden gespeichert, Fonds, Gewinner und Prozentwerte nicht. Das Frontend verwendet aktive Teilnehmer und Trefferzahlen aus der Standings-API: Fonds = Einsatz × Teilnehmerzahl. Prozent = tatsächlicher Benutzergewinn / Fonds × 100, auf zwei Nachkommastellen gerundet (bei Fonds 0: 0 %). Gemeinsame Punkte ergeben dichte Plätze (`1, 2, 2, 3`) und teilen ausschließlich den festgelegten Platzbetrag. `tie_breakers` entscheidet nach Gesamtpunkten, exakten Treffern, Differenz- und Tendenztreffern (absteigend); bei vollständiger Gleichheit bleibt die Backend-Reihenfolge erhalten. Restkopeken geteilter Preise gehen an zuerst gelieferte Benutzer; unbesetzte Preise werden nicht auf andere Plätze umverteilt. Platzbeträge ändern sich nicht mit Einsatz oder Teilnehmerzahl.

---

### **POST** `/championships`

Erstellt eine neue Championship (authentifiziert, nur für Admins).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Request Body (JSON)**

```json
{
  "name": "WM 2026",
  "description": "Fußball-Weltmeisterschaft 2026",
  "isPublic": true,
  "image": "",
  "isActive": true
}
```

#### **Response (JSON)**

```json
{
  "id": "uuid-v4",
  "name": "WM 2026",
  "description": "Fußball-Weltmeisterschaft 2026",
  "isPublic": true,
  "isActive": true,
  "entryFeeMinorUnits": "0",
  "prizeFundRule": { "tieMode": "share_equal_points", "prizeAmountsMinorUnits": ["0", "0", "0"] },
  "createdByUserId": "user-uuid",
  "createdAt": "2026-01-25T10:00:00.000Z",
  "updatedAt": "2026-01-25T10:00:00.000Z"
}
```

#### **Status Codes**
- `201 Created` - Championship erstellt
- `400 Bad Request` - Ungültige Eingabe
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - Keine Admin-Rechte

---

### **GET** `/championships`

Ruft alle Championships ab (öffentliche oder eigene).

#### **Query Parameters**
- `isActive` (optional): `true` oder `false`
- `isPublic` (optional): `true` oder `false`

#### **Response (JSON)**

```json
{
  "championships": [
    {
      "id": "uuid-v4",
      "name": "WM 2026",
      "description": "Fußball-Weltmeisterschaft 2026",
      "isPublic": true,
      "isActive": true,
      "createdAt": "2026-01-25T10:00:00.000Z"
    }
  ]
}
```

#### **Status Codes**
- `200 OK` - Erfolgreiche Abfrage

---

### **GET** `/championships/:id`

Ruft Championship-Details ab.

#### **Response (JSON)**

```json
{
  "id": "uuid-v4",
  "name": "WM 2026",
  "description": "Fußball-Weltmeisterschaft 2026",
  "isPublic": true,
  "isActive": true,
  "eliminatedTeamIds": ["team-uuid-1", "team-uuid-2"],
  "createdByUserId": "user-uuid",
  "createdAt": "2026-01-25T10:00:00.000Z",
  "updatedAt": "2026-01-25T10:00:00.000Z"
}
```

#### **Status Codes**
- `200 OK` - Erfolgreiche Abfrage
- `404 Not Found` - Championship existiert nicht

---

### **PUT** `/championships/:id`

Aktualisiert eine Championship (authentifiziert, nur Creator oder Admin).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Request Body (JSON)**

```json
{
  "name": "WM 2026 (Aktualisiert)",
  "description": "Neue Beschreibung",
  "isActive": false
}
```

#### **Response (JSON)**

```json
{
  "id": "uuid-v4",
  "name": "WM 2026 (Aktualisiert)",
  "description": "Neue Beschreibung",
  "isPublic": true,
  "isActive": false,
  "createdByUserId": "user-uuid",
  "createdAt": "2026-01-25T10:00:00.000Z",
  "updatedAt": "2026-01-25T11:00:00.000Z"
}
```

#### **Status Codes**
- `200 OK` - Erfolgreiche Aktualisierung
- `400 Bad Request` - Ungültige Eingabe
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - Keine Berechtigung
- `404 Not Found` - Championship existiert nicht

---

### **DELETE** `/championships/:id`

Löscht eine Championship (authentifiziert, nur Creator oder Admin).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Status Codes**
- `200 OK` - Championship gelöscht
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - Keine Berechtigung
- `404 Not Found` - Championship existiert nicht

---

### **GET** `/championships/:id/eliminated-teams`

Liefert alle als ausgestiegen markierten Teams einer Championship.

#### **Response (JSON)**

```json
{
  "championshipId": "championship-uuid",
  "eliminatedTeamIds": ["team-uuid-1", "team-uuid-2"]
}
```

#### **Status Codes**
- `200 OK` - Erfolgreiche Abfrage
- `404 Not Found` - Championship existiert nicht

---

### **PATCH** `/championships/:id/eliminated-teams`

Setzt oder entfernt die Ausgestiegen-Markierung für mehrere Teams (authentifiziert, nur Creator oder Admin).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Request Body (JSON)**

```json
{
  "teamIds": ["team-uuid-1", "team-uuid-2"],
  "isEliminated": true
}
```

#### **Response (JSON)**

```json
{
  "championshipId": "championship-uuid",
  "eliminatedTeamIds": ["team-uuid-1", "team-uuid-2"]
}
```

#### **Status Codes**
- `200 OK` - Erfolgreiche Aktualisierung
- `400 Bad Request` - Team gehört nicht zur Championship oder ungültige Eingabe
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - Keine Berechtigung
- `404 Not Found` - Championship existiert nicht

---

### **PATCH** `/championships/:id/eliminated-teams/:teamId`

Setzt oder entfernt die Ausgestiegen-Markierung für ein einzelnes Team (authentifiziert, nur Creator oder Admin).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Request Body (JSON)**

```json
{
  "isEliminated": false
}
```

#### **Response (JSON)**

```json
{
  "championshipId": "championship-uuid",
  "eliminatedTeamIds": ["team-uuid-2"]
}
```

#### **Status Codes**
- `200 OK` - Erfolgreiche Aktualisierung
- `400 Bad Request` - Team gehört nicht zur Championship oder ungültige Eingabe
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - Keine Berechtigung
- `404 Not Found` - Championship existiert nicht

---

## Round API

### **POST** `/championships/:championshipId/rounds`

Erstellt eine neue Spielrunde (authentifiziert, nur Admin/Creator).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Request Body (JSON)**

```json
{
  "name": "Vorrunde 1",
  "startDate": "2026-06-15T00:00:00.000Z"
}
```

#### **Response (JSON)**

```json
{
  "id": "uuid-v4",
  "name": "Vorrunde 1",
  "startDate": "2026-06-15T00:00:00.000Z",
  "championshipId": "championship-uuid",
  "createdAt": "2026-01-25T10:00:00.000Z"
}
```

#### **Status Codes**
- `201 Created` - Runde erstellt
- `400 Bad Request` - Ungültige Eingabe
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - Keine Berechtigung

---

## Game API

### **POST** `/rounds/:roundId/games`

Erstellt ein neues Spiel (authentifiziert, nur Admin/Creator).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Request Body (JSON)**

```json
{
  "homeTeamId": "team-uuid-1",
  "awayTeamId": "team-uuid-2",
  "kickoffTime": "2026-06-15T18:00:00.000Z"
}
```

#### **Response (JSON)**

```json
{
  "id": "uuid-v4",
  "homeTeamId": "team-uuid-1",
  "awayTeamId": "team-uuid-2",
  "kickoffTime": "2026-06-15T18:00:00.000Z",
  "roundId": "round-uuid",
  "homeScore": null,
  "awayScore": null,
  "isClosed": false,
  "createdAt": "2026-01-25T10:00:00.000Z"
}
```

#### **Status Codes**
- `201 Created` - Spiel erstellt
- `400 Bad Request` - Ungültige Eingabe
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - Keine Berechtigung

---

### **GET** `/championships/:championshipId/games`

Ruft alle Spiele einer Championship ab.

#### **Query Parameters**
- `roundId` (optional): Filter nach Runde
- `isClosed` (optional): `true` oder `false`

#### **Response (JSON)**

```json
{
  "games": [
    {
      "id": "uuid-v4",
      "homeTeamId": "team-uuid-1",
      "awayTeamId": "team-uuid-2",
      "kickoffTime": "2026-06-15T18:00:00.000Z",
      "roundId": "round-uuid",
      "homeScore": 2,
      "awayScore": 1,
      "isClosed": true,
      "createdAt": "2026-01-25T10:00:00.000Z"
    }
  ]
}
```

#### **Status Codes**
- `200 OK` - Erfolgreiche Abfrage

---

### **PUT** `/games/:id/result`

Setzt das Ergebnis eines Spiels und triggert automatisch Punkteberechnung und Ranking-Update (authentifiziert, nur Admin/Creator).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Request Body (JSON)**

```json
{
  "homeScore": 2,
  "awayScore": 1,
  "isClosed": true
}
```

#### **Verhalten**

**Fall 1: Spiel wird geschlossen (isClosed: true)**
- Beim **ersten Schließen**: Automatische Erstellung von `notTipped` Tips für User, die keinen Tipp abgegeben haben
- Bei **Korrekturen** (bereits geschlossen): Alle Tips werden neu ausgewertet mit dem neuen Ergebnis, keine neuen `notTipped` Tips
- Rankings werden neu berechnet

**Fall 2: Spiel wird wieder geöffnet (isClosed: false)**
- Alle `notTipped` Tips werden gelöscht
- Alle User-Tips werden zurückgesetzt (`points` und `outcomeType` werden `null`)
- Rankings werden neu berechnet (ohne die Tips dieses Spiels)

**Fall 3: Nur Score-Korrektur (isClosed bleibt true)**
- Alle Tips werden mit dem neuen Score neu ausgewertet
- Rankings werden aktualisiert

#### **Response (JSON)**

```json
{
  "id": "uuid-v4",
  "homeTeamId": "team-uuid-1",
  "awayTeamId": "team-uuid-2",
  "kickoffTime": "2026-06-15T18:00:00.000Z",
  "roundId": "round-uuid",
  "homeScore": 2,
  "awayScore": 1,
  "isClosed": true,
  "createdAt": "2026-01-25T10:00:00.000Z"
}
```

#### **Status Codes**
- `200 OK` - Ergebnis gesetzt, Tipps ausgewertet, Rankings aktualisiert
- `400 Bad Request` - Ungültige Eingabe
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - Keine Berechtigung
- `404 Not Found` - Spiel existiert nicht

---

### **GET** `/games/:id/tips`

Ruft alle Tipps für ein bestimmtes Spiel ab (für Tabelle 1: "Tipps aller User für dieses Spiel").

#### **Response (JSON)**

```json
[
  {
    "id": "uuid-v4",
    "userId": 1,
    "gameId": "game-uuid",
    "championshipId": "championship-uuid",
    "homeTeamGoals": 2,
    "awayTeamGoals": 1,
    "points": 3,
    "outcomeType": "exact",
    "createdAt": "2026-06-14T10:00:00.000Z",
    "updatedAt": "2026-06-15T20:00:00.000Z",
    "user": {
      "id": 1,
      "username": "testuser",
      "email": "testuser@example.com"
    }
  }
]
```

**Hinweis:** 
- `points` und `outcomeType` sind `null`, wenn das Spiel noch nicht abgeschlossen (`isClosed = false`) ist.
- Wenn `outcomeType = 'notTipped'` und `homeTeamGoals`/`awayTeamGoals` sind `null`, dann wurde kein Tipp abgegeben (User hat vergessen zu tippen).

**Beispiel für nicht getipptes Spiel:**
```json
{
  "id": "uuid-v4",
  "userId": 2,
  "gameId": "game-uuid",
  "championshipId": "championship-uuid",
  "homeTeamGoals": null,
  "awayTeamGoals": null,
  "points": 0,
  "outcomeType": "notTipped",
  "createdAt": "2026-06-15T18:05:00.000Z",
  "updatedAt": "2026-06-15T18:05:00.000Z",
  "user": {
    "id": 2,
    "username": "forgetfulUser",
    "email": "forgetful@example.com"
  }
}
```

#### **Status Codes**
- `200 OK` - Erfolgreiche Abfrage

---

## Tip API

### **POST** `/tips`

Gibt einen Tipp ab (authentifiziert).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Request Body (JSON)**

```json
{
  "gameId": "game-uuid",
  "championshipId": "championship-uuid",
  "homeTeamGoals": 2,
  "awayTeamGoals": 1
}
```

#### **Response (JSON)**

```json
{
  "id": "uuid-v4",
  "userId": "user-uuid",
  "gameId": "game-uuid",
  "championshipId": "championship-uuid",
  "homeTeamGoals": 2,
  "awayTeamGoals": 1,
  "createdAt": "2026-06-14T10:00:00.000Z",
  "updatedAt": "2026-06-14T10:00:00.000Z"
}
```

#### **Status Codes**
- `201 Created` - Tipp erstellt
- `200 OK` - Tipp aktualisiert (wenn bereits vorhanden)
- `400 Bad Request` - Ungültige Eingabe
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - Tippabgabe nach Kickoff-Zeit nicht erlaubt

---

### **GET** `/tips/user/:userId/championship/:championshipId`

Ruft alle Tipps eines Users für eine Championship ab.

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Response (JSON)**

```json
{
  "tips": [
    {
      "id": "uuid-v4",
      "userId": "user-uuid",
      "gameId": "game-uuid",
      "championshipId": "championship-uuid",
      "homeTeamGoals": 2,
      "awayTeamGoals": 1,
      "createdAt": "2026-06-14T10:00:00.000Z",
      "updatedAt": "2026-06-14T10:00:00.000Z"
    }
  ]
}
```

#### **Status Codes**
- `200 OK` - Erfolgreiche Abfrage
- `401 Unauthorized` - Nicht authentifiziert

---

### **PUT** `/tips/:id`

Aktualisiert einen Tipp (authentifiziert, nur vor Kickoff).

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Request Body (JSON)**

```json
{
  "homeTeamGoals": 3,
  "awayTeamGoals": 2
}
```

#### **Response (JSON)**

```json
{
  "id": "uuid-v4",
  "userId": "user-uuid",
  "gameId": "game-uuid",
  "championshipId": "championship-uuid",
  "homeTeamGoals": 3,
  "awayTeamGoals": 2,
  "createdAt": "2026-06-14T10:00:00.000Z",
  "updatedAt": "2026-06-14T11:00:00.000Z"
}
```

#### **Status Codes**
- `200 OK` - Tipp aktualisiert
- `400 Bad Request` - Ungültige Eingabe
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - Änderung nach Kickoff-Zeit nicht erlaubt
- `404 Not Found` - Tipp existiert nicht

---

## Ranking API

### **GET** `/rankings/championship/:championshipId`

Ruft die Rangliste für eine Championship ab (für Tabellen 2 & 3: Prüf-Kalkulation und Ergebnis-Tabelle).

#### **Response (JSON)**

```json
[
  {
    "id": "uuid-v4",
    "userId": 1,
    "championshipId": "championship-uuid",
    "rank": 1,
    "exactHits": 5,
    "goalDiffHits": 3,
    "tendencyHits": 2,
    "missedTips": 1,
    "totalPoints": 21,
    "updatedAt": "2026-06-20T10:00:00.000Z",
    "user": {
      "id": 1,
      "username": "testuser",
      "email": "testuser@example.com"
    }
  }
]
```

**Hinweis:** `totalPoints` wird automatisch berechnet als: `(exactHits × 3) + (goalDiffHits × 2) + (tendencyHits × 1)` und in der Datenbank gespeichert.

#### **Status Codes**
- `200 OK` - Erfolgreiche Abfrage
- `404 Not Found` - Championship existiert nicht

---

### **GET** `/rankings/championship/:championshipId/standings`

Ruft die Ergebnis-Tabelle mit Aufschlüsselung der Bonus-Punkte pro ausgewerteter Bonus-Regel ab.
Für `champion` wird eine Spalte geliefert, für `champion_finalist` zwei Spalten (`Finalist`, `Champion`).

#### **Response (JSON)**

```json
{
  "evaluatedBonusRules": [
    { "id": "bonus-rule-uuid-1", "name": "Champion LE", "type": "champion" },
    { "id": "bonus-rule-uuid-2", "name": "UCL Bonus", "type": "champion_finalist" }
  ],
  "bonusColumns": [
    { "key": "bonus-rule-uuid-1:single", "ruleId": "bonus-rule-uuid-1", "subrule": "single", "label": "Champion LE" },
    { "key": "bonus-rule-uuid-2:finalist", "ruleId": "bonus-rule-uuid-2", "subrule": "finalist", "label": "UCL Bonus (Finalist)" },
    { "key": "bonus-rule-uuid-2:champion", "ruleId": "bonus-rule-uuid-2", "subrule": "champion", "label": "UCL Bonus (Champion)" }
  ],
  "standings": [
    {
      "id": "uuid-v4",
      "userId": 1,
      "championshipId": "championship-uuid",
      "rank": 1,
      "exactHits": 5,
      "goalDiffHits": 3,
      "tendencyHits": 2,
      "missedTips": 1,
      "totalPoints": 24,
      "bonusPoints": 3,
      "gamePoints": 21,
      "bonusPointsByRule": {
        "bonus-rule-uuid-1": 3,
        "bonus-rule-uuid-2": 3
      },
      "bonusPointsByColumn": {
        "bonus-rule-uuid-1:single": 3,
        "bonus-rule-uuid-2:finalist": 3,
        "bonus-rule-uuid-2:champion": 0
      },
      "updatedAt": "2026-06-20T10:00:00.000Z",
      "user": {
        "id": 1,
        "username": "testuser",
        "email": "testuser@example.com",
        "image": "/uploads/profile/testuser.png"
      }
    }
  ]
}
```

- `evaluatedBonusRules`: Liste der ausgewerteten Bonus-Regeln (Reihenfolge = Spaltenreihenfolge).
- `bonusColumns`: Dynamische Bonus-Spalten (inkl. `single|finalist|champion`).
- `standings`: Pro Zeile `gamePoints` = Punkte aus Spielen, `bonusPointsByRule` = Summe je Regel-ID, `bonusPointsByColumn` = Punkte je Spalte, `totalPoints` = Spielpunkte + alle Bonus-Punkte.
- `standings[].user.image`: Profilbild-URL oder `null`, unabhängig davon, ob Bonus-Spalten vorhanden sind.

#### **Status Codes**
- `200 OK` - Erfolgreiche Abfrage
- `404 Not Found` - Championship existiert nicht

---

### **GET** `/rankings/championship/:championshipId/statistics/me`

Liefert die persönliche Spielstatistik des aktuell eingeloggten Users innerhalb einer Championship.

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Response (JSON)**

```json
{
  "championshipId": "championship-uuid",
  "userId": 1,
  "totalMatches": 30,
  "playedMatches": 18,
  "participatedMatches": 15,
  "missedMatches": 3,
  "averagePointsPerRound": 4.25,
  "pointsByRound": [
    {
      "roundId": "round-uuid-1",
      "roundName": "Vorrunde 1",
      "points": 7
    },
    {
      "roundId": "round-uuid-2",
      "roundName": "Vorrunde 2",
      "points": 4
    }
  ],
  "pointsDistribution": {
    "threePoints": { "count": 6, "ratio": 0.3333333333 },
    "twoPoints": { "count": 3, "ratio": 0.1666666667 },
    "onePoint": { "count": 4, "ratio": 0.2222222222 },
    "zeroPoints": { "count": 5, "ratio": 0.2777777778 }
  },
  "bestRound": {
    "roundId": "round-uuid-1",
    "roundName": "Vorrunde 1",
    "points": 7
  },
  "worstRound": {
    "roundId": "round-uuid-4",
    "roundName": "Achtelfinale",
    "points": 1
  }
}
```

- `totalMatches`: Alle Spiele der Championship (offen + geschlossen)
- `playedMatches`: Bereits geschlossene Spiele (`isClosed = true`)
- `participatedMatches`: Geschlossene Spiele mit abgegebenem Tipp
- `missedMatches`: Geschlossene Spiele ohne abgegebenen Tipp (`notTipped`)
- `averagePointsPerRound`: Durchschnittliche Punkte pro ausgewertetem Spieltag
- `pointsByRound`: Punkte des Users je ausgewertetem Spieltag (Reihenfolge nach Spielzeit)
- `pointsDistribution.*.ratio`: Anteil relativ zu `playedMatches`
- `bestRound` / `worstRound`: Spieltag mit maximalen/minimalen Punkten (bei fehlenden geschlossenen Spielen = `null`)

#### **Status Codes**
- `200 OK` - Erfolgreiche Abfrage
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - User ist kein aktiver Teilnehmer der Championship
- `404 Not Found` - Championship existiert nicht

---

### **GET** `/rankings/championship/:championshipId/statistics/championship`

Liefert die aggregierte Statistik der gesamten Championship fuer alle aktiven Teilnehmer.

**Legacy Alias:** `/rankings/championship/:championshipId/statistics/round` liefert weiterhin dieselbe Championship-weite Statistik.

#### **Headers**
```
Authorization: Bearer <token>
```

#### **Response (JSON)**

```json
{
  "championshipId": "championship-uuid",
  "totalMatches": 30,
  "playedMatches": 18,
  "participantsCount": 12,
  "participatedMatches": 170,
  "missedMatches": 46,
  "averagePointsPerRound": 27.5,
  "averagePointsPerParticipant": 6.5,
  "totalPointsAllParticipants": 495,
  "pointsByRound": [
    {
      "roundId": "round-uuid-1",
      "roundName": "Vorrunde 1",
      "points": 74
    },
    {
      "roundId": "round-uuid-2",
      "roundName": "Vorrunde 2",
      "points": 68
    }
  ],
  "pointsDistribution": {
    "threePoints": { "count": 20, "ratio": 0.2777777778 },
    "twoPoints": { "count": 14, "ratio": 0.1944444444 },
    "onePoint": { "count": 10, "ratio": 0.1388888889 },
    "zeroPoints": { "count": 28, "ratio": 0.3888888889 }
  },
  "bestRound": {
    "roundId": "round-uuid-1",
    "roundName": "Vorrunde 1",
    "points": 74
  },
  "worstRound": {
    "roundId": "round-uuid-4",
    "roundName": "Achtelfinale",
    "points": 39
  },
  "bestParticipant": {
    "userId": 7,
    "username": "max",
    "points": 13
  },
  "worstParticipant": {
    "userId": 11,
    "username": "tom",
    "points": 0
  },
  "participants": [
    {
      "place": 1,
      "userId": 7,
      "username": "max",
      "totalPoints": 13,
      "participatedMatches": 6,
      "missedMatches": 0,
      "pointsDistribution": {
        "threePoints": { "count": 3, "ratio": 0.5 },
        "twoPoints": { "count": 2, "ratio": 0.3333333333 },
        "onePoint": { "count": 1, "ratio": 0.1666666667 },
        "zeroPoints": { "count": 0, "ratio": 0 }
      }
    }
  ]
}
```

- `totalMatches`: Alle Spiele der Championship (offen + geschlossen)
- `playedMatches`: Geschlossene Spiele der Championship (`isClosed = true`)
- `participantsCount`: Anzahl aktiver Teilnehmer in der Championship
- `participatedMatches` / `missedMatches`: Summe der abgegebenen bzw. verpassten Tipps ueber alle Teilnehmer und geschlossenen Spiele
- `averagePointsPerRound`: Durchschnittliche Gesamtpunkte aller Teilnehmer pro ausgewertetem Spieltag
- `totalPointsAllParticipants`: Summe aller erzielten Punkte aller Teilnehmer in der Championship
- `pointsByRound`: Gesamtpunkte aller Teilnehmer je ausgewertetem Spieltag
- `pointsDistribution`: Aggregiert ueber alle Teilnehmer und alle geschlossenen Spiele der Championship
- `bestRound` / `worstRound`: Spieltag mit maximalen/minimalen Gesamtpunkten (bei fehlenden geschlossenen Spielen = `null`)
- `participants`: Statistik pro Teilnehmer ueber die gesamte Championship

#### **Status Codes**
- `200 OK` - Erfolgreiche Abfrage
- `401 Unauthorized` - Nicht authentifiziert
- `403 Forbidden` - User ist kein aktiver Teilnehmer der Championship
- `404 Not Found` - Championship nicht gefunden

---

## Upload API

### **POST** `/upload/team-logo`

Lädt ein Team-Logo hoch (Multipart Form Data).

#### **Request**

Content-Type: `multipart/form-data`

Form Data:
- `file`: File (required) - Image file (JPG, PNG, WebP, max 2MB)

#### **Response (JSON)**

```json
{
  "url": "/uploads/teams/abc-123-def.png"
}
```

#### **Status Codes**
- `201 Created` - Erfolgreicher Upload
- `400 Bad Request` - Ungültiger Dateityp oder keine Datei
- `413 Payload Too Large` - Datei zu groß (>2MB)

---

### **POST** `/upload/user-image`

Lädt ein Benutzer-Profilbild hoch (Multipart Form Data).

#### **Request**

Content-Type: `multipart/form-data`

Form Data:
- `file`: File (required) - Image file (JPG, PNG, WebP, max 2MB)

#### **Response (JSON)**

```json
{
  "url": "/uploads/users/xyz-456-ghi.png"
}
```

#### **Status Codes**
- `201 Created` - Erfolgreicher Upload
- `400 Bad Request` - Ungültiger Dateityp oder keine Datei
- `413 Payload Too Large` - Datei zu groß (>2MB)

---

### **POST** `/upload/championship-image`

Lädt ein Championship-Bild hoch (Multipart Form Data).

#### **Request**

Content-Type: `multipart/form-data`

Form Data:
- `file`: File (required) - Image file (JPG, PNG, WebP, max 2MB)

#### **Response (JSON)**

```json
{
  "url": "/uploads/championships/def-789-jkl.webp"
}
```

#### **Status Codes**
- `201 Created` - Erfolgreicher Upload
- `400 Bad Request` - Ungültiger Dateityp oder keine Datei
- `413 Payload Too Large` - Datei zu groß (>2MB)

---

## Authentifizierung

### JWT Token
Authentifizierte Anfragen erfordern einen JWT-Token im `Authorization` Header:

```
Authorization: Bearer <token>
```

### Token-Gültigkeit
- Tokens werden bei Login und Registrierung zurückgegeben
- Tokens enthalten User-ID, Email und Role
- Tokens haben eine begrenzte Gültigkeitsdauer

### Rollen
- `user` - Standardbenutzer (Tippabgabe, eigene Tipps ansehen)
- `admin` - Administrator (Championships erstellen/verwalten)
- `superadmin` - Super-Administrator (alle Berechtigungen)

---

## Fehlerbehandlung

### Standard-Fehlerformat

```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request"
}
```

### Häufige Statuscodes
- `200 OK` - Erfolgreiche Anfrage
- `201 Created` - Ressource erstellt
- `400 Bad Request` - Ungültige Eingabe
- `401 Unauthorized` - Authentifizierung erforderlich
- `403 Forbidden` - Keine Berechtigung
- `404 Not Found` - Ressource nicht gefunden
- `422 Unprocessable Entity` - Datenkonflikt (z.B. Email bereits vorhanden)
- `500 Internal Server Error` - Serverfehler

---

## Validierungsregeln

### User
- `username`: String, max 30 Zeichen, erforderlich bei Registrierung
- `email`: String, gültige Email, erforderlich
- `password`: String, mindestens 6 Zeichen, erforderlich (nie im Response)
- `role`: Enum (`user`, `admin`, `superadmin`)

### Championship
- `name`: String, erforderlich
- `description`: String, optional
- `isPublic`: Boolean, default `true`
- `entryFeeMinorUnits` und `prizeFundRule`: nur über `/championships/:id/prize-fund` konfigurierbar (siehe oben)

### Game
- `homeTeamId`: UUID, erforderlich
- `awayTeamId`: UUID, erforderlich
- `kickoffTime`: DateTime, erforderlich
- `homeScore`: Number, optional
- `awayScore`: Number, optional

### Tip
- `homeTeamGoals`: Number, erforderlich, >= 0
- `awayTeamGoals`: Number, erforderlich, >= 0
- Tippabgabe nur vor `kickoffTime` erlaubt

---

## Bonus API

### **POST** `/championships/:championshipId/bonus-rules`

Erstellt eine neue Bonus-Regel für ein Championship (nur Admin/Owner).

**Authentication:** Bearer Token (AuthGuard, BonusAdminGuard)

**Request Body:**
```json
{
  "championshipId": "abc-123",
  "type": "champion",
  "name": "Bundesliga Champion 2024/25",
  "config": { "championPoints": 10 },
  "deadline": "2025-05-15T23:59:59.000Z"
}
```

**Bonus Types:**
- `champion`: Config `{ championPoints: number }`
- `champion_finalist`: Config `{ championPoints: number, finalistPoints: number }`

**Status Codes:** `201 Created`, `400 Bad Request`, `403 Forbidden`, `404 Not Found`

---

### **GET** `/championships/:championshipId/bonus-rules`

Listet alle Bonus-Regeln auf (Admin/Owner). Query param `?status=draft|published|locked|partially_evaluated|evaluated` optional.

---

### **PATCH** `/bonus-rules/:id`

Bearbeitet Bonus-Regel (nur DRAFT/PUBLISHED).

---

### **PATCH** `/bonus-rules/:id/publish`

Veröffentlicht DRAFT Bonus-Regel → PUBLISHED.

---

### **DELETE** `/bonus-rules/:id`

Löscht eine Bonus-Regel (Admin/Owner). Vorhandene Picks/Evaluations werden durch FK-Cascade mit gelöscht.
Nach dem Löschen wird das Ranking der Championship neu berechnet.

---

### **POST** `/bonus-rules/:id/evaluate`

Wertet Bonus-Regeln aus und ruft Ranking-Neuberechnung auf.

**Request Body:**
```json
{
  "championTeamId": "team-uuid",           // optional
  "finalistTeamIds": ["uuid1", "uuid2"]    // optional, genau 2 Teams
}
```

**Hinweise:**
- `champion`: benötigt `championTeamId`, setzt Status auf `evaluated`.
- `champion_finalist` ist 2-stufig:
  - **Phase 1:** nur `finalistTeamIds` (genau 2 verschiedene Teams) -> Status `partially_evaluated`.
  - **Phase 2:** nur `championTeamId`, und dieses Team muss eines der 2 gespeicherten Finalisten sein -> Status `evaluated`.
- Champion vor Finalisten ist ungültig (`400`).

---

### **GET** `/bonus-rules/:id/picks`

Alle Picks (Admin).

---

### **GET** `/bonus-rules/:id/evaluation-result`

Liefert den aktuellen Auswertungsstand für den Admin-Dialog.

**Response (JSON):**
```json
{
  "phase": "finalists_done",
  "finalistTeamIds": ["uuid1", "uuid2"],
  "championTeamId": "uuid1"
}
```

`phase` ist einer von: `none`, `finalists_done`, `complete`.

---

### **GET** `/championships/:championshipId/bonus-rules/active`

Aktive Bonus-Regeln für User (PUBLISHED, Deadline in Zukunft).

---

### **POST** `/bonus-rules/:id/pick`

Pick abgeben/ändern (nur vor Deadline).

**Request Body:**
```json
{ "teamId": "team-uuid" }
```

---

### **GET** `/bonus-rules/:id/my-pick`

Eigenen Pick abrufen. Gibt `null` zurück falls kein Pick vorhanden.

---

### **GET** `/bonus-rules/:id/all-picks`

Alle Picks für User (nur nach Deadline).

---

### **GET** `/championships/:championshipId/bonus-rules/evaluated`

Alle ausgewerteten Bonus-Regeln mit Ergebnissen.

---

**Hinweis:** Bonus-Punkte werden in `rankings.bonusPoints` gespeichert und in `rankings.totalPoints` addiert.

---

## Archive API

Archive-Einträge speichern Sieger vergangener Championships unabhängig von aktiven Championships.

### **GET** `/archive`

Liest alle Archive-Einträge für authentifizierte User.

**Response (JSON):**
```json
[
  {
    "id": "archive-uuid",
    "championshipName": "WM Tipps 2026",
    "year": 2026,
    "firstPlaceUserId": 1,
    "firstPlaceManualName": null,
    "firstPlaceDisplayName": "Anna",
    "firstPlacePoints": 22541,
    "secondPlaceUserId": null,
    "secondPlaceManualName": "Gastspieler",
    "secondPlaceDisplayName": "Gastspieler",
    "secondPlacePoints": 18698,
    "thirdPlaceUserId": 2,
    "thirdPlaceManualName": null,
    "thirdPlaceDisplayName": "Ben",
    "thirdPlacePoints": 12256,
    "createdAt": "2026-05-13T10:00:00.000Z",
    "updatedAt": "2026-05-13T10:00:00.000Z"
  }
]
```

---

### **GET** `/archive/:id`

Liest einen einzelnen Archive-Eintrag für authentifizierte User.

---

### **POST** `/archive`

Erstellt einen Archive-Eintrag. Nur Admins und Superadmins.

**Request Body:**
```json
{
  "championshipName": "WM Tipps 2026",
  "year": 2026,
  "firstPlace": { "userId": 1, "points": 22541 },
  "secondPlace": { "manualName": "Gastspieler", "points": 18698 },
  "thirdPlace": { "userId": 2, "points": 12256 }
}
```

**Regeln:**
- Pro Platz ist genau eine Quelle erlaubt: `userId` oder `manualName`.
- Platz 1, 2 und 3 müssen eindeutig sein.
- Manuelle Gewinner werden nicht als User angelegt.
- `*DisplayName` wird als historischer Snapshot gespeichert.
- `points` speichert die erreichte Punktzahl des jeweiligen Platzes und muss >= 0 sein.

---

### **PUT** `/archive/:id`

Aktualisiert einen Archive-Eintrag vollständig. Nur Admins und Superadmins.

---

### **DELETE** `/archive/:id`

Löscht einen Archive-Eintrag. Nur Admins und Superadmins.

---

### **GET** `/users/archive-options`

Liefert registrierte User für die Archive-Siegerauswahl. Nur Admins und Superadmins.

**Response (JSON):**
```json
[
  {
    "id": 1,
    "username": "Anna",
    "image": "anna.png"
  }
]
```
