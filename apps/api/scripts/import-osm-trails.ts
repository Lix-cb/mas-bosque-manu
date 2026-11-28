// Builds db/geo/la-primavera.geojson from OpenStreetMap: the boundary of the
// "Área de Protección de Flora y Fauna La Primavera" and the paths and tracks inside it.
//
//   npm run geo:import                     download from Overpass and rebuild the file
//   npm run geo:import -- --from <folder>  use ways.json and boundary.json saved earlier
//
// The data is © OpenStreetMap contributors, licensed under the ODbL. The output keeps
// that notice in its metadata and every map that shows it must display the attribution.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { API_ROOT } from '../src/config.ts';

const BOUNDARY_RELATION = 7785643;
// South, west, north, east: generous box around the protected area.
const BBOX = '20.55,-103.72,20.80,-103.44';
const OVERPASS_URLS = (process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter,https://maps.mail.ru/osm/tools/overpass/api/interpreter')
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean);
const SIMPLIFY_METERS = 3;
const TARGET = path.join(API_ROOT, 'db', 'geo', 'la-primavera.geojson');

type LatLon = { lat: number; lon: number };
type OverpassWay = { type: 'way'; id: number; tags?: Record<string, string>; geometry: LatLon[] };
type OverpassRelation = {
  type: 'relation';
  id: number;
  tags?: Record<string, string>;
  members: { type: string; role: string; geometry?: LatLon[] }[];
};
type OverpassResponse<T> = { osm3s?: { timestamp_osm_base?: string }; elements: T[] };

async function overpass<T>(query: string): Promise<OverpassResponse<T>> {
  for (const url of OVERPASS_URLS) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'trail-import/1.0' },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(120_000),
      });
      const text = await response.text();
      if (response.ok && text.trimStart().startsWith('{')) return JSON.parse(text) as OverpassResponse<T>;
      console.warn(`${url} respondió ${response.status}; probando el siguiente servidor.`);
    } catch (error) {
      console.warn(`${url} no respondió (${error instanceof Error ? error.message : error}).`);
    }
  }
  throw new Error('Ningún servidor Overpass respondió. Intenta más tarde o usa --from.');
}

async function load(): Promise<{ ways: OverpassResponse<OverpassWay>; boundary: OverpassResponse<OverpassRelation> }> {
  const fromIndex = process.argv.indexOf('--from');
  if (fromIndex > 0) {
    const folder = process.argv[fromIndex + 1];
    return {
      ways: JSON.parse(await readFile(path.join(folder, 'ways.json'), 'utf8')),
      boundary: JSON.parse(await readFile(path.join(folder, 'boundary.json'), 'utf8')),
    };
  }
  console.log('Descargando de OpenStreetMap (Overpass)…');
  const boundary = await overpass<OverpassRelation>(`[out:json][timeout:60];relation(${BOUNDARY_RELATION});out geom;`);
  const ways = await overpass<OverpassWay>(
    `[out:json][timeout:120];way["highway"~"^(path|track|footway|bridleway|cycleway)$"](${BBOX});out tags geom;`,
  );
  return { ways, boundary };
}

/** Joins the outer member ways of the relation into one closed ring. */
function outerRing(relation: OverpassRelation): LatLon[] {
  const parts = relation.members
    .filter((member) => member.type === 'way' && member.role !== 'inner' && member.geometry?.length)
    .map((member) => [...(member.geometry as LatLon[])]);
  if (parts.length === 0) throw new Error('La relación del área protegida no trae geometría.');
  const ring = parts.shift() as LatLon[];
  const same = (a: LatLon, b: LatLon) => a.lat === b.lat && a.lon === b.lon;
  while (parts.length > 0) {
    const end = ring[ring.length - 1];
    const index = parts.findIndex((part) => same(part[0], end) || same(part[part.length - 1], end));
    if (index < 0) break;
    const [part] = parts.splice(index, 1);
    ring.push(...(same(part[0], end) ? part.slice(1) : part.reverse().slice(1)));
  }
  return ring;
}

function inside(point: LatLon, ring: LatLon[]): boolean {
  let result = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i];
    const b = ring[j];
    if (a.lat > point.lat !== b.lat > point.lat && point.lon < ((b.lon - a.lon) * (point.lat - a.lat)) / (b.lat - a.lat) + a.lon) {
      result = !result;
    }
  }
  return result;
}

/** Douglas-Peucker in meters, using an equirectangular projection (fine at this scale). */
function simplify(points: LatLon[], tolerance: number): LatLon[] {
  if (points.length < 3) return points;
  const k = Math.cos((points[0].lat * Math.PI) / 180);
  const xy = points.map((p) => ({ x: p.lon * 111_320 * k, y: p.lat * 110_574 }));
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = keep[points.length - 1] = true;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop() as [number, number];
    let maxDistance = 0;
    let index = -1;
    const a = xy[first];
    const b = xy[last];
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    for (let i = first + 1; i < last; i += 1) {
      const distance = Math.abs((b.y - a.y) * xy[i].x - (b.x - a.x) * xy[i].y + b.x * a.y - b.y * a.x) / length;
      if (distance > maxDistance) {
        maxDistance = distance;
        index = i;
      }
    }
    if (index > 0 && maxDistance > tolerance) {
      keep[index] = true;
      stack.push([first, index], [index, last]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

const round = (value: number) => Math.round(value * 1e5) / 1e5;
const toPosition = (point: LatLon) => [round(point.lon), round(point.lat)];

const { ways, boundary } = await load();
const relation = boundary.elements.find((element) => element.type === 'relation');
if (!relation) throw new Error(`No se encontró la relación ${BOUNDARY_RELATION}.`);
const ring = outerRing(relation);

let points = 0;
const trails = ways.elements
  .filter((way) => way.type === 'way' && way.geometry?.length > 1)
  // Kept when most of the way lies inside the protected area (drops the city streets at the edge).
  .filter((way) => way.geometry.filter((point) => inside(point, ring)).length / way.geometry.length >= 0.5)
  .map((way) => {
    const geometry = simplify(way.geometry, SIMPLIFY_METERS);
    points += geometry.length;
    const tags = way.tags ?? {};
    return {
      type: 'Feature' as const,
      properties: {
        id: `osm-way-${way.id}`,
        kind: 'camino',
        name: tags.name ?? null,
        highway: tags.highway,
        mtbScale: tags['mtb:scale'] ?? null,
        surface: tags.surface ?? null,
        access: tags.access ?? null,
      },
      geometry: { type: 'LineString' as const, coordinates: geometry.map(toPosition) },
    };
  });

const collection = {
  type: 'FeatureCollection',
  metadata: {
    name: 'Bosque La Primavera · caminos y límite',
    source: 'OpenStreetMap',
    attribution: '© OpenStreetMap contributors',
    license: 'ODbL-1.0',
    licenseUrl: 'https://opendatacommons.org/licenses/odbl/1-0/',
    copyrightUrl: 'https://www.openstreetmap.org/copyright',
    osmBaseTimestamp: ways.osm3s?.timestamp_osm_base ?? null,
    generatedAt: new Date().toISOString(),
    note: 'Caminos registrados por la comunidad de OpenStreetMap, sin validar por Más Bosque Manu. No son rutas de evacuación.',
    boundaryRelation: BOUNDARY_RELATION,
  },
  features: [
    {
      type: 'Feature',
      properties: { id: `osm-relation-${relation.id}`, kind: 'limite', name: relation.tags?.name ?? 'La Primavera' },
      geometry: { type: 'Polygon', coordinates: [simplify(ring, 15).map(toPosition)] },
    },
    ...trails,
  ],
};

await writeFile(TARGET, `${JSON.stringify(collection)}\n`, 'utf8');
const named = trails.filter((trail) => trail.properties.name).length;
console.log(
  `Se escribió ${path.relative(process.cwd(), TARGET)}: ${trails.length} caminos (${named} con nombre), ${points} puntos, ` +
    `${Math.round(JSON.stringify(collection).length / 1024)} KB.`,
);
