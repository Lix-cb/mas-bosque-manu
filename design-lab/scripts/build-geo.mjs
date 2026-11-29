// Builds src/shared/park-geo.ts from the project's own map data:
//   - apps/api/db/geo/la-primavera.geojson: paths and tracks (© OpenStreetMap contributors, ODbL 1.0)
//   - apps/visitor/assets/map/la-primavera.pmtiles: the offline base map packed in the APKs
//     (Protomaps © OpenStreetMap): protected area, water, roads, built-up land, localities.
// Coordinates become metres on a local plane (origin: north-west corner of the paths),
// lines are simplified and every sample place of the lab scenario is snapped to a real
// path vertex so the maps look like the park.
//
//   node scripts/build-geo.mjs [--preview <file.html>]

import { openSync, readFileSync, readSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';
import { PMTiles } from 'pmtiles';

const here = dirname(fileURLToPath(import.meta.url));
const source = resolve(here, '../../apps/api/db/geo/la-primavera.geojson');
const basemap = resolve(here, '../../apps/visitor/assets/map/la-primavera.pmtiles');
const target = resolve(here, '../src/shared/park-geo.ts');

// Local plane from the extent of the OSM paths.

const geo = JSON.parse(readFileSync(source, 'utf8'));
const lines = geo.features.filter((feature) => feature.geometry.type === 'LineString');

let lonMin = 180;
let lonMax = -180;
let latMin = 90;
let latMax = -90;
for (const feature of lines) {
  for (const [lon, lat] of feature.geometry.coordinates) {
    lonMin = Math.min(lonMin, lon);
    lonMax = Math.max(lonMax, lon);
    latMin = Math.min(latMin, lat);
    latMax = Math.max(latMax, lat);
  }
}

const latMid = (latMin + latMax) / 2;
const mPerDegLon = 111320 * Math.cos((latMid * Math.PI) / 180);
const mPerDegLat = 110574;
const project = ([lon, lat]) => [(lon - lonMin) * mPerDegLon, (latMax - lat) * mPerDegLat];
const unproject = ([x, y]) => [lonMin + x / mPerDegLon, latMax - y / mPerDegLat];
const size = project([lonMax, latMin]);

// Base layers are kept within this frame around the paths (metres).
const PAD = 3500;
const frame = { x0: -PAD, y0: -PAD, x1: size[0] + PAD, y1: size[1] + PAD };

function simplify(points, tolerance) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = points[a];
    const [bx, by] = points[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    let worst = -1;
    let worstDist = 0;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = points[i];
      const d = len === 0 ? Math.hypot(px - ax, py - ay) : Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
      if (d > worstDist) {
        worstDist = d;
        worst = i;
      }
    }
    if (worstDist > tolerance && worst > 0) {
      keep[worst] = 1;
      stack.push([a, worst], [worst, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

const r = (n) => Math.round(n);
const toD = (points, close = false) =>
  points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${r(x)} ${r(y)}`).join('') + (close ? 'Z' : '');
const boxOf = (points) => {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(r);
};

// Paths and tracks.

const paths = [];
const vertices = [];
for (const feature of lines) {
  const line = simplify(feature.geometry.coordinates.map(project), 4);
  const index = paths.length;
  paths.push({ d: toD(line), track: feature.properties.highway === 'track', box: boxOf(line) });
  for (const p of line) vertices.push({ x: p[0], y: p[1], path: index });
}

// Base map layers from the PMTiles packed in the APKs.

const fd = openSync(basemap, 'r');
const tiles = new PMTiles({
  getKey: () => basemap,
  getBytes: async (offset, length) => {
    const buf = Buffer.alloc(length);
    readSync(fd, buf, 0, length, offset);
    return { data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + length) };
  },
});

const lon2tile = (lon, z) => ((lon + 180) / 360) * 2 ** z;
const lat2tile = (lat, z) =>
  ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z;
const tile2lon = (tx, z) => (tx / 2 ** z) * 360 - 180;
const tile2lat = (ty, z) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * ty) / 2 ** z))) * 180) / Math.PI;

const [fLon0, fLat0] = unproject([frame.x0, frame.y0]);
const [fLon1, fLat1] = unproject([frame.x1, frame.y1]);

async function scan(z, visit) {
  for (let tx = Math.floor(lon2tile(fLon0, z)); tx <= Math.floor(lon2tile(fLon1, z)); tx++) {
    for (let ty = Math.floor(lat2tile(fLat0, z)); ty <= Math.floor(lat2tile(fLat1, z)); ty++) {
      const tile = await tiles.getZxy(z, tx, ty);
      if (!tile) continue;
      const vt = new VectorTile(new Pbf(new Uint8Array(tile.data)));
      for (const [layerName, layer] of Object.entries(vt.layers)) {
        const extent = layer.extent;
        const toPlane = ({ x, y }) => project([tile2lon(tx + x / extent, z), tile2lat(ty + y / extent, z)]);
        for (let i = 0; i < layer.length; i++) visit(layerName, layer.feature(i), toPlane, extent);
      }
    }
  }
}

// The base map has no polygon for the protected area itself (only a label point),
// and the project's geojson boundary is empty, so no boundary is drawn.
const layers = { urban: [], water: [], rivers: [], roads: [], localities: [] };
const URBAN = new Set(['residential', 'commercial', 'industrial', 'retail']);
// Major roads are only kept near the forest; highways anywhere in the frame.
const NEAR = 1500;
const nearPaths = (box) => box[2] > -NEAR && box[0] < size[0] + NEAR && box[3] > -NEAR && box[1] < size[1] + NEAR;

await scan(13, (layerName, feature, toPlane) => {
  const kind = String(feature.properties.kind ?? '');
  let bucket = null;
  if (layerName === 'landuse' && URBAN.has(kind)) bucket = 'urban';
  else if (layerName === 'water' && feature.type === 3 && kind === 'water') bucket = 'water';
  else if (layerName === 'water' && feature.type === 2 && kind === 'river') bucket = 'rivers';
  else if (layerName === 'roads' && (kind === 'highway' || kind === 'major_road')) bucket = 'roads';
  else if (layerName === 'places' && kind === 'locality') bucket = 'localities';
  if (!bucket) return;

  const geometry = feature.loadGeometry();
  if (bucket === 'localities') {
    const [x, y] = toPlane(geometry[0][0]);
    if (x > frame.x0 && x < frame.x1 && y > frame.y0 && y < frame.y1) {
      layers.localities.push({ name: String(feature.properties.name ?? ''), x: r(x), y: r(y) });
    }
    return;
  }
  for (const ring of geometry) {
    const plane = simplify(ring.map(toPlane), bucket === 'roads' ? 15 : 10);
    if (plane.length < 2) continue;
    if (feature.type === 3) {
      layers[bucket].push(toD(plane, true));
      continue;
    }
    const entry = { d: toD(plane), box: boxOf(plane) };
    if (bucket === 'roads') {
      entry.highway = kind === 'highway';
      if (!entry.highway && !nearPaths(entry.box)) continue;
    }
    if (bucket === 'rivers') entry.name = String(feature.properties.name ?? '');
    layers[bucket].push(entry);
  }
});

// Deduplicate localities that appear in several tiles.
const localities = [...new Map(layers.localities.map((p) => [p.name, p])).values()];

// Lab scenario.

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Compass bearing from a to b in degrees (0 = north).
const bearing = (a, b) => ((Math.atan2(b.x - a.x, a.y - b.y) * 180) / Math.PI + 360) % 360;

function snap(x, y) {
  let best = null;
  for (const v of vertices) {
    const d = Math.hypot(v.x - x, v.y - y);
    if (!best || d < best.d) best = { ...v, d };
  }
  return best;
}

// Place a point on a real path, at `metres` from `from` and close to `deg`.
function around(from, metres, deg, slack = 60) {
  let best = null;
  for (const v of vertices) {
    const d = dist(from, v);
    if (Math.abs(d - metres) > slack) continue;
    const off = Math.abs(((bearing(from, v) - deg + 540) % 360) - 180);
    const score = off + Math.abs(d - metres) / 4;
    if (!best || score < best.score) best = { ...v, score };
  }
  if (!best) throw new Error(`No vertex ${metres} m at ${deg}°`);
  return best;
}

// Seed coordinate of "Kit médico — Sendero La Mesa" (apps/api/db/seed/seed.sql).
const kitLaMesa = snap(...project([-103.5586, 20.6511]));
const visitor = around(kitLaMesa, 420, 225, 40); // the kit lies about 420 m to the north-east
const scenario = {
  visitor,
  places: {
    kitLaMesa,
    senalM03: around(visitor, 160, 300, 40),
    riesgoLadera: around(visitor, 650, 110, 60),
    senalM07: around(visitor, 1150, 70, 120),
    senalM12: around(visitor, 2400, 20, 200),
    miradorTepopote: around(visitor, 1650, 160, 200),
    accesoNorte: around(visitor, 3100, 350, 300),
  },
};
scenario.places.kitNorte = around(scenario.places.accesoNorte, 120, 90, 80);
scenario.places.auxilioNorte = around(scenario.places.accesoNorte, 260, 200, 120);
scenario.incidents = {
  'MBM-0253': around(scenario.places.senalM07, 90, 40, 60),
  'MBM-0251': around(kitLaMesa, 380, 70, 80),
  'MBM-0250': around(visitor, 1500, 250, 200),
  'MBM-0249': around(scenario.places.accesoNorte, 180, 160, 100),
};
scenario.rescuer = around(scenario.places.accesoNorte, 60, 270, 60);

// Output.

const point = (v) => {
  const [lon, lat] = unproject([v.x, v.y]);
  return `{ x: ${r(v.x)}, y: ${r(v.y)}, lat: ${lat.toFixed(5)}, lon: ${lon.toFixed(5)} }`;
};
const block = (obj) =>
  Object.entries(obj)
    .map(([key, v]) => `    ${/^[a-z]\w*$/i.test(key) ? key : `'${key}'`}: ${point(v)},`)
    .join('\n');

const out = `// Generated by scripts/build-geo.mjs. Do not edit by hand.
// Paths: apps/api/db/geo/la-primavera.geojson, © OpenStreetMap contributors (ODbL 1.0).
// Base layers: apps/visitor/assets/map/la-primavera.pmtiles, Protomaps © OpenStreetMap.
// Metres on a local plane; origin at the north-west corner of the paths' extent.

export type GeoPoint = { x: number; y: number; lat: number; lon: number };
export type Box = readonly [number, number, number, number];
export type ParkPath = { d: string; track: boolean; box: Box };
export type BaseLine = { d: string; box: Box };

export const PARK_SIZE = { width: ${r(size[0])}, height: ${r(size[1])} } as const;
export const GEO_FRAME = { x0: ${frame.x0}, y0: ${frame.y0}, x1: ${r(frame.x1)}, y1: ${r(frame.y1)} } as const;

/** Local plane: x = (lon - lonMin) * mPerDegLon, y = (latMax - lat) * mPerDegLat. */
export const GEO_PLANE = { lonMin: ${lonMin}, latMax: ${latMax}, mPerDegLon: ${mPerDegLon.toFixed(3)}, mPerDegLat: ${mPerDegLat} } as const;

export const URBAN_D = '${layers.urban.join('')}';
export const WATER_D = '${layers.water.join('')}';

export const RIVERS: readonly (BaseLine & { name: string })[] = [
${layers.rivers.map((l) => `  { d: '${l.d}', box: [${l.box.join(', ')}], name: ${JSON.stringify(l.name)} },`).join('\n')}
];

export const ROADS: readonly (BaseLine & { highway: boolean })[] = [
${layers.roads.map((l) => `  { d: '${l.d}', box: [${l.box.join(', ')}], highway: ${l.highway} },`).join('\n')}
];

export const LOCALITIES: readonly { name: string; x: number; y: number }[] = [
${localities.map((p) => `  { name: ${JSON.stringify(p.name)}, x: ${p.x}, y: ${p.y} },`).join('\n')}
];

export const PATHS: readonly ParkPath[] = [
${paths.map((p) => `  { d: '${p.d}', track: ${p.track}, box: [${p.box.join(', ')}] },`).join('\n')}
];

/** Sample positions of the lab scenario, snapped to real path vertices. */
export const SCENARIO = {
  visitor: ${point(scenario.visitor)},
  rescuer: ${point(scenario.rescuer)},
  places: {
${block(scenario.places)}
  },
  incidents: {
${block(scenario.incidents)}
  },
} as const;
`;

writeFileSync(target, out);
const kb = (Buffer.byteLength(out) / 1024).toFixed(0);
console.log(
  `park-geo.ts: ${paths.length} paths, ${layers.urban.length} urban, ` +
    `${layers.water.length} water, ${layers.rivers.length} rivers, ${layers.roads.length} roads, ${localities.length} localities, ${kb} KB`,
);
for (const [name, v] of Object.entries({ ...scenario.places, ...scenario.incidents, rescuer: scenario.rescuer })) {
  console.log(`${name.padEnd(16)} ${String(r(dist(visitor, v))).padStart(5)} m  ${r(bearing(visitor, v))}°`);
}

// Debug preview for checking the geometry by eye.
const previewAt = process.argv.indexOf('--preview');
if (previewAt > 0) {
  const marks = Object.entries({ visitor, ...scenario.places, ...scenario.incidents, rescuer: scenario.rescuer })
    .map(([name, v]) => `<circle cx="${r(v.x)}" cy="${r(v.y)}" r="50" fill="red"/><text x="${r(v.x) + 70}" y="${r(v.y)}" font-size="140">${name}</text>`)
    .join('');
  const vb = `${frame.x0} ${frame.y0} ${r(frame.x1 - frame.x0)} ${r(frame.y1 - frame.y0)}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="1600">
<path d="${layers.urban.join('')}" fill="#ddd"/>
<path d="${layers.water.join('')}" fill="#8cf"/>${layers.rivers.map((l) => `<path d="${l.d}" fill="none" stroke="#39f" stroke-width="30"/>`).join('')}
${layers.roads.map((l) => `<path d="${l.d}" fill="none" stroke="${l.highway ? '#c33' : '#999'}" stroke-width="${l.highway ? 50 : 25}"/>`).join('')}
${paths.map((p) => `<path d="${p.d}" fill="none" stroke="${p.track ? '#a60' : '#222'}" stroke-width="${p.track ? 14 : 8}"/>`).join('')}
${localities.map((p) => `<text x="${p.x}" y="${p.y}" font-size="260" fill="#555">${p.name}</text>`).join('')}${marks}</svg>`;
  writeFileSync(process.argv[previewAt + 1], `<!doctype html><meta charset="utf-8"><body style="margin:0">${svg}</body>`);
}
