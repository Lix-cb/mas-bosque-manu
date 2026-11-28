// Builds the offline base map bundled in the visitor and rescuer apps: an extract of the
// Protomaps basemap (OpenStreetMap data, ODbL) around Bosque La Primavera, written as a
// PMTiles file. Only the byte ranges of the needed tiles are downloaded from the daily
// build; the planet file is never downloaded. Needs internet. The result is read back
// and compared tile by tile with the source before anything is written to the apps.
//
//   npm run geo:basemap                 latest daily build
//   npm run geo:basemap -- 20261127     a given build (YYYYMMDD)
//
// Output: apps/visitor/assets/map/la-primavera.pmtiles and the same file in apps/rescuer.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

import {
  PMTiles,
  bytesToHeader,
  findTile,
  readVarint,
  tileIdToZxy,
  zxyToTileId,
  type Entry,
  type RangeResponse,
  type Source,
} from 'pmtiles';

import { API_ROOT } from '../src/config.ts';
import { FOREST_MARGIN_DEG, loadGeo } from '../src/services/geo.ts';

const BUILDS_URL = 'https://build-metadata.protomaps.dev/builds.json';
const BUILD_BASE = 'https://build.protomaps.com/';
// A little wider than the area where the API accepts coordinates (services/geo.ts), so
// every accepted point has map around it.
const MARGIN_DEG = FOREST_MARGIN_DEG + 0.01;
const MAX_ZOOM = 15;
const OUTPUTS = ['visitor', 'rescuer'].map((app) =>
  path.resolve(API_ROOT, '..', app, 'assets', 'map', 'la-primavera.pmtiles'),
);
const USER_AGENT = 'mas-bosque-manu-basemap-extract';

type Bbox = { west: number; south: number; east: number; north: number };

/** The requested daily build (YYYYMMDD), or the latest one, from Protomaps' build list. */
async function findBuild(requested: string | undefined): Promise<{ key: string; version: string }> {
  const response = await fetch(BUILDS_URL, { headers: { 'User-Agent': USER_AGENT } });
  if (!response.ok) throw new Error(`No se pudo leer la lista de builds (${response.status}).`);
  const builds = (await response.json()) as { key: string; version: string }[];
  const build = requested ? builds.find((entry) => entry.key === `${requested.replace(/\.pmtiles$/, '')}.pmtiles`) : builds.at(-1);
  if (!build) {
    throw new Error(`No existe ese build. Disponibles: ${builds.slice(-7).map((entry) => entry.key.replace('.pmtiles', '')).join(', ')}`);
  }
  return build;
}

function makeReader(url: string) {
  let etag: string | null = null;
  let requests = 0;
  let bytes = 0;
  async function read(offset: number, length: number): Promise<Buffer> {
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await fetch(url, {
          headers: { Range: `bytes=${offset}-${offset + length - 1}`, 'User-Agent': USER_AGENT },
        });
        if (response.status !== 206) throw new Error(`HTTP ${response.status}`);
        const tag = response.headers.get('etag');
        if (etag === null) etag = tag;
        else if (tag !== etag) throw new Error('El archivo de origen cambió durante la descarga.');
        const data = Buffer.from(await response.arrayBuffer());
        if (data.length !== length) throw new Error(`lectura incompleta (${data.length}/${length})`);
        requests += 1;
        bytes += length;
        return data;
      } catch (error) {
        if (attempt >= 4 || (error instanceof Error && error.message.startsWith('El archivo de origen'))) throw error;
        await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
      }
    }
  }
  return { read, stats: () => ({ requests, bytes }) };
}

function deserializeDirectory(data: Buffer): Entry[] {
  const p = { buf: new Uint8Array(data), pos: 0 };
  const count = readVarint(p);
  const entries: Entry[] = [];
  let tileId = 0;
  for (let i = 0; i < count; i++) {
    tileId += readVarint(p);
    entries.push({ tileId, offset: 0, length: 0, runLength: 1 });
  }
  for (const entry of entries) entry.runLength = readVarint(p);
  for (const entry of entries) entry.length = readVarint(p);
  entries.forEach((entry, i) => {
    const value = readVarint(p);
    entry.offset = value === 0 && i > 0 ? entries[i - 1].offset + entries[i - 1].length : value - 1;
  });
  return entries;
}

function writeVarint(out: number[], value: number): void {
  let rest = value;
  while (rest >= 0x80) {
    out.push((rest % 0x80) | 0x80);
    rest = Math.floor(rest / 0x80);
  }
  out.push(rest);
}

function serializeDirectory(entries: Entry[]): Buffer {
  const out: number[] = [];
  writeVarint(out, entries.length);
  let last = 0;
  for (const entry of entries) {
    writeVarint(out, entry.tileId - last);
    last = entry.tileId;
  }
  for (const entry of entries) writeVarint(out, entry.runLength);
  for (const entry of entries) writeVarint(out, entry.length);
  entries.forEach((entry, i) => {
    const contiguous = i > 0 && entry.offset === entries[i - 1].offset + entries[i - 1].length;
    writeVarint(out, contiguous ? 0 : entry.offset + 1);
  });
  return gzipSync(Buffer.from(out), { level: 9 });
}

function tileRange(z: number, bbox: Bbox) {
  const n = 2 ** z;
  const x = (lon: number) => Math.min(n - 1, Math.floor(((lon + 180) / 360) * n));
  const y = (lat: number) => {
    const r = (lat * Math.PI) / 180;
    return Math.min(n - 1, Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n));
  };
  return { x0: x(bbox.west), x1: x(bbox.east), y0: y(bbox.north), y1: y(bbox.south) };
}

const e7 = (value: number) => Math.round(value * 1e7);

/** PMTiles v3 header (127 bytes, little endian). */
function headerBytes(fields: {
  rootOffset: number;
  rootLength: number;
  metadataOffset: number;
  metadataLength: number;
  leafOffset: number;
  leafLength: number;
  dataOffset: number;
  dataLength: number;
  addressedTiles: number;
  tileEntries: number;
  tileContents: number;
  tileCompression: number;
  tileType: number;
  minZoom: number;
  maxZoom: number;
  bbox: Bbox;
  centerZoom: number;
}): Buffer {
  const buffer = Buffer.alloc(127);
  buffer.write('PMTiles', 0, 'ascii');
  buffer.writeUInt8(3, 7);
  const u64 = [
    fields.rootOffset,
    fields.rootLength,
    fields.metadataOffset,
    fields.metadataLength,
    fields.leafOffset,
    fields.leafLength,
    fields.dataOffset,
    fields.dataLength,
    fields.addressedTiles,
    fields.tileEntries,
    fields.tileContents,
  ];
  u64.forEach((value, i) => buffer.writeBigUInt64LE(BigInt(value), 8 + i * 8));
  buffer.writeUInt8(1, 96); // clustered: tile data is written in tile id order
  buffer.writeUInt8(2, 97); // directories and metadata are gzip-compressed
  buffer.writeUInt8(fields.tileCompression, 98);
  buffer.writeUInt8(fields.tileType, 99);
  buffer.writeUInt8(fields.minZoom, 100);
  buffer.writeUInt8(fields.maxZoom, 101);
  buffer.writeInt32LE(e7(fields.bbox.west), 102);
  buffer.writeInt32LE(e7(fields.bbox.south), 106);
  buffer.writeInt32LE(e7(fields.bbox.east), 110);
  buffer.writeInt32LE(e7(fields.bbox.north), 114);
  buffer.writeUInt8(fields.centerZoom, 118);
  buffer.writeInt32LE(e7((fields.bbox.west + fields.bbox.east) / 2), 119);
  buffer.writeInt32LE(e7((fields.bbox.south + fields.bbox.north) / 2), 123);
  return buffer;
}

/** Reads a finished archive from memory, through the same library the apps use. */
class BufferSource implements Source {
  private readonly data: Buffer;
  constructor(data: Buffer) {
    this.data = data;
  }
  async getBytes(offset: number, length: number): Promise<RangeResponse> {
    const slice = this.data.subarray(offset, offset + length);
    return { data: slice.buffer.slice(slice.byteOffset, slice.byteOffset + slice.byteLength) as ArrayBuffer };
  }
  getKey(): string {
    return 'memoria';
  }
}

const geo = loadGeo();
if (!geo) throw new Error('Falta db/geo/la-primavera.geojson (npm run geo:import).');
const bbox: Bbox = {
  west: geo.bounds.west - MARGIN_DEG,
  south: geo.bounds.south - MARGIN_DEG,
  east: geo.bounds.east + MARGIN_DEG,
  north: geo.bounds.north + MARGIN_DEG,
};

const build = await findBuild(process.argv[2]);
const sourceUrl = `${BUILD_BASE}${build.key}`;
console.log(`Origen: ${sourceUrl} (basemap ${build.version})`);
console.log(`Área: oeste ${bbox.west.toFixed(4)}, sur ${bbox.south.toFixed(4)}, este ${bbox.east.toFixed(4)}, norte ${bbox.north.toFixed(4)}`);

const source = makeReader(sourceUrl);
const first = await source.read(0, 16384);
const header = bytesToHeader(first.buffer.slice(first.byteOffset, first.byteOffset + first.length) as ArrayBuffer);
if (header.internalCompression !== 2) throw new Error('Se esperaban directorios gzip en el origen.');
const root = deserializeDirectory(
  gunzipSync(first.subarray(header.rootDirectoryOffset, header.rootDirectoryOffset + header.rootDirectoryLength)),
);
const leaves = new Map<number, Entry[]>();

async function entryFor(tileId: number): Promise<Entry | null> {
  let entries = root;
  for (let depth = 0; depth < 4; depth++) {
    const entry = findTile(entries, tileId);
    if (!entry) return null;
    if (entry.runLength > 0) return entry;
    let leaf = leaves.get(entry.offset);
    if (!leaf) {
      leaf = deserializeDirectory(gunzipSync(await source.read(header.leafDirectoryOffset + entry.offset, entry.length)));
      leaves.set(entry.offset, leaf);
    }
    entries = leaf;
  }
  throw new Error('Directorio demasiado profundo.');
}

// Every tile of the area, z0 to MAX_ZOOM, with the place of its data in the source.
const wanted: { tileId: number; z: number; sourceOffset: number; length: number }[] = [];
const maxZoom = Math.min(MAX_ZOOM, header.maxZoom);
for (let z = header.minZoom; z <= maxZoom; z++) {
  const { x0, x1, y0, y1 } = tileRange(z, bbox);
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const tileId = zxyToTileId(z, x, y);
      const entry = await entryFor(tileId);
      if (entry) wanted.push({ tileId, z, sourceOffset: entry.offset, length: entry.length });
    }
  }
}
wanted.sort((a, b) => a.tileId - b.tileId);

// Download each distinct tile content once, merging nearby ranges into larger requests.
const contents = new Map<number, number>();
for (const tile of wanted) contents.set(tile.sourceOffset, tile.length);
const sorted = [...contents.entries()].sort((a, b) => a[0] - b[0]);
const chunks: { start: number; end: number }[] = [];
for (const [offset, length] of sorted) {
  const last = chunks.at(-1);
  if (last && offset - last.end <= 64 * 1024 && offset + length - last.start <= 8 * 1024 * 1024) {
    last.end = Math.max(last.end, offset + length);
  } else {
    chunks.push({ start: offset, end: offset + length });
  }
}
const chunkData = new Map<number, Buffer>();
for (let i = 0; i < chunks.length; i += 4) {
  await Promise.all(
    chunks.slice(i, i + 4).map(async (chunk) => {
      chunkData.set(chunk.start, await source.read(header.tileDataOffset + chunk.start, chunk.end - chunk.start));
    }),
  );
}
function contentAt(offset: number, length: number): Buffer {
  const chunk = chunks.find((candidate) => offset >= candidate.start && offset + length <= candidate.end);
  if (!chunk) throw new Error(`Falta el contenido en ${offset}.`);
  const data = chunkData.get(chunk.start) as Buffer;
  return data.subarray(offset - chunk.start, offset - chunk.start + length);
}

// New archive: tile data in tile id order, identical contents stored once, runs merged.
const dataParts: Buffer[] = [];
const newOffsets = new Map<number, number>();
let dataLength = 0;
const entries: Entry[] = [];
for (const tile of wanted) {
  let offset = newOffsets.get(tile.sourceOffset);
  if (offset === undefined) {
    offset = dataLength;
    newOffsets.set(tile.sourceOffset, offset);
    dataParts.push(contentAt(tile.sourceOffset, tile.length));
    dataLength += tile.length;
  }
  const previous = entries.at(-1);
  if (previous && previous.offset === offset && previous.tileId + previous.runLength === tile.tileId) {
    previous.runLength += 1;
  } else {
    entries.push({ tileId: tile.tileId, offset, length: tile.length, runLength: 1 });
  }
}

let rootDirectory = serializeDirectory(entries);
let leafDirectories = Buffer.alloc(0);
if (127 + rootDirectory.length > 16384) {
  const leafEntries: Entry[] = [];
  const parts: Buffer[] = [];
  let leafOffset = 0;
  for (let i = 0; i < entries.length; i += 4096) {
    const part = serializeDirectory(entries.slice(i, i + 4096));
    leafEntries.push({ tileId: entries[i].tileId, offset: leafOffset, length: part.length, runLength: 0 });
    parts.push(part);
    leafOffset += part.length;
  }
  rootDirectory = serializeDirectory(leafEntries);
  leafDirectories = Buffer.concat(parts);
}

const sourceMetadata = JSON.parse(
  gunzipSync(await source.read(header.jsonMetadataOffset, header.jsonMetadataLength)).toString('utf8'),
) as Record<string, unknown>;
const metadata = gzipSync(
  Buffer.from(
    JSON.stringify({
      ...sourceMetadata,
      mbm_extract: {
        description: 'Extracto del mapa base de Protomaps alrededor del Bosque La Primavera para uso sin conexión.',
        source: sourceUrl,
        basemapVersion: build.version,
        bbox: [bbox.west, bbox.south, bbox.east, bbox.north],
        minZoom: header.minZoom,
        maxZoom,
        generatedAt: new Date().toISOString(),
        license: 'ODbL-1.0 (OpenStreetMap). Atribución: Protomaps © OpenStreetMap',
      },
    }),
  ),
  { level: 9 },
);

const rootOffset = 127;
const metadataOffset = rootOffset + rootDirectory.length;
const leafOffset = metadataOffset + metadata.length;
const dataOffset = leafOffset + leafDirectories.length;
const archive = Buffer.concat([
  headerBytes({
    rootOffset,
    rootLength: rootDirectory.length,
    metadataOffset,
    metadataLength: metadata.length,
    leafOffset,
    leafLength: leafDirectories.length,
    dataOffset,
    dataLength,
    addressedTiles: wanted.length,
    tileEntries: entries.length,
    tileContents: newOffsets.size,
    tileCompression: header.tileCompression,
    tileType: header.tileType,
    minZoom: header.minZoom,
    maxZoom,
    bbox,
    centerZoom: 12,
  }),
  rootDirectory,
  metadata,
  leafDirectories,
  ...dataParts,
]);

// Read the new archive back with the library and compare every tile with the source.
const check = new PMTiles(new BufferSource(archive));
const checkHeader = await check.getHeader();
if (checkHeader.numAddressedTiles !== wanted.length || checkHeader.maxZoom !== maxZoom) {
  throw new Error('La cabecera del archivo generado no coincide.');
}
for (const tile of wanted) {
  const [z, x, y] = tileIdToZxy(tile.tileId);
  const got = await check.getZxy(z, x, y);
  const expected = gunzipSync(contentAt(tile.sourceOffset, tile.length));
  if (!got || Buffer.compare(Buffer.from(got.data), expected) !== 0) {
    throw new Error(`El mosaico ${z}/${x}/${y} no coincide con el origen.`);
  }
}

for (const output of OUTPUTS) {
  mkdirSync(path.dirname(output), { recursive: true });
  writeFileSync(output, archive);
}
const perZoom = new Map<number, number>();
for (const tile of wanted) perZoom.set(tile.z, (perZoom.get(tile.z) ?? 0) + 1);
const { requests, bytes } = source.stats();
console.log(`Mosaicos: ${wanted.length} (z${header.minZoom}–z${maxZoom}; ${[...perZoom].map(([z, n]) => `z${z}:${n}`).join(' ')})`);
console.log(`Contenidos distintos: ${newOffsets.size} · entradas de directorio: ${entries.length}`);
console.log(`Descargado: ${(bytes / 1048576).toFixed(2)} MB en ${requests} solicitudes`);
console.log(`Archivo: ${(archive.length / 1048576).toFixed(2)} MB · SHA-256 ${createHash('sha256').update(archive).digest('hex')}`);
console.log('Verificado: cada mosaico coincide con el origen.');
for (const output of OUTPUTS) console.log(`  ${path.relative(path.resolve(API_ROOT, '..', '..'), output)}`);
