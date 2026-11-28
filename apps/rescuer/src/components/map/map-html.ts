import { LEAFLET_CSS, LEAFLET_JS, PMTILES_JS, PROTOMAPS_LEAFLET_JS } from './leaflet-assets';

/** Where the APK carries the offline base map (plugins/with-offline-basemap.js). */
export const BASEMAP_ASSET_URL = 'file:///android_asset/map/la-primavera.pmtiles';

/**
 * HTML page shown inside the WebView: Leaflet, a small API (`window.mbm`) that the React
 * Native side calls with injectJavaScript, and the base map. Messages back go through
 * window.ReactNativeWebView.postMessage, or to the parent page when the map runs in an
 * iframe (web build).
 *
 * Base map, in order:
 * 1. The extract of the Protomaps basemap (OpenStreetMap data) bundled in the APK, drawn
 *    by protomaps-leaflet. It needs no network. Android's WebView cannot fetch() file://
 *    URLs and its asset loader ignores the end of a Range header, so the archive (about
 *    5 MB) is read once with XMLHttpRequest and every PMTiles read is served from memory.
 * 2. If that is not available (Expo Go, web build), the online OpenStreetMap tiles.
 * 3. Without either, a plain background.
 * The paths, points and position are drawn from data passed in, over any of them.
 */
export function buildMapHtml(options: { interactive: boolean }): string {
  const interactive = options.interactive ? 'true' : 'false';
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<style>${LEAFLET_CSS}</style>
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #dfe9dc; }
  .leaflet-container { font-family: sans-serif; background: #dfe9dc; }
  .leaflet-control-attribution { font-size: 10px; }
</style>
</head>
<body>
<div id="map"></div>
<script>${LEAFLET_JS}</script>
<script>${PMTILES_JS}</script>
<script>${PROTOMAPS_LEAFLET_JS}</script>
<script>
(function () {
  var interactive = ${interactive};
  function send(message) {
    var data = JSON.stringify(message);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(data);
    else if (window.parent && window.parent !== window) window.parent.postMessage(data, '*');
  }
  // Names come from the content pack and OpenStreetMap: shown as text, never as HTML.
  function textOf(value) {
    var span = document.createElement('span');
    span.textContent = String(value);
    return span;
  }
  var map = L.map('map', {
    zoomControl: interactive,
    dragging: interactive,
    touchZoom: interactive,
    doubleClickZoom: interactive,
    scrollWheelZoom: false,
    boxZoom: false,
    keyboard: false,
    tap: interactive,
    preferCanvas: true,
    minZoom: 8,
    maxZoom: 18,
  }).setView([20.645, -103.571], 11);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');

  var baseState = null;
  function reportBase(state) {
    if (state === baseState) return;
    baseState = state;
    send({ type: 'base', state: state });
  }

  function readBundledArchive() {
    return new Promise(function (resolve, reject) {
      if (location.protocol !== 'file:') {
        reject(new Error('Sin mapa base incluido en esta versión.'));
        return;
      }
      var request = new XMLHttpRequest();
      request.open('GET', '${BASEMAP_ASSET_URL}');
      request.responseType = 'arraybuffer';
      request.onload = function () {
        var data = request.response;
        if (data && data.byteLength > 16384) resolve(data);
        else reject(new Error('Mapa base vacío.'));
      };
      request.onerror = function () { reject(new Error('Mapa base no encontrado.')); };
      request.send();
    });
  }

  // The basemap draws footpaths thin and only from zoom 14; these rules show the forest's
  // tracks and paths from zoom 12 in the colors of the paths layer.
  function trailWidth(z) { return z < 13 ? 0.9 : z < 15 ? 1.5 : z < 17 ? 2.3 : 3.2; }
  function trailRule(isTrack, color, dash) {
    return {
      dataLayer: 'roads',
      minzoom: 12,
      filter: function (z, f) { return f.props.kind === 'path' && (f.props.kind_detail === 'track') === isTrack; },
      symbolizer: new protomapsL.LineSymbolizer({ color: color, width: trailWidth, dash: dash, opacity: 0.9 }),
    };
  }

  function useBundledBase(data) {
    var archive = new pmtiles.PMTiles({
      getKey: function () { return 'la-primavera'; },
      getBytes: function (offset, length) { return Promise.resolve({ data: data.slice(offset, offset + length) }); },
    });
    return archive.getHeader().then(function (header) {
      var base = protomapsL.leafletLayer({
        url: archive,
        flavor: 'light',
        lang: 'es',
        maxDataZoom: header.maxZoom,
        bounds: L.latLngBounds([header.minLat, header.minLon], [header.maxLat, header.maxLon]),
        attribution: '<a href="https://protomaps.com">Protomaps</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      });
      base.paintRules.push(trailRule(true, '#8A5A12', [5, 2]), trailRule(false, '#C2410C', [3, 2]));
      base.addTo(map);
      reportBase('bundled');
    });
  }

  function useOnlineTiles() {
    var loaded = 0;
    var failed = 0;
    var tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    });
    tiles.on('tileload', function () { loaded += 1; if (loaded === 1) reportBase('online'); });
    tiles.on('tileerror', function () { failed += 1; if (failed === 4 && loaded === 0) reportBase('none'); });
    tiles.addTo(map);
  }

  readBundledArchive().then(useBundledBase).catch(useOnlineTiles);

  var geoLayer = null;
  var markerLayer = L.layerGroup().addTo(map);
  var userLayer = L.layerGroup().addTo(map);
  var hasView = false;

  function pathStyle(feature) {
    var p = feature.properties || {};
    if (p.kind === 'limite') return { color: '#146B45', weight: 2, dashArray: '6 6', fillColor: '#146B45', fillOpacity: 0.04 };
    if (p.highway === 'track') return { color: '#8A5A12', weight: 2.5, opacity: 0.85 };
    return { color: '#C2410C', weight: 2.5, opacity: 0.9 };
  }

  window.mbm = {
    setGeo: function (geo) {
      if (geoLayer) map.removeLayer(geoLayer);
      if (!geo) return;
      geoLayer = L.geoJSON(geo, {
        style: pathStyle,
        onEachFeature: function (feature, layer) {
          var p = feature.properties || {};
          if (p.kind === 'camino' && p.name) layer.bindTooltip(textOf(p.name), { sticky: true });
        },
      }).addTo(map);
      geoLayer.bringToBack();
      if (!hasView) map.fitBounds(geoLayer.getBounds(), { padding: [8, 8] });
    },
    setMarkers: function (markers) {
      markerLayer.clearLayers();
      (markers || []).forEach(function (m) {
        var marker = L.circleMarker([m.lat, m.lng], {
          radius: m.size || 8,
          color: '#FFFFFF',
          weight: 2,
          fillColor: m.color || '#146B45',
          fillOpacity: 1,
        });
        if (m.label) marker.bindTooltip(textOf(m.label), { direction: 'top' });
        marker.on('click', function () { send({ type: 'select', id: m.id }); });
        marker.addTo(markerLayer);
      });
    },
    setUser: function (user) {
      userLayer.clearLayers();
      if (!user) return;
      if (user.accuracy) {
        L.circle([user.lat, user.lng], { radius: user.accuracy, color: '#2563EB', weight: 1, fillOpacity: 0.12 }).addTo(userLayer);
      }
      L.circleMarker([user.lat, user.lng], { radius: 7, color: '#FFFFFF', weight: 2, fillColor: '#2563EB', fillOpacity: 1 })
        .bindTooltip('Tu posición')
        .addTo(userLayer);
    },
    focus: function (lat, lng, zoom) {
      hasView = true;
      map.setView([lat, lng], zoom || 16);
    },
  };
  send({ type: 'ready' });
})();
</script>
</body>
</html>`;
}
