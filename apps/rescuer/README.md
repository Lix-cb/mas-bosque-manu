# Más Bosque Manu · Rescatista

Rescuer mobile app. Expo Router · React Native · TypeScript.

**Screens:** R01–R09 from our Stage 2 Figma design, plus the Casos and Perfil tabs.

- **Sign in** with a rescuer account; the session token is kept in the phone's secure
  storage and restored when the app opens. Disabled accounts are signed out.
- **Inbox** refreshed from the API every few seconds: unassigned incidents and the ones
  this account may see.
- **Accept, update and close** incidents; the API validates each step and records it.
  Changes the server did not confirm wait in R08 and are retried without duplicates.
- **Maps (R04 and Mapa tab):** Leaflet in a WebView, with the visitor's GPS fix (red)
  and the reference point (orange) when it has coordinates. The APK carries an offline
  base map of the forest (`assets/map/la-primavera.pmtiles`, Protomaps © OpenStreetMap)
  that needs no network; Expo Go uses the online OpenStreetMap tiles. The forest's paths
  are downloaded from the API once a day and kept on the phone. The base map file is
  rebuilt with `npm run geo:basemap` in `apps/api`; `plugins/with-offline-basemap.js`
  copies it into the APK at `npx expo prebuild`.
- **Park references on the maps:** the trails, kits, aid points, risk zones, accesses
  and signs the admin publishes come from the visitor's content pack, are checked every
  ~15 s while the server is in reach (also before signing in) and kept on the phone for
  offline use. They are drawn as smaller pins under the incidents, with a legend; a tap
  shows the details (a kit's stock, a risk zone's description). After an update,
  *Mapa actualizado* appears in the inbox and on the Mapa tab until dismissed.

## Run

```powershell
npm install
npx expo start --port 8082   # port 8082 so it can run next to the visitor app
npm run start:offline        # same port, for a laptop without internet
```

Test accounts: `rescate.alfa@bosque.test` and `rescate.bravo@bosque.test` (password in
the root README). The API address can be changed on the sign-in screen or in *Perfil*.

Standalone APK (no Expo Go, no Metro): see the root README, *Standalone Android build*.
`plugins/with-cleartext-http.js` lets the release build call the API over plain HTTP on
the local network.

## Check

```powershell
npm run typecheck
npm run lint
npx expo export --platform android
```

## Structure

```text
src/
├── app/            Navigation (Expo Router): protected root stack, (tabs), incidente/[id]/…
├── screens/        auth/, alerts/, incident/, map/, cases/, profile/, sync/
├── components/     Operations header, UI kit, incident card, cycle, timeline, plan, map/ (Leaflet), server settings,
│                   park-references.tsx (map update notice, reference card, legend)
├── services/       api.ts (HTTP client), server.ts, storage.ts (secure token, pending changes, references),
│                   content-pack.ts (park references and their pins), pack-changes.ts (same file as the visitor's)
├── context/        app-state.tsx (session, inbox, pending changes, park references)
├── constants/      theme.ts, incident-status.ts, format.ts
├── types/          models.ts
└── hooks/          use-app-state.ts, use-incident-detail.ts, use-geo.ts (stored paths layer)
```

Project documentation: [`../../README.md`](../../README.md).
