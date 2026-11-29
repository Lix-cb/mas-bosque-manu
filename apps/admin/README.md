# Más Bosque Manu · Administración

Admin web panel. Vite · React · React Router · TypeScript.

**Screens:** A01–A09 from our Stage 2 Figma design, plus the incident detail page and a
not-found page. Everything is read from and saved to the project API.

- Dashboard, charts and reports computed from the database; CSV export with the selected
  period and status.
- Incidents: table with filters and search, phone/radio reports, assignment, status
  changes and full history.
- Staff accounts and teams, trails/places/signs/kits, safety content (drafts stay
  private), settings and audit log.
- Maps with Leaflet + OpenStreetMap: in *Mapas y puntos* trails, places (kits, aid
  points, risk zones, accesses, viewpoints, geographic references) and signs are added
  by clicking the map (only positions checked in the field), edited, published, retired
  or deleted; *Publicar cambios* publishes all drafts at once and the page shows the
  version visitors download and when it was published. The incident detail shows the
  visitor's GPS fix and the reference point.

## Run

```powershell
npm install
npm run dev        # http://localhost:5173 (also http://<laptop-ip>:5173 on the network)
```

Sign in with `admin@bosque.test` (password in the root README). The panel calls the API
on the same host, port 4000; set `VITE_API_URL` in `.env` only if it runs elsewhere.

## Check

```powershell
npm run check      # tsc -b, ESLint and the render smoke test
npm run build      # production build
npm run smoke      # renders the 12 routes with react-dom/server
```

## Structure

```text
src/
├── navigation/     app-routes.tsx: route tree, LoginGate and RequireSession
├── pages/          One page per screen (A01–A09) + shared page styles
├── components/     AdminShell, UI kit, incident chart, Leaflet map, illustrative plan (+ CSS Modules)
├── services/       api.ts (HTTP client, CSV download, action ids)
├── context/        session-context.ts, session-provider.tsx
├── hooks/          use-session.ts, use-api.ts (load + periodic refresh)
├── constants/      incident-status.ts (labels, tones, date formats)
├── types/          models.ts
└── index.css       Design tokens as CSS custom properties
scripts/
└── render-smoke.mjs
```

Project documentation: [`../../README.md`](../../README.md).
