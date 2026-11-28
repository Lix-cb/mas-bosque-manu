// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // Generated output, not source code.
    ignores: ['dist/*', 'dist-web/*', '.expo/*', 'src/components/map/leaflet-assets.ts'],
  },
]);
