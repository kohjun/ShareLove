const fs = require('fs');
const path = require('path');

function existingFile(envName, fallback) {
  const candidate = process.env[envName] || fallback;
  return fs.existsSync(path.resolve(__dirname, candidate)) ? candidate : undefined;
}

module.exports = ({ config }) => {
  const androidGoogleServices = existingFile('GOOGLE_SERVICES_JSON', './google-services.json');
  const iosGoogleServices = existingFile(
    'GOOGLE_SERVICES_INFO_PLIST',
    './GoogleService-Info.plist',
  );

  return {
    ...config,
    android: {
      ...config.android,
      ...(androidGoogleServices ? { googleServicesFile: androidGoogleServices } : {}),
    },
    ios: {
      ...config.ios,
      ...(iosGoogleServices ? { googleServicesFile: iosGoogleServices } : {}),
    },
  };
};
