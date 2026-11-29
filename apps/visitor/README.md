# Más Bosque Manu · Visitante

Visitor mobile app. Expo Router · React Native · TypeScript.

**Screens:** V01–V14 from our Stage 2 Figma design. Visitors never sign in.

- **SOS:** saved on the phone first, then sent to the project API with the same id on
  every retry. V08 shows what is confirmed: saved on this phone, received by the server
  (folio) and accepted by a rescuer.
- **Location:** foreground GPS with accuracy and time; never blocks the SOS. Without a
  fix, a reference from the downloaded catalog can be picked by hand.
- **Offline content:** trails, places (kits, aid points, risk zones, accesses,
  viewpoints, geographic references), signs and tips published from the admin panel,
  stored on the phone (V11–V14). While the park server is in reach the app checks the
  published version every ~20 s and downloads changes; *Mapa actualizado* (Home and map)
  lists what changed, risk zones first, until dismissed. Home and the map show when the
  park published the information the phone has.
- **Map (V11, V12):** Leaflet in a WebView. The APK carries an offline base map of the
  forest (`assets/map/la-primavera.pmtiles`, Protomaps © OpenStreetMap) and shows it
  with no network, also before any content is downloaded; Expo Go uses the online
  OpenStreetMap tiles instead. The forest's paths and the points come with the content
  download and show offline. With GPS allowed, the visitor's position and straight-line
  distance to each kit are shown. Copies saved before the maps existed show the
  illustrative plan.

## Run

```powershell
npm install
npx expo start         # scan the QR code with Expo Go
npm run start:offline  # same, for a laptop without internet
```

The API address is found automatically (the laptop running Expo, port 4000). To change
it, tap the amber strip → *Servidor del parque*, or copy `.env.example` to `.env`.

Standalone APK (no Expo Go, no Metro): see the root README, *Standalone Android build*.
`plugins/with-cleartext-http.js` lets the release build call the API over plain HTTP on
the local network.

## Check

```powershell
npm run typecheck
npm run lint
npx expo export --platform android
```

After updating `leaflet`, `pmtiles` or `protomaps-leaflet`, run `npm run map:assets` to
regenerate `src/components/map/leaflet-assets.ts` (their code embedded in the map page).
The base map file is rebuilt from `apps/api` with `npm run geo:basemap`;
`plugins/with-offline-basemap.js` copies it into the APK at `npx expo prebuild`.

## Structure

```text
src/
├── app/            Navigation (Expo Router): root stack, (tabs), sos/, kit/[id], ajustes
├── screens/        onboarding/, home/, sos/, map/, tips/, settings/
├── components/     Buttons, cards, notices, fields, plan, tab bar; map/ (Leaflet page, WebView/iframe)
├── services/       sos-outbox (queue + transport), content-pack, pack-changes, location, geo-utils, server, storage
├── context/        app-state.tsx (reachability, outbox, content, location)
├── data/           report-presentation.ts (V08 texts from the real request state)
├── constants/      theme.ts, reference-categories.ts
├── types/          models.ts
└── hooks/          use-app-state.ts
```

Project documentation: [`../../README.md`](../../README.md).
