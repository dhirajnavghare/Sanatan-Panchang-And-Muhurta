const { withAndroidManifest } = require('expo/config-plugins');

const OPTIONAL_FEATURES = [
  'android.hardware.screen.portrait',
  'android.hardware.location',
  'android.hardware.location.gps',
  'android.hardware.location.network',
];

function withOptionalHardwareFeatures(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    const features = manifest['uses-feature'] ?? [];

    for (const featureName of OPTIONAL_FEATURES) {
      const existing = features.find(
        (item) => item.$?.['android:name'] === featureName
      );
      if (existing) {
        existing.$['android:required'] = 'false';
      } else {
        features.push({
          $: {
            'android:name': featureName,
            'android:required': 'false',
          },
        });
      }
    }

    manifest['uses-feature'] = features;

    // Preserve disabled Android Auto Backup across prebuild/EAS runs
    const appEntry = manifest.application?.[0];
    if (appEntry?.$) {
      appEntry.$['android:allowBackup'] = 'false';
    }

    return modConfig;
  });
}

module.exports = withOptionalHardwareFeatures;
