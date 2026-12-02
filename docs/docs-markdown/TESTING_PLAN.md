# Testing Plan and Results

**Project:** Más Botón Manu (working name), developed for Más Bosque Manu A.C.
**Course:** Cybersecurity and Mobile Development, Tecnológico de Monterrey, campus Guadalajara
**Version under test:** release candidates RC1 to RC5 (visitor and rescuer 1.1.0), API and admin panel at commit `4e9ce6d`
**Last update:** 1 December 2026

## 1. Purpose and scope

This plan describes how the system was tested and reports the results obtained so far. Its
goal is to show, with evidence from the repository, which behaviours are confirmed, which
failed during development and were corrected, and which have not been tested yet.

**In scope**

- The API (Express and MariaDB): authentication, roles, incident lifecycle, content and map
  management, reports.
- The visitor and rescuer Android apps and the admin web panel.
- The complete SOS flow across the three clients.
- Offline persistence of SOS requests, reconnection and duplicate prevention.
- The offline base map and the synchronization of geographic information.
- Security controls and error handling.

**Out of scope or not yet testable**

- Physical Android phones. Every phone test so far ran on the Android emulator.
- LoRa, LoRaWAN and Bluetooth. They are not implemented; the architecture only reserves a
  place for a future transport (`docs/ARCHITECTURE.md` §7).
- Production deployment (HTTPS, hosting, monitoring).

## 2. Test environment

| Element | Configuration |
|---|---|
| Server | Windows 10 Pro laptop, Node.js 24.19, MariaDB 10.4.32 (XAMPP, port 3307) |
| Phone apps | Expo SDK 58, React Native 0.88, release APKs built locally (RC1 to RC5) |
| Android emulator | AVD Pixel 7, Android API 37 (x86_64), read-only boots, public DNS blocked |
| Admin panel | React and Vite; Microsoft Edge (headless) driven by the DevTools protocol |
| Automated tests | `node:test` against a real MariaDB database (`mas_bosque_manu_test`) |
| Isolation | Emulator runs used separate databases (for example `mas_bosque_manu_rc` and `mas_bosque_manu_presentacion`), never the demo database |

The emulator had its public DNS blocked, so the apps could not reach the internet. GPS
positions were simulated with the emulator's location controls; they are not field
measurements.

## 3. Test levels and method

| Level | Tool | What it covers |
|---|---|---|
| Automated API and client tests | `npm test` in `apps/api` (57 tests in 9 files) | API behaviour, security rules, the phone's SOS queue code, map update detection, base map coverage |
| Repository checks | `node scripts/verify-all.mjs` | Type checks, lint, the API suite, admin build and render test of every page, Android bundles, and source guards (screens keep calling the API, no remote hosts) |
| End-to-end on the emulator | Release APKs, `adb`, screen recordings | Real user flows across the visitor app, the rescuer app and the panel |
| Panel in a browser | Headless Edge | Sign-in, incidents, map management and publication |

**Status definitions**

- **Passed:** executed, and the result matched the expected one.
- **Failed, fixed:** a defect was found by the test, corrected and the test passed afterwards.
- **Pending:** designed but not executed.
- **Not applicable:** the function does not exist in this version.

## 4. Test cases

Dates refer to the last execution. "Auto" marks automated tests; the latest full run was on
1 December 2026.

### 4.1 Setup, API and database

| ID | Procedure | Expected result | Actual result | Status |
|---|---|---|---|---|
| TC-API-01 | Query `/api/v1/health` with the database running (Auto) | API and database reported separately as `ok`; schema at the latest migration | As expected | Passed |
| TC-API-02 | Run the seed twice (Auto) | No duplicate rows; manual edits kept | As expected | Passed |
| TC-API-03 | Create a new database with migrations 001 to 003 and the seed (`npm run db:setup`) | Schema at `003_map_updates`, 532 seed rows | As expected (29 Nov) | Passed |
| TC-API-04 | Restart the backend after recording incident steps (Auto) | Folio and history are kept | As expected | Passed |
| TC-API-05 | Report totals and CSV export with filters (Auto) | Totals come from the database; CSV follows the filters | As expected | Passed |
| TC-API-06 | Query `/api/v1/health` with MariaDB stopped | 503 `DATABASE_UNAVAILABLE`; the API keeps running | Not recorded | Pending |

### 4.2 Authentication and authorization

| ID | Procedure | Expected result | Actual result | Status |
|---|---|---|---|---|
| TC-AUTH-01 | Sign in with a wrong password (Auto) | Rejected | Rejected | Passed |
| TC-AUTH-02 | Use a rescuer account to sign in to the admin panel (Auto) | 403 `WRONG_APP` | As expected | Passed |
| TC-AUTH-03 | Call an admin endpoint without a session, with a rescuer token and with an admin token (Auto) | 401, 403 and 200 | As expected | Passed |
| TC-AUTH-04 | Restore a session, then log out (Auto) | Session restored; token revoked after logout | As expected | Passed |
| TC-AUTH-05 | Deactivate an account that has an open session (Auto) | Access lost immediately | As expected | Passed |
| TC-AUTH-06 | Rescuer reads an incident assigned to another team (Auto) | Refused | Refused | Passed |
| TC-AUTH-07 | Change the rescuer visibility setting (Auto) | Readable incidents change accordingly | As expected | Passed |
| TC-AUTH-08 | Admin assigns an incident to an inactive account (Auto) | Refused; assignment to an active rescuer works | As expected | Passed |
| TC-AUTH-09 | Repeated failed sign-ins and SOS flooding (rate limits of 10 failures per 10 min and 30 SOS per minute) | HTTP 429 after the limit | Not executed; the limits exist in code only | Pending |

### 4.3 SOS flow and incident management

| ID | Procedure | Expected result | Actual result | Status |
|---|---|---|---|---|
| TC-SOS-01 | Send the same SOS request twice (Auto) | Stored once; same folio returned | As expected | Passed |
| TC-SOS-02 | Reuse a request id with a different secret (Auto) | Refused without revealing data | As expected | Passed |
| TC-SOS-03 | Read the request status without the secret (Auto) | Refused | Refused | Passed |
| TC-SOS-04 | Two rescuers and the admin read the new incident (Auto) | Same folio for all three | As expected | Passed |
| TC-SOS-05 | Two rescuers accept at once; repeated ten times (Auto) | Exactly one owner each time | One owner in every run | Passed |
| TC-SOS-06 | Skip a lifecycle step, act as another rescuer, repeat an action, act on a stale status (Auto) | 409 `INVALID_TRANSITION`, 403, idempotent replay, 409 `STATUS_CHANGED` | As expected | Passed |
| TC-SOS-07 | Close an incident from *En sitio* with a resolution (Auto) | Status `cerrado`; history `creado`, `aceptado`, `estado` ×2, `cierre` | As expected | Passed |
| TC-SOS-08 | Emulator: visitor sends an SOS with GPS and a description | *Alerta recibida* with a folio | MBM-0252 within 6 s; API `POST /public/sos` 201; one MariaDB row (29 Nov) | Passed |
| TC-SOS-09 | Emulator: rescuer opens the alert, *Aceptar incidente*, then *Despachado* | Incident assigned to the rescuer; history updated | Accepted at 14:01 and dispatched; history with three events (29 Nov) | Passed |
| TC-SOS-10 | Emulator: visitor opens *Ver estado* after the dispatch | *Rescatista en camino* with the same folio | As expected (29 Nov; also with RC1 on 27 Nov) | Passed |
| TC-SOS-11 | Panel: open the incident detail | *Asignado a* the rescuer; *Historial* ordered by time | As expected (29 Nov) | Passed |
| TC-SOS-12 | Rescuer app: *Cerrar incidente* through the user interface | Case closed with a result | Covered only by TC-SOS-07 at API level; not recorded through the app | Pending |

### 4.4 Offline persistence, reconnection and duplicates

| ID | Procedure | Expected result | Actual result | Status |
|---|---|---|---|---|
| TC-OFF-01 | Phone queue code: SOS offline, app closed and reopened, server back (Auto) | Delivered exactly once | As expected | Passed |
| TC-OFF-02 | The server stores the SOS but the answer is lost; the phone retries (Auto) | Same folio, no second incident | As expected | Passed |
| TC-OFF-03 | Visitor status follows the rescuer step by step (Auto) | Each step shown only after the server reports it | As expected | Passed |
| TC-OFF-04 | Late GPS fix (Auto) | Attached before delivery, erased from the phone afterwards | As expected | Passed |
| TC-OFF-05 | Status screens for saved, unreachable, timed-out and rejected requests (Auto) | No "received" or "accepted" step without a server report | As expected | Passed |
| TC-OFF-06 | Emulator, API stopped: send an SOS, then start the API with the app open (RC1) | *Alerta pendiente*, then delivery with the same request id | Delivered as MBM-0253; one row (27 Nov) | Passed |
| TC-OFF-07 | Emulator, airplane mode: send an SOS, then disable airplane mode (RC5) | Pending with a local id, then delivered | Pending as BC503D5A; delivered as MBM-0253 7 s after reconnection; one row (29 Nov) | Passed |
| TC-OFF-08 | Emulator: force-stop the app with a pending SOS and reopen it | Delivered on reopening | Delivered (26 Nov session) | Passed |
| TC-OFF-09 | USB fallback with `adb reverse` | App reaches the API at `127.0.0.1:4000` | Reached; without forwarding, no connection (27 Nov) | Passed |
| TC-OFF-10 | Battery saver, locked screen, router restart on real phones | Delivery when the app returns to the foreground | Not executed | Pending |

### 4.5 Offline maps and geographic synchronization

| ID | Procedure | Expected result | Actual result | Status |
|---|---|---|---|---|
| TC-MAP-01 | Both apps bundle the same base map; it covers every coordinate the API accepts; attribution kept (Auto) | All three conditions hold | As expected | Passed |
| TC-MAP-02 | Coordinates half-filled or outside the forest area (Auto) | Refused | Refused | Passed |
| TC-MAP-03 | Add aid points, risk zones and geographic references, then publish (Auto) | Published records reach the content pack; drafts never do | As expected | Passed |
| TC-MAP-04 | Delete unused points; try to delete points mentioned by incidents (Auto) | Unused ones deleted; referenced ones can only be retired (409) | As expected | Passed |
| TC-MAP-05 | Publish changes and repeat version checks (Auto) | Version and date change only on publication | As expected | Passed |
| TC-MAP-06 | Phone update detection: new, edited and removed records; add-then-delete; offline copy (Auto) | Correct notice; saved copy kept without the server | As expected | Passed |
| TC-MAP-07 | Rescuer app receives published references (Auto) | Published and placed points become pins; drafts do not | As expected | Passed |
| TC-MAP-08 | Emulator, fresh install, airplane mode, API stopped (RC2) | Forest base map with GPS position; pan and zoom work | As expected (27 Nov) | Passed |
| TC-MAP-09 | Emulator, airplane mode, content downloaded (RC2 and RC5) | The 240 OpenStreetMap paths over the base map; pan and zoom work | As expected (27 and 29 Nov) | Passed |
| TC-MAP-10 | Panel publishes a point; visitor connected (RC3 and RC5) | *Mapa actualizado* on the phone within seconds | 10–11 s with RC3 (28 Nov); 18 s with RC5 (29 Nov) | Passed |
| TC-MAP-11 | After TC-MAP-10: airplane mode, app force-stopped and reopened | The new point is still shown | As expected (28 Nov) | Passed |
| TC-MAP-12 | Rescuer app with a risk zone published, then deleted (RC4) | Notice in the inbox; pin on the map; "Retirado" after deletion | Notice after 19 s; "Retirado" after 11 s (28 Nov) | Passed |
| TC-MAP-13 | Base map performance on a mid-range physical phone | Smooth pan and zoom | Not executed | Pending |

### 4.6 Application functional tests

| ID | Procedure | Expected result | Actual result | Status |
|---|---|---|---|---|
| TC-VIS-01 | Visitor onboarding: *Comenzar*, permissions, *Completar configuración*, *Descargar mapa* | Home with position and server status | As expected (RC5, 29 Nov) | Passed |
| TC-VIS-02 | Visitor *Ajustes de la prueba*: write a server address, *Guardar*, check the status | "Escrita a mano en este teléfono", *Disponible* | As expected (29 Nov) | Passed |
| TC-RES-01 | Rescuer sign-in with a valid account and a custom server address | Inbox *Alertas* with the team and the last server check | As expected (29 Nov) | Passed |
| TC-RES-02 | Rescuer cold start with a saved session (RC2) | Opens on *Alertas* | **Failed:** "Ruta no encontrada" (28 Nov). Fixed in RC4 and retested: opens on *Alertas* | Failed, fixed |
| TC-ADM-01 | Panel render test of every route (Auto, `npm run check`) | 12 of 12 routes render | 12 of 12 | Passed |
| TC-ADM-02 | Panel in headless Edge: sign-in, incidents, detail, map management, publication | Pages load with server data; actions saved | As expected (29 Nov) | Passed |
| TC-ADM-03 | A person walks every panel page on another computer of the local network | Usable from `http://<laptop-ip>:5173` | Not executed | Pending |

### 4.7 Security and error handling

| ID | Procedure | Expected result | Actual result | Status |
|---|---|---|---|---|
| TC-SEC-01 | CORS policy `private` (Auto) | Local pages allowed; public websites refused | As expected | Passed |
| TC-SEC-02 | Network capture of the emulator during an SOS (RC1) | Connections only to the laptop's API | Only `10.0.2.2:4000`; no public IP contacted (27 Nov) | Passed |
| TC-SEC-03 | Source guard against new remote hosts (`verify-all`) | Build fails if a screen loads remote fonts, scripts or images | Guard verified by injecting a remote font import (27 Nov) | Passed |
| TC-SEC-04 | Windows firewall rule parser (Auto) | Spanish and English output read; block rules win | As expected | Passed |
| TC-SEC-05 | Seed passwords documented consistently (Auto) | `.env.example` and README agree | As expected | Passed |
| TC-ERR-01 | Visitor app when the server rejects the request (Auto, presentation code) | "El servidor no aceptó la solicitud", no false confirmation | As expected | Passed |
| TC-ERR-02 | Panel smoke test from a lowercase drive path | Renders all pages | **Failed** intermittently (React loaded twice; an environment issue). `verify-all` fixed to use the real path (29 Nov) | Failed, fixed |
| TC-ERR-03 | Visitor error copy when the server did not confirm (RC1 review) | Must not claim that emergency staff were notified | **Failed:** the text mentioned emergency personnel. Corrected before RC1 | Failed, fixed |
| TC-ERR-04 | Start script (`scripts/start-local.ps1`) with MariaDB stopped, and again without installed dependencies | Stops with the instruction to start MySQL in XAMPP, or to run `npm install` | As expected (27 Nov) | Passed |

### 4.8 Physical phones and future transports

| ID | Procedure | Expected result | Actual result | Status |
|---|---|---|---|---|
| TC-DEV-01 to 28 | Device checklist with two Android phones, a router without internet and the server laptop: installation, real GPS outdoors and under trees, Wi-Fi without internet and mobile data, two phones accepting at once, battery saver and locked screen, airplane mode, map updates and battery use | Same results as on the emulator; times and GPS accuracy recorded | Not executed | Pending |
| TC-LORA-01 | SOS through BLE and LoRa | Not defined | The function does not exist | Not applicable |

## 5. Overall results

| Area | Result |
|---|---|
| Automated suite (`npm test`, 1 Dec 2026) | 57 of 57 passed, 0 failed |
| Repository checks (`verify-all`, 1 Dec 2026) | 11 of 11 passed: source guards (29 files), type checks, lint, API suite, panel render test and build, Android bundles of both apps |
| End-to-end on the emulator (27–29 Nov 2026) | Every executed case passed after the fixes listed below |
| Physical phones | 0 cases executed |
| LoRa and BLE | Not implemented |

**Defects found during testing**

| Defect | Found by | Resolution |
|---|---|---|
| Rescuer cold start opened "Ruta no encontrada" | TC-RES-02 (RC2) | Fixed in RC4; retested |
| Visitor error text implied that emergency staff had been notified | TC-ERR-03 | Text corrected in RC1 |
| Panel smoke test failed from lowercase drive paths | TC-ERR-02 | `verify-all` uses the real path |

**Known open issues (cosmetic):** the native splash screens still use the previous colours,
and one event text in the rescuer history comes from the database with a middle dot
separator.

## 6. Limitations and pending work

1. **No physical device testing.** The next step is the device checklist with two Android
   phones, a router without internet and the server laptop, including real GPS accuracy
   under tree cover and Android's behaviour on Wi-Fi without internet.
2. **Emulator conditions differ from the field.** Blocking public DNS is not the same as a
   router without WAN, and simulated GPS hides acquisition time and precision.
3. **Rate limits are untested** and stored in memory, so they reset when the API restarts.
4. **Traffic is plain HTTP** on the local network. Tokens and coordinates could be read by
   anyone on that network; HTTPS is required before any real deployment.
5. **Delivery only while the app is open.** A pending SOS is not retried in the background.
6. **Panel usability** has not been evaluated by park staff.
7. **LoRa** requires hardware selection, a compact message format and field coverage
   measurements before any test can be designed.
