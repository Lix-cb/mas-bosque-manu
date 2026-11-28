// Copies the offline base map (assets/map/la-primavera.pmtiles, made with
// `npm run geo:basemap` in apps/api) into the Android project's assets during
// `npx expo prebuild`. The APK then carries it, and the map's WebView reads it from
// file:///android_asset/map/ with no network. Expo Go has no such asset; there the map
// falls back to the online OpenStreetMap tiles.
const fs = require('node:fs');
const path = require('node:path');
const { withDangerousMod } = require('expo/config-plugins');

const FILE_NAME = 'la-primavera.pmtiles';

module.exports = function withOfflineBasemap(config) {
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const source = path.join(mod.modRequest.projectRoot, 'assets', 'map', FILE_NAME);
      if (!fs.existsSync(source)) {
        throw new Error(`Falta ${source}: genéralo con "npm run geo:basemap" en apps/api.`);
      }
      const targetDir = path.join(mod.modRequest.platformProjectRoot, 'app', 'src', 'main', 'assets', 'map');
      fs.mkdirSync(targetDir, { recursive: true });
      fs.copyFileSync(source, path.join(targetDir, FILE_NAME));
      return mod;
    },
  ]);
};
