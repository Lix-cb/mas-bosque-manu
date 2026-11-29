# Más Bosque Manu

Safety system for visitors of **Bosque La Primavera** (Jalisco, Mexico), a natural area
with limited connectivity. A visitor can send an SOS from their phone; rescuers receive
it, accept it and record each step of the response; the park administration follows
everything from a web panel.

**Team:** León Daniel Vilchis Arceo · Jorge Cardenas Blanco · Carlos Eduardo López
Cuevas · Carlos Gerardo Gouyonnet Sánchez. Mobile Development, Tecnológico de Monterrey.

---

## What works

| | |
|---|---|
| **One incident across the three apps** | An SOS from the visitor app is stored by the API with a stable folio (`MBM-0252`…), appears in the rescuer inbox and in the admin panel, and every step (accepted, on the way, on site, closed) is recorded with who did it and when. |
| **Offline SOS queue** | The SOS is saved on the phone first, keeps the same id on every retry and only counts as delivered when the server answers with a folio. It survives closing the app and is retried when the app opens, when the server comes back into reach and on demand. |
| **Sessions and roles** | Staff accounts with hashed passwords, per-device session tokens, admin-only and rescuer-only apps, and per-incident permissions enforced by the API. Disabling an account cuts its access immediately. |
| **Concurrency** | If two rescuers accept the same incident at once, only one gets it; the other is told who took it. |
| **Offline content** | Trails, places, signs, medical kits and safety tips published from the panel are downloaded and stored on the visitor's phone, and stay available without a connection. |
| **Reports** | Dashboard, charts and CSV export computed from the database. |
| **Maps** | Open-source maps (Leaflet + OpenStreetMap, no API keys, no cost) in the three apps: the forest's paths, kits and signs placed by the admin, the visitor's GPS position and distance to the nearest kit, and the incident's location for rescuers and the panel. |
| **No internet needed** | Everything runs on the park's own network: a server (here, a Windows laptop with XAMPP) and the devices on the same router, which needs no internet connection. Only the maps' background layer comes from the internet; without it the maps still show paths, points and positions. See [Running without internet](#running-without-internet). |

Incidents are **local tests**: they go to the project's own server and its rescuers,
never to 911 or any emergency service. The apps say so on screen.

## The four parts

| Part | Folder | Platform | Port |
|---|---|---|---|
| **API** | `apps/api` | Node.js + Express + MySQL/MariaDB (XAMPP) | 4000 |
| **Administrador** (admin) | `apps/admin` | Web · React + Vite | 5173 |
| **Visitante** (visitor) | `apps/visitor` | Android · Expo (React Native) | 8081 |
| **Rescatista** (rescuer) | `apps/rescuer` | Android · Expo (React Native) | 8082 |

```mermaid
flowchart LR
    V["Visitante<br/>Android"] -- "SOS · status · content<br/>HTTP over the park Wi-Fi" --> API
    R["Rescatista<br/>Android"] -- "inbox · accept · status" --> API
    A["Administrador<br/>browser"] -- "panel · catalog · reports" --> API
    API["API · Express<br/>laptop :4000"] --> DB[("MySQL / MariaDB<br/>XAMPP")]
```

Only the API talks to the database. Architecture details:
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · decisions:
[`docs/DECISIONS.md`](docs/DECISIONS.md).

---

## Requirements

- **Windows 10/11** laptop with **[XAMPP](https://www.apachefriends.org/)** (only its
  MySQL/MariaDB is used).
- **Node.js 22.18 or newer** (24 LTS recommended) and npm 10+. Check with `node -v`.
- **Android phones with [Expo Go](https://play.google.com/store/apps/details?id=host.exp.exponent)**
  (it must support Expo SDK 58), or an Android Studio emulator. To install the apps
  without Expo Go, see [Standalone Android build](#standalone-android-build-apk)
  (needs Android Studio).
- The laptop and the phones on the **same Wi-Fi network**. The network does not need
  internet access; only the maps' base layer does (see [Maps](#maps)). Installing
  (npm, Expo Go, Android Studio) does need internet.

> Tip: clone the repository outside OneDrive (for example `C:\dev`). Synced folders
> make `npm install` very slow.

---

## Setup from a clean clone (PowerShell)

### 1. Start the database

1. Open **XAMPP Control Panel** and press **Start** next to **MySQL**. (Start Apache too
   if you want to use phpMyAdmin.)
2. Note the MySQL port shown in the panel. It is usually **3306**; some installations
   use another one (check `C:\xampp\mysql\bin\my.ini`).

### 2. Install and configure the API

```powershell
git clone https://github.com/Lix-cb/mas-bosque-manu.git
cd mas-bosque-manu\apps\api
npm install
Copy-Item .env.example .env
notepad .env        # set DB_PORT if MySQL is not on 3306; XAMPP's root user has no password
```

### 3. Create the database, tables and test data

Pick **one** option.

**Option A · from PowerShell (recommended)**

```powershell
npm run db:setup
```

It creates `mas_bosque_manu`, applies the migrations in `db/migrations/` and loads the
test data. Run it again whenever you want: existing rows are never modified, so data
captured by the team is kept.

**Option B · from phpMyAdmin** (`http://localhost/phpmyadmin`)

1. *Importar* → `apps/api/db/00_create_database.sql`.
2. Select the `mas_bosque_manu` database → *Importar* →
   `apps/api/db/migrations/001_initial_schema.sql`.
3. With the same database selected → *Importar* →
   `apps/api/db/migrations/002_geo_coordinates.sql`.
4. With the same database selected → *Importar* →
   `apps/api/db/migrations/003_map_updates.sql`.
5. With the same database selected → *Importar* → `apps/api/db/seed/seed.sql`.

Importing `00_create_database.sql`, `001`, `003` and the seed again is safe. Import `002`
only once: if it is already applied, phpMyAdmin reports a duplicate column and changes
nothing. `npm run preflight` tells you whether a migration is missing.

**Database that already exists:** run `npm run db:migrate` (or `npm run db:setup`). It
applies only the migrations the database lacks, for example `003_map_updates` (new kinds
of points and the publication date of each visitor download), and keeps every row.

### 4. Start the API

```powershell
npm run dev
```

The console prints the laptop's addresses, for example
`Red local (Wi-Fi): http://192.168.1.20:4000`, and whether the database answered. Leave
this window open. Check it in a browser: `http://localhost:4000/api/v1/health` must show
`"database":"ok"`. On presentation day use `npm start` instead: same server, without
restarting when files change.

Before a presentation, in another window:

```powershell
cd mas-bosque-manu\apps\api
npm run preflight
```

`preflight` diagnoses the whole local server in one run and only reads: Node.js version,
installed dependencies of the four apps, `.env` (passwords are never printed), the
XAMPP port against `DB_PORT`, MariaDB, migrations, test data, map files, the running
API (health, content, sign-in with the test accounts, inbox, LAN address), the admin
panel, the laptop's IPv4 addresses, the Windows network profile, the firewall rules for
ports 4000 and 5173, and whether the network has internet (it is not needed). Each
problem comes with the line that fixes it; `FALLA` lines must be fixed, `AVISO` lines
are worth reading. `npm run preflight -- --skip-api` works before the API is started.

### Shortcut: start the server with one command

Once the dependencies are installed and MySQL is started in XAMPP, double-click
`scripts\start-local.cmd` or run:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\start-local.ps1
```

It checks Node.js, the dependencies, MariaDB, the configuration and the migrations
(`preflight`), starts the API and the admin panel in their own windows (only if they are
not already running), waits for `/api/v1/health`, opens the panel and prints the
address for the phones. It never installs packages, migrates, resets data, starts MySQL
or changes Windows settings. Options: `-NoPanel`, `-NoBrowser`. To stop: close each
window with Ctrl+C, then *Stop* on MySQL in XAMPP.

### 5. Admin panel

```powershell
cd mas-bosque-manu\apps\admin
npm install
npm run dev
```

Open `http://localhost:5173`. From another computer on the same network use
`http://<laptop-ip>:5173`; the panel finds the API on the same address, port 4000.

### 6. Visitor and rescuer apps

Two more windows:

```powershell
cd mas-bosque-manu\apps\visitor
npm install
npx expo start
```

```powershell
cd mas-bosque-manu\apps\rescuer
npm install
npx expo start --port 8082
```

Scan each QR code with **Expo Go** on the phones. The apps find the API by themselves:
they use the address of the laptop that runs Expo, port 4000. If that does not work, set
the address by hand (see [Connecting phones](#connecting-phones)).

If the laptop has no internet, start Expo with `npm run start:offline` (visitor) and
`npm run start:offline` (rescuer, already on port 8082). Without `--offline`, Expo CLI
tries to reach Expo's servers when it starts.

**Android emulator:** start the emulator, then press `a` in the Expo window. If the app
cannot reach the API, set the server address to `http://10.0.2.2:4000` (the emulator's
name for the laptop).

### Test accounts

| Account | App | Password |
|---|---|---|
| `admin@bosque.test` | Admin panel | `Admin-2026` |
| `rescate.alfa@bosque.test` (Operador Alfa · Equipo Alfa) | Rescatista | `Rescate-2026` |
| `rescate.bravo@bosque.test` (Operador Bravo · Equipo Bravo) | Rescatista | `Rescate-2026` |

The passwords come from `SEED_ADMIN_PASSWORD` and `SEED_RESCUER_PASSWORD` in
`apps/api/.env` when the seed runs. Visitors never need an account.

---

## Connecting phones

The path in the field test is **Android → Wi-Fi → API on the laptop → MySQL/MariaDB**.

| From | API address |
|---|---|
| The laptop itself | `http://localhost:4000` |
| A phone on the same Wi-Fi | `http://<laptop-ip>:4000` — run `npm run urls` in `apps/api` to list it |
| Android emulator | `http://10.0.2.2:4000` |
| Admin panel from another computer | `http://<laptop-ip>:5173` |

To change the address on a phone:

- **Visitante:** tap the amber **"Prueba local · No contacta al 911"** strip →
  *Servidor del parque* → write the address → *Guardar* → *Probar conexión*.
- **Rescatista:** on the sign-in screen, *Servidor del parque*; once signed in, the
  **Perfil** tab.

You can also write it in `apps/visitor/.env` and `apps/rescuer/.env`
(`EXPO_PUBLIC_API_URL=http://192.168.1.20:4000`, see `.env.example`) and restart Expo.

### Windows Firewall

The first time Node.js listens on the network, Windows asks for permission: allow it on
**private networks**. To create the rule yourself, open PowerShell **as administrator**:

```powershell
# The Wi-Fi network must be "Private" (Settings → Network → Wi-Fi → Network profile)
Get-NetConnectionProfile

New-NetFirewallRule -DisplayName "Mas Bosque Manu (API, panel, Expo)" `
  -Direction Inbound -Action Allow -Protocol TCP `
  -LocalPort 4000,5173,8081,8082 -Profile Private
```

Remove it after the presentation with
`Remove-NetFirewallRule -DisplayName "Mas Bosque Manu (API, panel, Expo)"`.

The rule only applies to networks marked *Private*. On a public network (a café, the
venue's guest Wi-Fi) Windows keeps the ports closed, which is what you want; switch the
profile to Private only on the network you control. To check what is open:

```powershell
Get-NetFirewallRule -DisplayName "Mas Bosque Manu*" | Get-NetFirewallPortFilter
Get-NetFirewallRule -DisplayName "Mas Bosque Manu*" | Select-Object DisplayName, Profile, Enabled
```

When Windows asked "allow Node.js?" the first time, it may also have created rules for
*node.exe*. Review them in *Windows Defender Firewall → Advanced settings → Inbound
rules* and keep only the private-network ones.

### "It works on my laptop but not on my phone"

Go through this list in order:

1. **On the phone's browser**, open `http://<laptop-ip>:4000/api/v1/health`.
   - Loads with `"database":"ok"` → the network is fine; check the address set in the app.
   - Loads with `"database":"error"` → MySQL is stopped or `.env` has the wrong port.
   - Does not load → continue below.
2. Laptop and phone are on the **same Wi-Fi** (not the phone's mobile data, not a guest
   network). Some routers isolate clients ("AP isolation"); a phone hotspot avoids it.
3. The IP is the one of the **Wi-Fi adapter**: `ipconfig` → *Adaptador de LAN
   inalámbrica Wi-Fi* → *Dirección IPv4*. Ignore virtual adapters (VirtualBox, WSL,
   VPN).
4. The Windows network profile is **Private** and port **4000** is allowed (see above).
5. The API window is still open and shows no errors.
6. If the health address works but Expo Go cannot open the app from the QR code, ports
   **8081/8082** are blocked: they need the same firewall rule as the API.
7. **Router without internet:** Android may show "Wi-Fi has no internet access" and send
   traffic through mobile data instead, which cannot reach the laptop. Answer *Keep
   Wi-Fi connection* (*Mantener conexión*) when asked, or turn mobile data off on the
   phone during the test.

`npm run preflight` checks points 3 and 4 from the laptop (addresses, network profile and
firewall rules, including the real path of `node.exe` when Node is installed with nvm).
The final test is always point 1, from the phone.

### Bring your own network

Do not rely on the venue's Wi-Fi: guest networks usually isolate devices from each other.
Take a router you control (it does not need an internet connection), give the laptop a
fixed address in it (*DHCP reservation*, using the MAC address from
`Get-NetAdapter -Name Wi-Fi | Select-Object MacAddress`), and mark that network as
*Private* on the laptop. If the laptop's address changes anyway (another network, a
router reset), type the new one in the apps: *Servidor del parque*.

If the devices still cannot reach each other, in order of preference:

1. **A phone hotspot** with mobile data turned off: connect the laptop and the other
   phones to it. The phone that shares the hotspot can also run an app; it reaches the
   laptop at the address `ipconfig` shows.
2. **USB cable, without Wi-Fi.** With *USB debugging* on (Settings → About phone → tap
   *Build number* seven times → Developer options), connect the phone to the laptop
   and run
   `& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" reverse tcp:4000 tcp:4000`.
   Then set the app's server to `http://127.0.0.1:4000`: the phone reaches the laptop's
   API through the cable. With two phones, run the command once per phone with
   `adb -s <serial> reverse tcp:4000 tcp:4000` (`adb devices` lists the serials). The
   forwarding ends when the cable is unplugged; run the command again after reconnecting.
3. **The Android emulator on the laptop** for the app that has no phone, with the server
   `http://10.0.2.2:4000`.

---

## Maps

All three apps use **Leaflet** (BSD-2 license) with **OpenStreetMap** data: open source,
free, and no account or API key. See
[ADR-017](docs/DECISIONS.md#adr-017--leaflet-and-openstreetmap-for-maps) and
[ADR-022](docs/DECISIONS.md#adr-022--offline-base-map-bundled-in-the-apk).

| Layer | Source | Without internet |
|---|---|---|
| Base map in the APKs (roads, paths, water, vegetation, places) | `apps/{visitor,rescuer}/assets/map/la-primavera.pmtiles`: an extract of the [Protomaps](https://protomaps.com) basemap, OpenStreetMap data (ODbL), packed in the APK | **Shown**, also in airplane mode and without the server |
| Base map in Expo Go, the web build and the admin panel | OpenStreetMap tile servers | Not shown; the app says so |
| Forest boundary and paths | `apps/api/db/geo/la-primavera.geojson`, extracted from OpenStreetMap (ODbL) | Shown: the visitor and rescuer apps store it on the phone |
| Trails, places (kits, aid points, risk zones, accesses, viewpoints, geographic references) and signs | Added and placed by the admin in *Mapas y puntos* | Shown (both phone apps keep the published copy) |
| Visitor position | Phone GPS, only after the visitor allows it | Shown (GPS needs no network) |

- **Offline base map.** About 5.3 MB covering the forest plus about 6 km around it
  (west −103.739, south 20.504, east −103.403, north 20.783), zoom 0 to 15; the map
  zooms in to 18 by enlarging the vector data. It is drawn on the phone by
  `protomaps-leaflet` inside the same Leaflet WebView, with the forest's tracks and paths
  highlighted. A freshly installed APK shows it in airplane mode with the visitor's
  position, before any content has been downloaded. The attribution
  "Protomaps © OpenStreetMap" is shown on the map and must stay.
- **Regenerating the base map:** `cd apps\api; npm run geo:basemap` (needs internet,
  about 7 MB downloaded). It reads only the needed tiles of the latest Protomaps daily
  build (`npm run geo:basemap -- 20261127` picks a given day), checks every tile against
  the source and writes the file into both phone apps. Then rebuild the APKs.
- **Managing the map (panel → *Mapas y puntos*).** Pick the layer the visitor sees
  in its selectors (*Rutas*, *Lugares*, *Señales*), then:
  - *Añadir en el mapa* → click where the record goes → fill in the form. Places can be
    a medical kit, aid point, risk zone, access, viewpoint, geographic reference or other.
    *Añadir punto* does the same without clicking the map first.
  - Click a marker (or *Ver* in the list) to *Editar*, *Publicar*, *Retirar* or
    *Eliminar* it. A record mentioned by incidents can only be retired, so their history
    keeps it.
  - New records start as drafts, which visitors never receive. *Publicar cambios*
    publishes every draft at once; editing or deleting a published record changes the
    visitor download right away.
  - Only enter positions checked in the field; the API rejects coordinates far from the
    forest.
- **How visitors get the updates.** The visitor downloads the forest information once
  while connected to the park network (*Preparar mapa*). Afterwards, whenever the app is
  open and reaches the server, it checks the published version every ~20 s; when it
  changes, the phone downloads the new copy, keeps it for offline use and shows
  *Mapa actualizado* with what changed (new, edited, removed; risk zones first) and when
  the park published it. Home and the map show the date of the information the phone
  has. Updating points never requires a new APK. Phones that are not connected keep the
  copy they have, and the notice appears the next time they reach the server.
- **The rescuer app gets the same points.** It downloads the published references the
  same way (every ~15 s while connected, also before signing in), keeps them for offline
  use, draws them on the *Mapa* tab and on each incident map (smaller pins under the
  incidents, with a legend; tap one for its details, such as a kit's stock), and shows
  *Mapa actualizado* in the inbox and on the map.
- **The paths are OpenStreetMap data, not validated by Más Bosque Manu.** They are not
  official evacuation routes. The attribution "© OpenStreetMap contributors" is shown
  on every map and must stay.
- **Tile usage policy.** The public OpenStreetMap tile servers (used only where the
  bundled base map is not available) are fine for a field test with a few phones; bulk
  downloading their tiles is not allowed. The offline base map comes from Protomaps'
  builds instead, which are meant for extracts.
- **Refreshing the paths:** `cd apps\api; npm run geo:import` downloads the current
  OpenStreetMap data for the protected area through the Overpass API and rewrites
  `db/geo/la-primavera.geojson`. Review the change before keeping it.
- **Leaflet inside the phone apps** runs in a WebView (works in Expo Go). Leaflet,
  PMTiles and protomaps-leaflet are embedded in `src/components/map/leaflet-assets.ts`,
  generated with `npm run map:assets` after updating any of those packages.
- The previous **illustrative plan** is still there: the rescuer app falls back to it
  when it has neither a base map nor the paths layer, the visitor app shows it for copies
  saved before the maps existed, and the panel can show it with *Plano ilustrativo*. Its
  0–100 % positions are not coordinates.

## Running without internet

The essential functions need only the local network: a router (or a phone hotspot) that
connects the server laptop and the phones. The router does not need an internet
connection. Details: [ARCHITECTURE §11](docs/ARCHITECTURE.md#11-running-on-a-local-network-without-internet).

| Works without internet | Needs internet |
|---|---|
| SOS, folio, status updates, rescuer inbox and actions, admin panel, reports, CSV, content download, stored paths and points on the maps, GPS, the base map inside the APKs | The base map in Expo Go, the web build and the admin panel; installing packages, Expo Go or Android Studio; `npm run geo:import` and `npm run geo:basemap` |

How to test it for real (turning off mobile data is not enough if the router still has
internet):

1. Disconnect the router's internet cable (WAN), or use a phone hotspot with mobile data
   turned off. Keep Wi-Fi on.
2. Connect the laptop and the phones to that network and **turn mobile data off on every
   phone** (otherwise a phone may still have internet, and Android may route traffic
   away from the Wi-Fi). On the laptop, `npm run preflight` must report
   *Salida a internet · no* while `ipconfig` still shows an IPv4 address on the Wi-Fi
   adapter.
3. Start MySQL, `npm start` in `apps/api`, the panel, and Expo with
   `npm run start:offline` (or use the standalone APKs).
4. On each phone, open `http://<laptop-ip>:4000/api/v1/health` in the browser. If Android
   offers to switch to mobile data, keep the Wi-Fi connection.
5. Send an SOS, accept it from the rescuer app and follow it in the panel. The APKs show
   the bundled base map with the paths and points; Expo Go and the panel show the paths
   and points with the notice "Sin internet no se carga el mapa base".
6. In the visitor app, the strip's settings must say *Servidor del parque disponible*:
   the apps check the park server, not internet access, so "no internet" in Android's
   status bar is expected and harmless.

What has been checked so far, and how: the API, the panel (headless browser with name
resolution blocked) and both APKs (Android emulator with public DNS disabled and its
traffic captured: the only connections opened went to the laptop's API; the only
external name the apps tried was the base-map server, which the APKs no longer need).
The APKs with the bundled base map were also checked on the emulator in airplane mode
with the API stopped: a fresh install showed the forest's base map and the GPS position
without ever reaching a server. A physical router without WAN and real phones remain to
be tested.

## Standalone Android build (APK)

In Expo Go the app's code is loaded from the laptop (Metro), so the phone needs Metro to
open the app. A release APK contains everything: it opens without Metro and without
internet, and only needs the API on the local network to send an SOS. It is built on the
laptop; nothing is uploaded to a cloud service ([ADR-019](docs/DECISIONS.md#adr-019--standalone-android-builds-made-locally)).

Requirements: **Android Studio** (it installs the Android SDK and a Java runtime), about
10 GB free, and internet the first time (Gradle downloads its tools and the NDK, about
1 GB).

> **Build from a very short folder outside OneDrive.** The native build nests the full
> path of each C++ source inside its build folder, so from a deep folder (OneDrive,
> Desktop) it goes past Windows' 260-character path limit and fails with
> `ninja: error: manifest 'build.ninja' still dirty after 100 tries` or
> `ninja: error: mkdir(...): No such file or directory`. Copy the app to a folder like
> `C:\mbm\v` first (a drive letter made with `subst` does not help: Gradle resolves the
> real path). OneDrive would also try to sync the 1–2 GB of build output.
>
> ```powershell
> robocopy "C:\path\to\MasBosqueManu\apps\visitor" C:\mbm\v /E /XD node_modules android .expo
> cd C:\mbm\v
> ```

```powershell
cd C:\mbm\v                            # the short copy (use C:\mbm\r for the rescuer)
npm install
npx expo prebuild --platform android   # generates android\
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
cd android
.\gradlew.bat assembleRelease "-PreactNativeArchitectures=arm64-v8a,x86_64" "-Pexpo.android.cmakeObjectPathMax=250"
```

Keep the quotes: without them PowerShell reads the comma as a list and stops with
"Falta un argumento en la lista de parámetros". `-Pexpo.android.cmakeObjectPathMax=250` lets CMake shorten object paths that would still
be too long for Windows (Expo raises the limit to 1024, which only works with long-path
support enabled). The first build takes 10–20 minutes; later ones about a minute.

The APK is `android\app\build\outputs\apk\release\app-release.apk`. Install it with the
phone connected by USB (developer options → USB debugging):

```powershell
& "$env:ANDROID_HOME\platform-tools\adb.exe" install -r app\build\outputs\apk\release\app-release.apk
```

or copy the file to the phone and open it (allow installs from this source).

- **Server address:** an APK has no Metro to learn the laptop's address from. On first
  launch set it in the app (visitor: amber strip → *Servidor del parque*; rescuer:
  sign-in screen → *Servidor del parque*), or build with
  `$env:EXPO_PUBLIC_API_URL = "http://192.168.1.20:4000"` set before the Gradle step.
  The emulator reaches the laptop at `http://10.0.2.2:4000` without any setting.
- **Plain HTTP:** release builds block `http://` by default; `plugins/with-cleartext-http.js`
  allows it so the APK can reach the API on the local network.
- **Offline base map:** `plugins/with-offline-basemap.js` copies
  `assets/map/la-primavera.pmtiles` into `android\app\src\main\assets\map\` during
  `npx expo prebuild`, so it must run after the file changes (prebuild stops with an error
  if the file is missing). It adds about 5.5 MB to each APK.
- **Signing:** the APK is signed with the debug key of the Expo template. Fine for the
  team's phones, not for the Play Store.
- After changing `app.json` or adding a native package, delete `android\` and run
  `npx expo prebuild` again.
- **Only JavaScript changed** (screens, copy): copy `src\` into the short folder again
  (`robocopy "<repo>\apps\visitor\src" C:\mbm\v\src /E`) and repeat the Gradle step; the
  native part is reused and the build takes about a minute.

**Keeping the APKs.** Built APKs are kept outside git in `deliverables\` (ignored), one
folder per build with a `SHA256SUMS.txt` file and a note of the source it came from.
After copying an APK to another computer or phone, compare its hash:

```powershell
Get-FileHash .\mas-bosque-manu-visitante.apk -Algorithm SHA256
```

Never overwrite an earlier build: create a new folder.

## Backups and recovery

```powershell
cd apps\api
npm run db:backup                                   # writes backups\mas_bosque_manu_<date>.sql
npm run db:restore -- "backups\<file>.sql" --yes    # backs up the current data first
npm run db:restore -- "backups\<file>.sql" --into mas_bosque_manu_revision --yes
```

The scripts use `mysqldump.exe` and `mysql.exe` from `C:\xampp\mysql\bin` (or the
folder in `MYSQL_BIN_DIR`). Restoring into another database (`--into`) lets you inspect
a backup without touching the live data. Backups contain locations and password
hashes: they are ignored by git and should stay on the server. With phpMyAdmin you can
do the same with *Exportar* and *Importar*.

| If… | Then |
|---|---|
| MySQL stops | The API keeps running and reports `database: error`; phones keep the SOS pending. Start MySQL; the API reconnects by itself. |
| The API stops | Phones keep the SOS pending. Run `npm start` again; phones retry within 10 s while open. |
| Windows restarts or loses power | Start XAMPP → MySQL, then `scripts\start-local.cmd` (or `npm start` in `apps/api` and `npm run preflight`). Saved incidents are kept. |
| The router restarts | Phones reconnect and send what was pending when the app is open. |
| The laptop gets a new IP address | Phones still use the old one. Reserve the address in the router (DHCP reservation), or update it in the apps. |

## Automated checks

All of them in one run, from the repository root (needs the dependencies of the four
apps and MySQL running; about 3–5 minutes):

```powershell
node scripts/verify-all.mjs           # add --quick to skip the Android bundles
```

Besides the commands below, it runs *wiring guards*: the screens must keep calling the
SOS queue, the GPS, the server check and the API (the calls are listed in the script),
must not import sample data again, and must not load fonts, images or scripts from the
internet (only the OpenStreetMap tiles and attribution links are allowed). Run it after
any visual change. If a guarded call is renamed on purpose, update the list in the same
change.

Separately:

```powershell
cd apps\api
npm run typecheck
npm test            # needs MySQL running; uses its own database, mas_bosque_manu_test

cd ..\admin
npm run check       # TypeScript, ESLint and a render test of every page
npm run build

cd ..\visitor       # same for ..\rescuer
npm run typecheck
npm run lint
npx expo export --platform android
```

`npm test` covers, against a real MySQL/MariaDB database: repeatable migrations and
seed, sign-in and roles, an SOS seen with the same folio by the three clients, two
rescuers accepting the same incident at once, lifecycle rules, repeated actions without
duplicate history, a lost response followed by a retry, the visitor's offline queue
(the same code the phone runs) through an app restart, content publishing, CSV export
and a backend restart. It also runs the visitor's status presentation (the code behind
the SOS status screens) to check that a request without a server folio never shows a
received or accepted step, the parser of Windows firewall rules used by `preflight`, and
the offline base map (both apps carry the same file, it covers every coordinate the API
accepts, and it keeps the OpenStreetMap attribution).

## Useful commands (`apps/api`)

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API and restarts it when a file changes |
| `npm start` | Starts the API without watching files (presentation day) |
| `npm run db:setup` | Creates the database if needed, migrates and seeds (safe to repeat) |
| `npm run db:migrate` | Applies pending migrations only |
| `npm run db:seed` | Adds missing test data; never modifies existing rows |
| `npm run db:backup` | Saves a full SQL copy of the database in `backups/` (read-only) |
| `npm run db:restore -- "<file>" --yes` | Loads a backup; backs up the target first; only `mas_bosque_manu…` databases |
| `npm run db:reset -- --yes` | **Deletes everything** and rebuilds the database |
| `npm run db:sql` | Regenerates `db/seed/seed.sql` for phpMyAdmin |
| `npm run geo:import` | Downloads the forest's paths from OpenStreetMap into `db/geo/` |
| `npm run geo:basemap` | Rebuilds the offline base map of the phone apps from a Protomaps daily build |
| `npm run urls` | Prints the addresses to type on phones |
| `npm run preflight` | Diagnoses the laptop, database, API, panel, maps and network (read-only) |

---

## Not done yet

- **Other transports.** Only HTTP over the local network is implemented. A radio path
  (BLE to a portable LoRa device, then a gateway) needs hardware, firmware and a message
  format the repository does not have yet; the SOS queue and the API are split so it can
  be added as a new transport (see [Architecture](docs/ARCHITECTURE.md#7-sos-delivery-and-future-transports)).
- **Background delivery.** A pending SOS is retried while the app is open, not when it
  is closed.
- **Signed release builds.** The APKs built as described in
  [Standalone Android build](#standalone-android-build-apk) use the template's debug
  signing key: good for the team's phones, not for the Play Store.
- **Push notifications.** Rescuers and the panel refresh every few seconds while open.
- **Field validation.** The sample trails, signs and kits have no coordinates until the
  association checks them in the field and places them in the panel. The paths come
  from OpenStreetMap and are not validated by the association.
- **Offline base map outside the APKs.** The APKs carry their own base map; the admin
  panel, the web build and Expo Go still need internet for it. The panel could serve the
  same PMTiles file from `public/`, which is not done yet.
- **Production hosting.** The API runs on a laptop for the field test. A deployment
  would need HTTPS (then the cleartext-HTTP plugin goes away), a dedicated database
  user, scheduled backups and monitoring.

## Repository structure

```text
mas-bosque-manu/
├── apps/
│   ├── api/            Express API, SQL migrations, seed, tests
│   ├── admin/          Admin web panel (Vite)
│   ├── visitor/        Visitor app (Expo)
│   └── rescuer/        Rescuer app (Expo)
├── docs/
│   ├── ARCHITECTURE.md
│   └── DECISIONS.md
├── scripts/
│   ├── start-local.ps1 Starts the API and the panel on the server laptop (start-local.cmd wraps it)
│   └── verify-all.mjs  Regression checks for the four apps
├── references/         Stage 2 Figma export (PDF and PNG)
├── deliverables/       Built APKs and their hashes (not in git)
└── README.md
```

The app UI is in Spanish; code and docs are in English. The visual reference is our
Stage 2 Figma export in `references/`.
