# Geographic data

## `la-primavera.geojson`

Boundary of the *Área de Protección de Flora y Fauna La Primavera* (OSM relation
[7785643](https://www.openstreetmap.org/relation/7785643)) and the paths (`highway=path`)
and tracks (`highway=track`) that lie mostly inside it.

| | |
|---|---|
| Source | [OpenStreetMap](https://www.openstreetmap.org), via the Overpass API |
| Attribution | **© OpenStreetMap contributors** — must be visible on every map that shows this data |
| License | [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| Extract date | `metadata.osmBaseTimestamp` inside the file |
| Processing | Ways kept when ≥ 50 % of their points are inside the boundary; simplified to 3 m; coordinates rounded to 5 decimals (~1 m) |

The file is a derivative database of OpenStreetMap, so it stays under the ODbL: anyone
who receives it (for example, inside the visitor app's offline download) may reuse it
under the same license.

The paths were mapped by the OpenStreetMap community. Más Bosque Manu has **not**
validated them: they are not evacuation routes and some may be closed (one is named
"PISTA CERRADA"). Improvements belong in OpenStreetMap itself, so they also reach other
apps; then run the import again.

Regenerate with:

```powershell
npm run geo:import
```

## Offline base map of the phone apps

`apps/visitor/assets/map/la-primavera.pmtiles` and the identical file in
`apps/rescuer/assets/map/` are an extract of the [Protomaps basemap](https://docs.protomaps.com/basemaps/downloads):
vector tiles (MVT) of OpenStreetMap data with roads, paths, water, vegetation, buildings
and place names. They are packed into the APKs, so the maps work with no network.

| | |
|---|---|
| Source | A Protomaps daily build, `https://build.protomaps.com/<YYYYMMDD>.pmtiles` (the build, basemap version and date are in the file's metadata, `mbm_extract`) |
| Area | The bounding box of `la-primavera.geojson` plus 0.06° (about 6 km): one hundredth of a degree more than the area where the API accepts coordinates |
| Zoom | 0 to 15 (1,214 tiles); the apps enlarge level 15 up to 18 |
| Size | About 5.3 MB |
| Attribution | **Protomaps © OpenStreetMap**: OpenStreetMap attribution is required on every map; Natural Earth and Daylight data at low zooms need none |
| License | The tiles are an ODbL *Produced Work* of OpenStreetMap; the Protomaps code is BSD-3 and its map styles CC0 |

Regenerate with (needs internet; downloads about 7 MB, never the whole planet file):

```powershell
npm run geo:basemap               # latest daily build
npm run geo:basemap -- 20261127   # a given day
```

The script reads only the byte ranges of the tiles it needs, rereads the new file with
the `pmtiles` library and compares every tile with the source before writing. Rebuild
the APKs afterwards (`npx expo prebuild` copies the file into the Android project).
