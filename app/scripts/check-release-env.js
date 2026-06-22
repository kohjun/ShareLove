const fs = require('fs');
const path = require('path');

if (process.env.EAS_BUILD_PROFILE !== 'production') {
  console.log('Release environment check skipped outside the production profile.');
  process.exit(0);
}

const errors = [];
const platform = process.env.EAS_BUILD_PLATFORM;

function requireValue(name) {
  const value = process.env[name]?.trim();
  if (!value) errors.push(`${name} is required.`);
  return value ?? '';
}

function requireHttpsUrl(name) {
  const value = requireValue(name);
  if (!value) return;
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' ||
      url.hostname === 'localhost' ||
      url.hostname === '127.0.0.1' ||
      url.hostname.endsWith('example.com')
    ) {
      errors.push(`${name} must be a real HTTPS production URL.`);
    }
  } catch {
    errors.push(`${name} must be a valid URL.`);
  }
}

function requireFile(name, fallback) {
  const configuredPath = process.env[name]?.trim() || fallback;
  const resolvedPath = path.resolve(__dirname, '..', configuredPath);
  if (!fs.existsSync(resolvedPath)) {
    errors.push(`${name} does not point to an existing file.`);
    return null;
  }
  return resolvedPath;
}

function validateAndroidFirebaseFile(filePath) {
  if (filePath === null) return;
  try {
    const value = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const clients = Array.isArray(value.client) ? value.client : [];
    const matchesPackage = clients.some(
      (client) =>
        client?.client_info?.android_client_info?.package_name === 'com.sharelove.app',
    );
    if (typeof value?.project_info?.project_id !== 'string' || !matchesPackage) {
      errors.push(
        'GOOGLE_SERVICES_JSON must contain project_info.project_id and package com.sharelove.app.',
      );
    }
  } catch {
    errors.push('GOOGLE_SERVICES_JSON must be valid JSON.');
  }
}

function validateIosFirebaseFile(filePath) {
  if (filePath === null) return;
  const value = fs.readFileSync(filePath, 'utf8');
  const hasBundleId =
    /<key>BUNDLE_ID<\/key>\s*<string>com\.sharelove\.app<\/string>/.test(value);
  const hasGoogleAppId =
    /<key>GOOGLE_APP_ID<\/key>\s*<string>[^<]+<\/string>/.test(value);
  if (!hasBundleId || !hasGoogleAppId) {
    errors.push(
      'GOOGLE_SERVICES_INFO_PLIST must contain BUNDLE_ID com.sharelove.app and GOOGLE_APP_ID.',
    );
  }
}

requireHttpsUrl('EXPO_PUBLIC_API_URL');
requireHttpsUrl('EXPO_PUBLIC_TERMS_URL');
requireHttpsUrl('EXPO_PUBLIC_PRIVACY_URL');
requireHttpsUrl('EXPO_PUBLIC_COMMUNITY_GUIDELINES_URL');
requireHttpsUrl('EXPO_PUBLIC_SUPPORT_URL');
requireHttpsUrl('EXPO_PUBLIC_ACCOUNT_DELETION_URL');
requireValue('EXPO_PUBLIC_LEGAL_VERSION');
requireValue('EXPO_PUBLIC_AI_CONSENT_VERSION');
requireValue('EXPO_PUBLIC_REVENUECAT_IOS_API_KEY');
requireValue('EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY');

if (process.env.EXPO_PUBLIC_AUTH_MODE !== 'firebase') {
  errors.push('EXPO_PUBLIC_AUTH_MODE must be firebase.');
}

if (platform === undefined || platform === 'android') {
  validateAndroidFirebaseFile(
    requireFile('GOOGLE_SERVICES_JSON', './google-services.json'),
  );
}
if (platform === undefined || platform === 'ios') {
  validateIosFirebaseFile(
    requireFile('GOOGLE_SERVICES_INFO_PLIST', './GoogleService-Info.plist'),
  );
}

if (errors.length > 0) {
  console.error(`Production release environment is invalid:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}

console.log('Production release environment is valid.');
