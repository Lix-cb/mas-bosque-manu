# Architecture decisions — Más Bosque Manu

Decisions we made while building the screens and navigation (ADR-001 to ADR-008) and
then the backend and the functional apps (ADR-009 onwards).

| # | Decision |
|---|---|
| [ADR-001](#adr-001--three-apps-in-one-repository) | Three apps in one repository |
| [ADR-002](#adr-002--expo-router-for-mobile-navigation) | Expo Router for mobile navigation |
| [ADR-003](#adr-003--folder-structure) | Folder structure |
| [ADR-004](#adr-004--vite-and-react-router-for-the-admin-panel) | Vite and React Router for the admin panel |
| [ADR-005](#adr-005--sample-data-instead-of-storage) | Sample data instead of storage *(replaced by ADR-009)* |
| [ADR-006](#adr-006--system-font-instead-of-inter) | System font instead of Inter *(replaced by ADR-024)* |
| [ADR-007](#adr-007--a-menu-to-see-every-screen-state) | A menu to see every screen state |
| [ADR-008](#adr-008--tabs-without-a-figma-frame) | Tabs without a Figma frame |
| [ADR-009](#adr-009--express-api-with-mysqlmariadb-on-xampp) | Express API with MySQL/MariaDB on XAMPP |
| [ADR-010](#adr-010--node-runs-the-api-typescript-directly) | Node runs the API TypeScript directly |
| [ADR-011](#adr-011--opaque-session-tokens) | Opaque session tokens |
| [ADR-012](#adr-012--idempotency-keys-for-sos-requests-and-staff-actions) | Idempotency keys for SOS requests and staff actions |
| [ADR-013](#adr-013--sos-outbox-on-the-phone) | SOS outbox on the phone |
| [ADR-014](#adr-014--polling-while-the-apps-are-open) | Polling while the apps are open |
| [ADR-015](#adr-015--downloadable-content-pack) | Downloadable content pack |
| [ADR-016](#adr-016--lifecycle-names-from-the-design) | Lifecycle names from the design |
| [ADR-017](#adr-017--leaflet-and-openstreetmap-for-maps) | Leaflet and OpenStreetMap for maps |
| [ADR-018](#adr-018--local-first-operation-no-internet-at-run-time) | Local-first operation, no internet at run time |
| [ADR-019](#adr-019--standalone-android-builds-made-locally) | Standalone Android builds made locally |
| [ADR-020](#adr-020--browser-access-limited-to-the-local-network) | Browser access limited to the local network |
| [ADR-021](#adr-021--release-candidate-protected-by-checks-not-by-a-freeze) | Release candidate protected by checks, not by a freeze |
| [ADR-022](#adr-022--offline-base-map-bundled-in-the-apk) | Offline base map bundled in the APK |
| [ADR-023](#adr-023--map-updates-travel-as-data-near-real-time-by-polling) | Map updates travel as data, near real time by polling |
| [ADR-024](#adr-024--visual-identity-caldera) | Visual identity: Caldera |

---

### ADR-001 · Three apps in one repository

Visitors, rescuers and administrators use different devices and see different screens,
so each role has its own app: two Expo apps (`apps/visitor`, `apps/rescuer`) and one
web app (`apps/admin`). They share one repository but each has its own `package.json`
and runs on its own. We did not add monorepo tools (Turborepo, Nx, workspaces) because
there is no shared code that needs them yet.

### ADR-002 · Expo Router for mobile navigation

**Options:** Expo Router or React Navigation configured by hand.

**We chose Expo Router** because:

- The navigation is the folder `src/app/`. Each file is a route, so the structure of
  the code matches the navigation map from Stage 2 and is easy to follow.
- Routes are typed: linking to a screen that does not exist is a compile error.
- It runs on top of React Navigation, so we still get native stacks and bottom tabs.
- It is Expo's default for new projects and works with Expo Go.

With React Navigation by hand we would have to declare every screen in a navigator
again, and the links would not be type-checked.

**Consequence:** every file inside `src/app/` becomes a route, so screen components live
in `src/screens/` (ADR-003).

### ADR-003 · Folder structure

We used the folders from class, adapted to Expo Router:

| Folder | Contents |
|---|---|
| `src/app/` | Navigation: `_layout.tsx` files and one small file per route (works as `/navigation`) |
| `src/screens/` | Screen components grouped by feature (`sos/`, `map/`, `incident/`…) |
| `src/components/` | Reusable components |
| `src/constants/` | Colors, spacing, font sizes and labels |
| `src/services/` | API calls and storage on the phone (added with the backend) |
| `src/data/` | Copy built from data, such as the V08 status texts (visitor) |
| `src/types/` | TypeScript types |
| `src/context/` | Shared app state (`app-state.tsx`) |
| `src/hooks/` | `useAppState()` and data hooks |

A route file only points to its screen:

```tsx
// V08 · Emergency status
export { default } from '@/screens/sos/emergency-status-screen';
```

Route paths are in Spanish because they are the app's URLs (`/sos/estado`); screen files
have descriptive English names.

### ADR-004 · Vite and React Router for the admin panel

The admin panel was designed for desktop (sidebar, tables, charts), so it is a web app
built with React and Vite. React Router handles the routes and the shared layout
(sidebar + top bar) in `src/navigation/app-routes.tsx`.

### ADR-005 · Sample data instead of storage

*Replaced by ADR-009.* In the screens-only stage each app kept sample data in
`src/data/` and one React Context switched between screen versions. The sample data was
removed when the apps were connected to the API; the names it used (Sendero La Mesa,
Señal M-03, MBM-0248…) now come from the database seed.

### ADR-006 · System font instead of Inter

*Replaced by ADR-024.* The design uses Inter. To avoid bundling a font file, the apps use the system font
(`sans-serif` on Android, `System` on iOS) with the same sizes and weights as the
design. Inter can be added later with `expo-font`.

### ADR-007 · A menu to see every screen state

Many screens have several designed versions (no GPS, no connection, empty list, error…).
To show them without editing code:

- **Visitor:** tapping the amber "Prototipo académico" strip, which is already in the
  design, opens a menu of states.
- **Rescuer:** the options are in the *Perfil* tab.
- **Admin:** the options are in *Configuración*.

This way we did not add new buttons to the designed screens.

**Update (functional apps):** the alternative states now come from real conditions (no
permission, GPS off, no server, empty inbox…), so the state switches were removed. The
same three places now hold real settings: the visitor strip reads "Prueba local · No
contacta al 911" and opens the server address, connection test and saved data; the
rescuer *Perfil* tab holds availability, server and sign-out; admin *Configuración*
holds the settings stored in the database.

### ADR-008 · Tabs without a Figma frame

The rescuer bottom bar in our design has four tabs (Alertas, Mapa, Casos, Perfil), but
we only designed screens for the first two. We built *Casos* (a search over the sample
incidents) and *Perfil* (profile and the state menu from ADR-007) with the same style,
so no tab is empty.

### ADR-009 · Express API with MySQL/MariaDB on XAMPP

**Options:** a hosted backend (Firebase, Supabase), or our own API on the laptop.

**We chose our own API** (`apps/api`, Node.js + Express + `mysql2`) with the
MySQL/MariaDB that comes with XAMPP:

- The field test runs on a local Wi-Fi with no internet, so a hosted service is not
  reachable from the forest.
- Every teammate already has XAMPP and can inspect the data in phpMyAdmin.
- The SQL is plain MySQL 8 / MariaDB 10.4, so moving to another server later is easy.

The three apps use the same API and none of them connects to the database.

### ADR-010 · Node runs the API TypeScript directly

Node 22.18+ strips TypeScript types when it loads a `.ts` file, so the API has no build
step and no `ts-node`/`tsx`: `npm run dev` is `node --watch src/server.ts`. We only use
syntax that can be erased (no enums or namespaces) and check types with `tsc --noEmit`.
Fewer moving parts on Windows laptops.

### ADR-011 · Opaque session tokens

Staff sign in with e-mail and password; the API answers with a random 256-bit token and
stores only its SHA-256. Every request checks the token, its expiry, the account role
and whether the account is still active, so disabling an account works at once. We did
not use JWT because we want that immediate revocation, and we did not use cookies
because the mobile apps and the panel call the API from other origins. Passwords use
scrypt from Node's standard library (no native modules to compile).

### ADR-012 · Idempotency keys for SOS requests and staff actions

On a weak network a request can arrive while its response is lost. The visitor app
creates a UUID for each SOS and the rescuer and admin apps create one for each action;
the database stores them in unique columns. A retry finds the stored record and gets
the same answer, so an SOS is never duplicated and a status change is never recorded
twice. State changes also carry the status the client expects, and accepting an
incident locks its row so only one rescuer can get it.

### ADR-013 · SOS outbox on the phone

The SOS is written to AsyncStorage before any network attempt and keeps its id and
original time until the server confirms it. The app retries when it opens, when the
server answers again and when the visitor taps *Reintentar*. It does not run in the
background, and the screens say so. Delivery goes through a small `Transport`
interface, so a radio path (BLE to a LoRa device, whichever LoRa variant the hardware
uses) can be added later without touching the screens (see `docs/ARCHITECTURE.md`,
section 7). Once the server confirms the folio, the stored copy drops the GPS position.

### ADR-014 · Polling while the apps are open

Rescuers, the admin panel and the visitor's status screen ask the API every few seconds
while they are open. For a handful of devices on a local network this is simple and
reliable, needs no extra server and keeps working after a reconnection. WebSockets or
push notifications can replace it when the system has more users.

### ADR-015 · Downloadable content pack

Trails, places, signs, kits and tips are published from the admin panel and downloaded
by the visitor app as one JSON document with a version hash. The app stores it, reads it
back to verify it, and replaces the saved copy only when a download completes. Drafts
never leave the API.

### ADR-016 · Lifecycle names from the design

The design's response cycle is Recibido → Despachado → En sitio → Evacuado → Cerrado,
with "Nueva" for the inbox. With a real server, "received by the server" is the moment
the incident is created (Nueva), so **Recibido** means a rescuer accepted it and
**Despachado** means the rescuer is on the way. We kept the design's labels and codes
and explain the meaning in the actions and in the visitor's status screen ("Aceptada
por un rescatista", "Rescatista en camino").

### ADR-017 · Leaflet and OpenStreetMap for maps

The association needs maps that cost nothing, need no account or API key, and use open
data and open source. **Leaflet** (BSD-2) with **OpenStreetMap** tiles meets that in the
web panel and, through a WebView, in the phone apps without leaving Expo Go. The forest's
paths are an OpenStreetMap extract (ODbL) stored in the repository with its attribution,
so they show offline. Kits, signs and trails get coordinates only when the admin enters
positions checked in the field.

Rejected: **Google Maps** (API key, billing account, proprietary terms);
**react-native-maps / MapLibre Native** (need a development build, outside Expo Go);
**copying Trailforks routes** (their data is available only through an approved API, under
its own terms). Limits we accept: the public tile servers need internet and forbid bulk
downloads, so an offline base map would need our own tiles (for example Protomaps
PMTiles); the OpenStreetMap paths are not validated by the association and are not
evacuation routes.

### ADR-018 · Local-first operation, no internet at run time

The system is meant to run on a server inside the park, on a private network that may
have no internet access. The API, the database, the admin panel and the phone apps talk
only to each other over that network; no login, font, script, geocoder or cloud service
is fetched while they run. The only remote resource is the base-map tiles, and every map
keeps working without them: Leaflet and its CSS ship with the apps, and the paths, points
and positions come from the local API or from the copy stored on the phone. The
remaining limits are documented in `docs/ARCHITECTURE.md` section 11: the base layer
needs internet, and Expo Go needs Metro on the laptop (started with `--offline`).

### ADR-019 · Standalone Android builds made locally

A demo on a network without internet should not depend on Metro, so the phone apps can
be built as release APKs on the team's laptop with Android Studio's SDK (`npx expo
prebuild` and Gradle). We did not use EAS Build because it uploads the project to a
cloud service and needs an Expo account. Release builds block plain HTTP by default; a
local config plugin (`plugins/with-cleartext-http.js`) allows it, because the API is
reached at a private address without TLS. When the API gets HTTPS, the plugin should be
removed. Android auto-backup is disabled so app data, including a pending SOS, is not
copied to the cloud.

### ADR-020 · Browser access limited to the local network

CORS used to accept any origin. Tokens travel in headers, so that was not an account
risk, but it let any public website opened on the park's network script the API from
a browser. The default is now `CORS_ORIGINS=private`: pages served from localhost or a
private address (10.x, 172.16–31.x, 192.168.x, `*.local`) are allowed, so the panel
still works from any laptop on the network without listing its address. `*` and exact
origins remain available. The phone apps are not browsers and are not affected.

### ADR-021 · Release candidate protected by checks, not by a freeze

Before the December demo the working system is kept as a release candidate while the
screens are still being refined. Instead of freezing the UI code, the behaviour that must
not change is checked automatically: `scripts/verify-all.mjs` runs the type checks, lint,
the API suite (which also runs the phone's SOS queue and the code behind the visitor's
status screens, asserting that nothing looks received or accepted without a server
answer), the admin smoke test and an Android bundle of each app, plus guards that fail
when a screen stops calling the SOS queue, GPS, server check or API, imports sample data,
or loads a remote font, image or script. `npm run preflight` became a read-only
diagnosis of the whole server (dependencies, configuration, MariaDB, migrations, API,
panel, network profile and firewall rules), and `scripts/start-local.ps1` starts the API
and the panel without duplicates and without installing, migrating or resetting
anything. Built APKs are kept outside git with their SHA-256 hashes.

### ADR-022 · Offline base map bundled in the APK

Visitors and rescuers must see where they are in the forest with no internet, no Wi-Fi
and no server. The phone apps now carry a base map: a PMTiles extract of the
**Protomaps basemap** (vector tiles of OpenStreetMap data, ODbL, distributed as a
Produced Work that requires the visible attribution "© OpenStreetMap") covering the
forest plus about 6 km around it, zoom 0 to 15, 5.3 MB. `npm run geo:basemap` builds it
by reading only the needed byte ranges of a Protomaps daily build, checks every tile
against the source, and writes it to both apps; a config plugin copies it into the
APK's assets at prebuild. It is drawn by **protomaps-leaflet** (BSD-3) inside the
existing Leaflet WebView, so the paths, points, GPS position and their React Native
contract stay the same.

The archive is read in one piece. Tested inside the app's WebView: `fetch()` cannot read
`file:///android_asset/` and the asset loader ignores the end of a `Range` header, so
the PMTiles library cannot use its usual partial reads; one `XMLHttpRequest` of the whole
file takes about 0.1 s and every tile is then served from memory. The page needs a
`file://` origin and `allowFileAccessFromFileURLs`; file system access stays off, so
only the APK's own assets are readable, and names from the data are shown as text.

Rejected: **raster tiles** (OpenStreetMap's tile servers forbid bulk downloads, so we
would have to render them ourselves, and they would weigh several times more for the
same zooms); **react-native-maps, MapLibre Native or MapLibre GL JS** (a new native map
stack or a WebGL renderer with font and sprite files, replacing Leaflet for no gain);
**a local tile server or reading byte ranges through the React Native bridge** (more
moving parts than reading 5 MB once). Limits we accept: the extract is a snapshot of
OpenStreetMap that must be regenerated to pick up changes; outside the covered area the
map is blank; Expo Go, the web build and the admin panel keep using the online tiles.

### ADR-023 · Map updates travel as data, near real time by polling

The admin must add, edit and delete trails, places (kits, aid points, risk zones,
accesses, viewpoints, geographic references) and signs from the map, and visitors must
receive those changes before riding, keep them offline, and be told when something
changed. The pieces already there were reused: the catalog with draft, published and
retired states, the content pack with its version hash, and the app's background
version check. What was added:

- **Delete and bulk publish.** A record that no incident mentions can be deleted;
  otherwise only retired, so incident history never loses its reference. *Publicar
  cambios* publishes the drafts the admin confirms in one request.
- **Publication date.** Migration 003 adds `content_releases`: whenever an admin change
  alters the pack hash, the version is recorded with its time and author, and the pack
  carries `publishedAt`. A hash alone cannot say *when*; the time of the first phone
  that asked would be wrong.
- **Notice on the phone.** The app compares the copy it had with the new one and keeps
  the list of new, edited and removed records until the visitor dismisses it. Risk zones
  come first. Updates are still downloaded automatically when the server is in reach:
  a visitor who never taps a button still rides with the latest data. The date of the
  information is shown on Home and on the map.

- **Rescuers see the same points.** The rescuer app downloads the same pack, keeps the
  references offline and draws them under the incident pins, with the same colors as
  the panel and the visitor app, so a rescuer planning an access sees kits, aid points
  and risk zones. It shows the same notice in the inbox and on the map.

Point data needs no new APK; an unknown kind is shown as "Lugar". Each APK changes once,
to learn the new kinds and the notice.

**Real-time notices while connected.** With the app open and the server in reach, the
version check runs about every 20 s, so a change published in the panel reaches the
phone within that time. That is enough for map changes and for risk zones. A separate
channel for urgent text notices ("incendio en la zona norte") would reuse the same
pattern: a small table, a `GET /public/notices` read with the reachability check, and a
banner. Rejected for now: WebSockets or Server-Sent Events (a new dependency and
reconnection logic for a gain of seconds) and push notifications (they need Google's
services and internet; none of that exists inside the park). Nothing reaches a phone
whose app is closed or that is out of the network's reach.

**LoRa / LoRaWAN, later.** It can carry short messages, from about a dozen to about 240
bytes per transmission depending on range and data rate, with limited airtime: enough
for an alert code with a zone ("AVISO 3 · zona norte · evitar La Mesa"), never for
maps or the content pack. Phones have no LoRa radio, so it would reach visitors only
through extra hardware (paired receivers or fixed signs) and a gateway connected to
the server. That is a separate project with field tests and coverage checks; nothing
in the apps pretends to use it.

### ADR-024 · Visual identity: Caldera

On 28 November 2026 the owner compared three visual directions in a separate lab app
(`design-lab/`, which the apps never import) and chose **Caldera**. It takes its colours
from the forest's volcanic ground: jal (pumice) grey, obsidian, lava, sulfur and the
green of the hot springs. The visitor and rescuer apps follow the lab's Caldera screens.
The admin panel keeps the layout and navigation of another lab proposal (dark rail,
light top bar, one full-width alert field, a ruled strip of figures, panels) in
Caldera's colours and type. That layout belongs to the panel only.

- **Each colour has one job.**
  - Lava `#CF3519` marks an emergency: the SOS button, an alert nobody has taken, the
    accept action.
  - Sulfur `#E8B908` marks "Prueba local", pending changes and stale data.
  - Thermal `#0B6B5F` marks what the server confirmed and the user's position.
  - Obsidian `#131416` carries structure: the slab on the phones, the rail in the panel.
  - The ground is jal `#E5E3DE`, with `#F1F0EC` surfaces.
- **Type.** Geologica (SIL Open Font License) ships with the apps, so no font is loaded
  from the internet (ADR-018).
  - The phone apps load seven static instances with `expo-font` before the splash
    screen hides.
  - The panel serves the variable font (Latin and Latin Extended subsets) and turns on
    its sharp terminals for headings.

  This replaces ADR-006.
- **Shapes and icons.** Corners are square. Cut corners appear only on emergency
  actions, the slab, the panel's alert field and the small place markers. Icons are one
  set of 2 px line drawings with the same geometry in the three apps: react-native-svg
  on the phones and inline SVG in the panel.
- **Copy.** Facts are written as sentences or on separate lines, never joined with a
  middle dot, and actions carry no small disclaimer captions. Some API and database
  strings still contain the dot; the apps convert them when drawing and the API is
  unchanged. Times use the 24-hour clock.
- **Logo.** The park's line-art logo, in an ink version and a light version, appears
  only at large sizes:
  - visitor: welcome screen and test settings;
  - rescuer: sign-in and profile;
  - panel: sign-in and the rail. In the compact rail the panel uses the logo's MBM
    lettering instead.

**Limits.** Inside the map WebView, the base map, the paths and the GPS dot keep their
earlier colours; only the pins follow the new palette. The Android splash colour and the
launcher icon change only with `app.json` and a new APK build.

