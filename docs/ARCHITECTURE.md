# Architecture — Más Bosque Manu

Three client apps and one API. The API is the only part that talks to the database; the
clients only call the API over HTTP. For the field test everything runs on the park's
local Wi-Fi: the API and MySQL/MariaDB on a laptop, the apps on Android phones and a
browser.

## 1. Overview

```mermaid
flowchart LR
    subgraph Phones["Android phones"]
        V["Visitante<br/>Expo · V01–V14"]
        R["Rescatista<br/>Expo · R01–R09"]
    end
    A["Administrador<br/>Vite · A01–A09"]
    subgraph Laptop["Laptop on the park Wi-Fi"]
        API["API · Express<br/>:4000"]
        DB[("MySQL / MariaDB<br/>XAMPP")]
    end
    V -- "public: SOS, status, content pack" --> API
    R -- "token: inbox, accept, status" --> API
    A -- "token (admin): everything" --> API
    API --> DB
```

| Part | Talks to | Stores locally |
|---|---|---|
| Visitante | Public API endpoints, no account | SOS outbox, offline content pack, server address (AsyncStorage) |
| Rescatista | Staff endpoints with a session token | Token (secure keystore), unconfirmed changes, server address |
| Administrador | Staff and admin endpoints with a session token | Token (browser storage) |
| API | MySQL/MariaDB | — |

The clients refresh by polling while they are open: rescuer inbox every 5 s, admin
pages every 8 s, the visitor's request status every 6 s and server reachability every
10 s.

## 2. API

```mermaid
flowchart TB
    ROUTES["src/routes<br/>HTTP, validation (zod), auth middleware"]
    SERVICES["src/services<br/>incidents, auth, content pack, settings, audit"]
    DOMAIN["src/domain<br/>incident lifecycle and permissions"]
    DB["src/db<br/>pool, transactions, migrations, seed"]
    ROUTES --> SERVICES --> DOMAIN
    SERVICES --> DB
```

- Node.js runs the TypeScript files directly (type stripping), so there is no build
  step. `tsc --noEmit` checks the types.
- Every query is parameterized. Operations that touch several tables run in one
  transaction.
- Errors have a stable `code` for the apps and a Spanish `message` for the screen. A
  database that cannot be reached returns `503 DATABASE_UNAVAILABLE`.

| Endpoint | Who | Purpose |
|---|---|---|
| `GET /api/v1/health` | anyone | `api: ok` always; `database: ok/error` tells whether the database answers |
| `GET /api/v1/public/content-pack` | visitor | Published trails, places, signs, kits and tips, with a version hash and its publication date; includes the paths layer |
| `GET /api/v1/public/content-pack/version` | visitor | Only the version and its publication date: what the phone polls to detect an update |
| `GET /api/v1/public/geo` | rescuer, admin | Forest boundary and paths (GeoJSON from OpenStreetMap, with attribution and license) |
| `POST /api/v1/public/sos` | visitor | Store an SOS (idempotent by client id) |
| `GET /api/v1/public/sos/:clientRequestId` | visitor | Status of the visitor's own request; needs its private secret |
| `POST /api/v1/auth/login` · `GET /me` · `POST /logout` | staff | Sessions |
| `GET /api/v1/incidents` · `GET /incidents/:folio` | staff | List and detail, filtered by role and visibility |
| `POST /incidents/:folio/accept` | rescuer | Take an unassigned incident |
| `POST /incidents/:folio/transition` | staff | Next step of the lifecycle |
| `POST /incidents` · `POST /incidents/:folio/assign` | admin | Phone/radio report · assign to a rescuer |
| `/api/v1/admin/*` | admin | Dashboard, reports and CSV, staff, teams, catalog (add, edit, delete, publish drafts), content, settings, audit |

## 3. Data model

```mermaid
erDiagram
    teams ||--o{ staff : "has"
    staff ||--o{ staff_sessions : "signs in with"
    staff ||--o{ incidents : "assigned"
    teams ||--o{ incidents : "assigned team"
    incidents ||--o{ incident_events : "history"
    staff ||--o{ incident_events : "actor"
    trails ||--o{ points_of_interest : "contains"
    points_of_interest ||--o| kits : "kit details"
    trails ||--o{ incidents : "reference"
    points_of_interest ||--o{ incidents : "reference"
    staff ||--o{ audit_log : "actor"
```

| Table | Notes |
|---|---|
| `incidents` | `folio` and `client_request_id` are unique. Visitor requests keep the SHA-256 of their private secret, the phone's original time (`reported_at`), the server time (`received_at`), and the GPS fix with accuracy and capture time when available. |
| `incident_events` | Append-only history: type, from/to status, actor, note, time. `client_action_id` is unique, so a retried action is never recorded twice. |
| `staff`, `staff_sessions` | Passwords hashed with scrypt; only the SHA-256 of each session token is stored. |
| `trails`, `points_of_interest`, `kits` | `borrador` / `publicado` / `retirado`. A record that incidents mention can only be retired, so they keep their references; one that no incident mentions can be deleted. Point kinds: kit, auxilio (aid point), riesgo (risk zone), acceso, mirador, referencia (geographic reference), otro and, in the signs layer, senal. `latitude`/`longitude` (WGS 84, both or none) are entered only for positions checked in the field; `map_x`/`map_y` are positions on the illustrative plan (0–1), not coordinates. |
| `safety_contents` | Tips for V13; only `publicado` reaches the visitor. |
| `content_releases` | One row per version of the visitor download: the version hash, when it was published and by whom. It gives the phones a real "last updated" date. |
| `app_settings` | Session length, rescuer visibility and default SOS priority. |
| `audit_log` | Sign-ins, staff, catalog, content and settings changes, exports. |

Migrations are numbered SQL files in `apps/api/db/migrations/` (`001_initial_schema`,
`002_geo_coordinates`, `003_map_updates`), recorded in `schema_migrations`. The seed is generated by `src/db/seed.ts`: every row has a stable
key and a no-op `ON DUPLICATE KEY UPDATE`, so it can run any number of times without
overwriting data captured by the team.

## 4. Incident lifecycle

```mermaid
stateDiagram-v2
    [*] --> nueva: SOS stored by the API
    nueva --> recibido: rescuer accepts / admin assigns
    recibido --> despachado: on the way
    despachado --> en_sitio
    en_sitio --> evacuado
    en_sitio --> cerrado: attended on site
    evacuado --> cerrado
    nueva --> cerrado: admin only (false alarm, duplicate, no contact)
    recibido --> cerrado: admin only
    despachado --> cerrado: admin only
```

The labels follow the Stage 2 response cycle (Recibido, Despachado, En sitio, Evacuado,
Cerrado). Rules enforced by the API (`src/domain/incidents.ts`):

- Only the assigned rescuer can move an incident forward; only an admin can assign.
- Every transition request carries the status the client expects to change from. If the
  incident changed meanwhile, the server answers `409 STATUS_CHANGED`.
- **Accepting** locks the incident row (`SELECT … FOR UPDATE`). When two rescuers accept
  at once, the second waits, then gets `409 ALREADY_ASSIGNED` with the name of who took
  it.
- Every action carries a client-generated id. If a response is lost and the client
  retries, the server finds the recorded action and returns the current state instead
  of recording it again.

What a rescuer can read depends on the `rescuer_visibility` setting: unassigned
incidents and their own (`propios`), plus their team's (`equipo`, default), or all
(`todos`). Location data is only returned with an incident the account can read.

## 5. Visitor app

```mermaid
flowchart TB
    SCR["src/screens<br/>V01–V14"]
    CTX["src/context/app-state.tsx<br/>reachability · outbox · content · location"]
    SVC["src/services<br/>sos-outbox · content-pack · location · server · storage"]
    STORE[("AsyncStorage")]
    API["API"]
    SCR --> CTX --> SVC
    SVC --> STORE
    SVC --> API
```

The three rows of V08 match three verifiable facts:

| Row | Becomes true when |
|---|---|
| Guardada en este dispositivo | The request was written to AsyncStorage |
| Recibida por el servidor | The API answered with a folio |
| Aceptada por un rescatista | The status read from the API shows `recibido` or later |

A timeout leaves the request **sin confirmar** (it may or may not have arrived) and it
is retried with the same id.

Location uses foreground permission only (`expo-location`). The SOS never waits for the
GPS: it is saved with the best position available (a fresh fix, or the last known one
with its age), and a fix that arrives before delivery is attached to it. Without a fix,
the visitor can pick a reference from the downloaded catalog.

Status lookups need the request's private secret, generated on the phone with the
request. The folio alone does not give access to anything.

## 6. Rescuer app and admin panel

Both sign in with e-mail and password (`/auth/login`, `app: rescatista | admin`); the
API refuses accounts of the other role. The rescuer token lives in the phone's secure
keystore and is checked with `/auth/me` when the app opens. A `401` from any request
(expired session, disabled account) returns to the sign-in screen with the reason.

Rescuer changes the server did not confirm (no connection, timeout, 5xx) are stored on
the phone with their action id and listed in R08. They are retried on demand and
whenever the server answers again; the incident keeps showing its last confirmed
status meanwhile. A "no" from the server (already taken, status changed) is shown and
discarded.

## 7. SOS delivery and future transports

```mermaid
flowchart LR
    UI["V06 · Enviar alerta"] --> OUT["SosOutbox<br/>saved first, same id"]
    OUT --> T{{"Transport"}}
    T -->|"implemented"| HTTP["HTTP over the local network<br/>POST /public/sos"]
    T -.->|"future, needs hardware"| BLE["BLE → portable radio device"]
    BLE -.-> RADIO["LoRa link<br/>(LoRaWAN, mesh or point-to-point)"]
    RADIO -.-> GW["Gateway / receiver<br/>on the local network"]
    GW -.-> ADP["Adapter on the server<br/>decode · deduplicate"]
    HTTP --> API["API<br/>createVisitorIncident"]
    ADP -.-> API
```

Only the HTTP path exists. Everything drawn with dashed lines is a plan; the repository
has no BLE, LoRa, gateway or decoder code, and the apps never claim otherwise.

### 7.1 Stages of an SOS and where each one lives

| Stage | Code | Depends on the transport? |
|---|---|---|
| Creation | `createRecord()` in `apps/visitor/src/services/sos-outbox.ts`: request id, private secret, phone time | No |
| Local persistence | `SosOutbox.add()` writes to a `KeyValueStore` (AsyncStorage) **before** any network attempt | No |
| Serialization | `toPayload()` builds a plain object; each transport encodes it (HTTP sends JSON) | The encoding does |
| Transmission | `Transport.send(payload)` | Yes |
| Confirmation | `send()` resolves only with a `ServerReport` produced by the API (it carries the folio) | Contract below |
| Server persistence | `createVisitorIncident()` in `apps/api/src/services/incidents.ts`; `client_request_id` is unique, so a repeated request returns the stored incident | No: the HTTP route is a thin adapter |
| Display | `context/app-state.tsx` and screens V06–V09 read `delivery` and `report` | No |
| Incident updates | Visitor: `Transport.status()`. Rescuers and admin: API endpoints with action ids (ADR-012) | Visitor: yes |

### 7.2 Contract for any new transport

1. `send()` must **throw** a `TransportError` unless it holds an answer the API produced
   after committing the incident. `unreachable` and `server` keep the request
   *pendiente*; `timeout` marks it *sin confirmar* (it may have arrived); `rejected`
   means the same data will never be accepted.
2. The request id travels unchanged. The same SOS may arrive twice, even by two paths
   (Wi-Fi and radio); the unique id makes the second arrival return the same folio.
3. Intermediate acknowledgements (the phone handed the message to a device over BLE, a
   gateway heard a radio frame) are progress, **not delivery**. If they are shown, they
   need their own state (for example "entregada al dispositivo"), never *recibida*. That
   state does not exist today because there is no intermediary.
4. On the server, a new adapter (webhook, MQTT consumer or serial bridge) decodes the
   message and calls the same `createVisitorIncident()`. Validation, idempotency, the
   folio and the audit trail stay in one place.
5. The private secret must not travel in clear over a radio link. Status queries over
   radio would need a device key or a derived token, decided with the hardware.

### 7.3 Size limits

The JSON the app sends today measures **262 bytes** without location, **376** with GPS,
**464** with GPS and a reference point, and **562** with a 100-character description
(measured with `toPayload()`). Radio links carry much less per message: from about ten
to about two hundred bytes, depending on the technology, the regional plan (Mexico uses
the 902–928 MHz band) and the data rate. A radio transport would need a compact binary
encoding. As a sizing exercise only (not implemented): request id 16 bytes, time
4 bytes, latitude and longitude 4 bytes each (degrees × 10⁷), accuracy 1 byte and a
reference code 2 bytes add up to about 31 bytes, without description or secret, plus
whatever integrity check the link provides.

### 7.4 Options to evaluate once the hardware is chosen

| | LoRaWAN | LoRa mesh (for example Meshtastic) | LoRa point-to-point |
|---|---|---|---|
| Infrastructure | Gateways and a LoRaWAN network server (it can run on the local server, for example ChirpStack) | Nodes relay messages; one node connects to the server | A receiver attached to the server |
| Link security | Defined by the standard (session keys, message integrity) | Channel key shared by the nodes | Has to be designed |
| Getting the folio back | Downlinks, limited by duty cycle and timing | Reply through the mesh | Has to be designed |
| What we would write | Uplink consumer → decoder → `createVisitorIncident()` | Bridge → decoder → `createVisitorIncident()` | Firmware, bridge, decoder |

The phone side is the same for all three: a BLE link to the portable device. BLE needs
a native module that Expo Go does not include, so it requires a standalone or
development build (the local APK build in the README already covers that step).

### 7.5 What the team needs before writing radio code

1. The device models (portable unit, gateway or receiver) and their firmware.
2. The technology among the three above and its regional parameters.
3. The binary message format and how the device authenticates its messages.
4. How the confirmation with the folio reaches the phone, and what the phone shows meanwhile.
5. Field tests: coverage of the trails, airtime limits, battery use, and the time from
   button press to folio.

## 8. Offline content

`GET /public/content-pack` returns the published catalog and tips with a version hash of
their content. V14 downloads it, writes it to AsyncStorage, reads it back to verify it,
and only then reports success; a failed download never replaces the saved copy. The
pack also carries the paths layer (see Maps below), so the map works without a
connection once the pack is stored.

Updates from the panel (ADR-023):

1. The admin adds, edits, publishes, retires or deletes trails, places and signs. After
   each change the API rebuilds the pack; if its hash changed, `content_releases` records
   the new version with the time and the author.
2. While the visitor app is open and reaches the server, it asks
   `/public/content-pack/version` every ~20 s (with the reachability check). A different
   version starts a background download through the same verified save.
3. The app compares the old and new copies (`services/pack-changes.ts`): new, edited and
   removed records, risk zones first. It keeps that list on the phone and shows
   *Mapa actualizado* on Home and on the map until the visitor dismisses it; updates
   that arrive before that are merged into the same notice.
4. Home and the map show when the park published the information the phone has. With no
   server in reach nothing changes: the saved copy keeps working.
5. The rescuer app does the same with the same pack (without the paths layer and the
   tips, which it does not need): it checks the version with each reachability check
   (~15 s), keeps the references in AsyncStorage, draws them under the incident pins on
   the Mapa tab and on R04, and shows *Mapa actualizado* in the inbox and on the map.
   Both apps share `pack-changes.ts` (a test keeps the two copies identical).

Point data never needs a new APK. An app that meets a kind it does not know shows it as
"Lugar".

### Maps

```mermaid
flowchart LR
    OSM["OpenStreetMap<br/>(Overpass API)"] -- "npm run geo:import" --> FILE["db/geo/<br/>la-primavera.geojson"]
    FILE --> API["API<br/>/public/geo · content pack"]
    DBC[("trails · points<br/>latitude/longitude")] --> API
    API --> APPS["Leaflet in the three apps"]
    PROTO["Protomaps daily build<br/>(OpenStreetMap data)"] -- "npm run geo:basemap" --> PMT["assets/map/<br/>la-primavera.pmtiles"]
    PMT -- "packed in the APK" --> APPS
    TILES["tile.openstreetmap.org"] -. "online fallback: Expo Go, web, panel" .-> APPS
```

- **Library:** Leaflet in all three apps. The admin panel imports it as a package (loaded
  only on pages with a map). The phone apps show a local HTML page with Leaflet's JS and
  CSS embedded (`leaflet-assets.ts`) inside `react-native-webview`, which works in Expo
  Go; the web build of those apps uses an iframe with the same page. React Native sends
  data with `injectJavaScript`; the page answers with `postMessage` (ready, which base
  map it shows, selected pin).
- **Offline base map (APKs):** a PMTiles extract of the Protomaps basemap (vector tiles
  of OpenStreetMap data, zoom 0–15) for the forest plus ~6 km, 5.3 MB, in each phone
  app's `assets/map/`. A config plugin copies it into the APK's assets at prebuild. The
  map page is loaded with the base URL `file:///android_asset/` and
  `allowFileAccessFromFileURLs` (file access to the phone stays off). In Android's WebView
  `fetch()` cannot read `file://` URLs and the asset loader ignores the end of a `Range`
  header (it answers 200 with everything from the start offset), so the page reads the
  whole archive once with `XMLHttpRequest` (~0.1 s on the emulator) and serves every
  PMTiles read from memory. `protomaps-leaflet` draws the tiles on canvas inside Leaflet
  with the `light` style, Spanish labels in the system font, and two extra rules for
  tracks and paths. Where the archive cannot be read (Expo Go, web build) the page uses
  the online OpenStreetMap tiles.
- **Paths layer:** a GeoJSON file extracted from OpenStreetMap: the protected-area
  boundary (relation 7785643) and the paths and tracks mostly inside it, simplified to
  ~3 m. Its metadata carries source, attribution, license (ODbL 1.0) and the data date.
  The API serves it as a file; it is not stored in the database.
- **Points:** trails, places and signs have optional coordinates in the database,
  entered from the panel. The API accepts both or none, and only near the forest.
  Incidents expose the coordinates of their reference, so rescuers and the panel can
  draw it next to the visitor's GPS fix.
- **Offline:** the APKs need no network for any map layer. In Expo Go, the web build and
  the admin panel the base map tiles come from the OpenStreetMap servers and need
  internet; the paths, points and GPS position are still drawn from local data, and the
  apps say when the base map could not load.
- **Distances:** the visitor app computes straight-line (haversine) distances from its
  GPS fix to points with coordinates. It is not route guidance.
- **Fallback:** the visitor app shows the illustrative plan from the Stage 2 design
  (positions 0–1, no distances) for copies saved before the maps existed; the rescuer
  app shows it when it has neither a base map nor the paths layer. Without a saved copy,
  the visitor APK shows the bundled base map with the visitor's position.

## 9. Security

| In place | Not yet |
|---|---|
| scrypt password hashes; random 256-bit session tokens stored as SHA-256 | HTTPS (the field test uses plain HTTP on a closed Wi-Fi) |
| Role and assignment checks on every request; disabled accounts lose access at once | Per-device registration for visitors |
| Visitor status protected by a per-request secret | Distributed rate limiting (the current one is in memory and resets when the API restarts) |
| Rate limits on SOS creation (30 per minute per address) and failed sign-ins (10 per 10 minutes) | Scheduled backups and a retention policy (backups are manual: `npm run db:backup`) |
| Strict SQL mode, parameterized queries, input validation, 100 KB body limit | Encryption of a *pending* SOS on the phone (it holds the GPS position until the folio arrives) |
| Audit log of administrative actions | Alerting and monitoring |
| Browser access (CORS) limited to pages served from the local network by default (`CORS_ORIGINS=private`) | A database user with limited privileges instead of XAMPP's `root` |
| `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, no `X-Powered-By` | |
| The phone erases the GPS position from its stored copy once the server confirms the folio | |
| Android auto-backup disabled in standalone builds, so app data is not copied to the cloud | |

Plain HTTP on a local network means anyone on the same Wi-Fi can read the traffic,
including staff tokens. For the field test the network must be closed (WPA2/WPA3 with a
password the team controls) and the firewall rule must apply only to the *Private*
profile. Backups contain locations and password hashes and stay on the server.

## 10. Dependencies

| Package | Part | Used for |
|---|---|---|
| `express`, `mysql2`, `zod` | api | HTTP server, MySQL/MariaDB driver, input validation |
| `expo-location` | visitor | Foreground GPS |
| `expo-crypto` | visitor, rescuer | Request and action ids, private secrets |
| `@react-native-async-storage/async-storage` | visitor, rescuer | Outbox, content pack, pending changes |
| `expo-secure-store` | rescuer | Session token |
| `react-native-svg` | visitor, rescuer | Plan drawings and the icon set (ADR-024) |
| `expo-font`, `expo-splash-screen` | visitor, rescuer | Load the bundled Geologica font before the splash screen hides |
| `expo-image` | visitor, rescuer | The park logo |
| `react-native-webview` | visitor, rescuer | Hosts the Leaflet map page (included in Expo Go) |
| `leaflet` | admin (runtime); visitor, rescuer (dev, embedded by `npm run map:assets`) | Maps (BSD-2) |
| `react-router-dom` | admin | Routes |

`@expo/vector-icons` (phone apps) and `lucide-react` (panel) are still listed in their
`package.json` files, but nothing imports them since the icon set was redrawn (ADR-024).

No package was added for the standalone Android build: `plugins/with-cleartext-http.js`
in each phone app is a local config plugin that uses `expo/config-plugins`, already part
of `expo`.

## 11. Running on a local network without internet

The essential functions run on the park's own network: phones and laptops reach the API
at the server's private address, the API reaches MySQL/MariaDB on the same machine, and
no request needs to leave that network. "Without internet" is not "without network":
when a phone cannot reach the server at all, the SOS waits in the outbox (section 7).

### 11.1 External services at run time

| Component | Uses the internet at run time? | Without internet |
|---|---|---|
| API (Express) | No | Works |
| MySQL/MariaDB | No | Works |
| Admin panel | Only for base-map tiles (`tile.openstreetmap.org`) | Works. Maps show the paths and points over a plain background with a notice. In a headless browser with every public hostname unresolvable, tiles were the only external requests |
| Visitor and rescuer, standalone APK | No: the base map is packed in the APK | Works, base map included. On the Android emulator in airplane mode with the API stopped, a fresh install showed the base map and the GPS position. Earlier, with public DNS disabled and all traffic captured, the only connections opened went to the API (the only external name then looked up was `tile.openstreetmap.org`, which the APKs no longer use) |
| Visitor and rescuer in Expo Go | The app code comes from Metro on the laptop (local network). Expo CLI contacts Expo's servers when it starts, unless started with `--offline` | Start with `npm run start:offline` |
| GPS | No (satellites) | Works; the first fix can take longer without assisted data |
| Fonts and icons | Bundled with each app | Works |

Internet is needed only to install: npm packages, Gradle and the Android SDK for an APK,
Expo Go from the Play Store, `npm run geo:import` (Overpass API) and
`npm run geo:basemap` (Protomaps daily build).

### 11.2 Finding the server

- **Phones:** address saved in the app → `EXPO_PUBLIC_API_URL` at build time → the
  laptop running Metro (Expo Go) → `http://10.0.2.2:4000` (emulator). A standalone APK
  has no Metro, so on a physical phone the address is set once in the app (visitor:
  the amber strip → *Servidor del parque*; rescuer: sign-in screen or *Perfil*) and kept.
- **Admin panel:** the host that serves the panel, port 4000, or `VITE_API_URL`.
- No DNS name or public address is involved. A DHCP reservation for the server keeps
  its address stable; if it changes, the phones need the new address.
- **Without a shared network** (a venue network that isolates devices), a phone with USB
  debugging can reach the API through the cable: `adb reverse tcp:4000 tcp:4000` and the
  server `http://127.0.0.1:4000`. Nothing changes in the apps or the API; it was checked
  on the emulator (no connection without the forwarding, a working one with it).
- `npm run preflight` reports the addresses, the Windows network profile and whether the
  firewall rules let ports 4000 and 5173 in; `scripts/start-local.ps1` starts the API and
  the panel once and prints the address for the phones.

### 11.3 Failures and recovery

| Event | What happens | Recovery |
|---|---|---|
| MySQL/MariaDB stops | The API keeps answering; `/health` reports `database: error`; a new SOS gets 503 and stays pending on the phone | Start MySQL. The API reconnects on the next query without a restart |
| The API stops | Phones report no connection; a new SOS stays pending | Start the API; phones retry on the next reachability check (every 10 s while open) |
| Response lost after the server stored the SOS | The phone shows *sin confirmar* | The retry returns the same folio |
| Windows restarts or the laptop loses power | Everything stops; committed rows survive (InnoDB) | Start MySQL, then `scripts/start-local.ps1` (or the API and `npm run preflight`) |
| Router off | Phones lose the server; pending SOS stay on the phone | They are sent when the network is back and the app is open |
| Server address changes | Phones keep calling the old address | DHCP reservation; otherwise update the address in the apps |
| App closed with a pending SOS | Kept in AsyncStorage | Sent when the app opens again with the server in reach (no background retries) |

Backups: `npm run db:backup` writes a SQL dump to `apps/api/backups/`;
`npm run db:restore -- <file> --yes` loads one, after backing up the target first, and
only into databases named `mas_bosque_manu…`.
