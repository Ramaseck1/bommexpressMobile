const { withAndroidManifest } = require("@expo/config-plugins");

module.exports = function withGoogleMaps(config) {
  return withAndroidManifest(config, (config) => {
    const mainApp = config.modResults.manifest.application[0];
    const existingMeta = mainApp["meta-data"] || [];

    const alreadySet = existingMeta.some(
      (m) => m.$?.["android:name"] === "com.google.android.geo.API_KEY"
    );

    if (!alreadySet) {
      mainApp["meta-data"] = [
        ...existingMeta,
        {
          $: {
            "android:name": "com.google.android.geo.API_KEY",
            "android:value": "AIzaSyABGXYawASShPyP4QHg91fSJv3h7qG0ABY",
          },
        },
      ];
    }

    return config;
  });
};
