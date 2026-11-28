import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { PMTiles, type RangeResponse, type Source } from 'pmtiles';

import { API_ROOT } from '../src/config.ts';
import { FOREST_MARGIN_DEG, loadGeo } from '../src/services/geo.ts';

// The offline base map bundled in the phone apps (npm run geo:basemap). The apps read it
// from file:///android_asset/ through the same pmtiles library used here.
const FILES = ['visitor', 'rescuer'].map((app) =>
  path.resolve(API_ROOT, '..', app, 'assets', 'map', 'la-primavera.pmtiles'),
);

class FileBytes implements Source {
  private readonly data: Buffer;
  constructor(data: Buffer) {
    this.data = data;
  }
  async getBytes(offset: number, length: number): Promise<RangeResponse> {
    const slice = this.data.subarray(offset, offset + length);
    return { data: slice.buffer.slice(slice.byteOffset, slice.byteOffset + slice.byteLength) as ArrayBuffer };
  }
  getKey(): string {
    return 'archivo';
  }
}

function tileOf(z: number, lon: number, lat: number): [number, number] {
  const n = 2 ** z;
  const r = (lat * Math.PI) / 180;
  return [Math.floor(((lon + 180) / 360) * n), Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n)];
}

const archive = new PMTiles(new FileBytes(readFileSync(FILES[0])));

test('the visitor and rescuer apps bundle the same base map', () => {
  const [visitor, rescuer] = FILES.map((file) => createHash('sha256').update(readFileSync(file)).digest('hex'));
  assert.equal(visitor, rescuer);
});

test('the bundled base map covers every coordinate the API accepts', async () => {
  const header = await archive.getHeader();
  const geo = loadGeo();
  assert.ok(geo, 'db/geo/la-primavera.geojson is needed for this check');
  const { south, west, north, east } = geo.bounds;
  assert.ok(header.minLon <= west - FOREST_MARGIN_DEG && header.maxLon >= east + FOREST_MARGIN_DEG, 'longitude');
  assert.ok(header.minLat <= south - FOREST_MARGIN_DEG && header.maxLat >= north + FOREST_MARGIN_DEG, 'latitude');
  assert.equal(header.tileType, 1, 'vector tiles (MVT)');
  assert.equal(header.minZoom, 0);
  assert.ok(header.maxZoom >= 14, `max zoom ${header.maxZoom}`);

  // Every corner of the accepted area and the forest's center have a tile at the most
  // detailed zoom.
  for (const [lon, lat] of [
    [west - FOREST_MARGIN_DEG, south - FOREST_MARGIN_DEG],
    [east + FOREST_MARGIN_DEG, north + FOREST_MARGIN_DEG],
    [(west + east) / 2, (south + north) / 2],
  ]) {
    const [x, y] = tileOf(header.maxZoom, lon, lat);
    const tile = await archive.getZxy(header.maxZoom, x, y);
    assert.ok(tile && tile.data.byteLength > 0, `tile at ${lat}, ${lon}`);
  }
});

test('the base map keeps the OpenStreetMap attribution and records its source', async () => {
  const metadata = (await archive.getMetadata()) as { attribution?: string; mbm_extract?: { source?: string } };
  assert.match(metadata.attribution ?? '', /OpenStreetMap/);
  assert.match(metadata.mbm_extract?.source ?? '', /^https:\/\/build\.protomaps\.com\/\d{8}\.pmtiles$/);
});
