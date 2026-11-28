// Lets a standalone Android build (APK) call the project API over plain HTTP on the
// local network, for example http://192.168.1.20:4000. Expo Go and debug builds
// already allow it; release builds block cleartext traffic unless the manifest says
// otherwise. It only runs during `npx expo prebuild` and `npx expo run:android`.
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withCleartextHttp(config) {
  return withAndroidManifest(config, (mod) => {
    const application = mod.modResults.manifest.application?.[0];
    if (application) application.$['android:usesCleartextTraffic'] = 'true';
    return mod;
  });
};
