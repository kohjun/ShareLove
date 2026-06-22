import Constants from 'expo-constants';

const isProductionBuild = !__DEV__;

function assertProductionHttpsUrl(name: string, value: string): void {
  if (!isProductionBuild) return;
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' ||
      url.hostname === 'localhost' ||
      url.hostname === '127.0.0.1' ||
      url.hostname.endsWith('example.com')
    ) {
      throw new Error('not a production URL');
    }
  } catch {
    throw new Error(`${name} must be a real HTTPS production URL.`);
  }
}

function requireProductionValue(name: string, value: string | undefined): string {
  if (value !== undefined && value.trim().length > 0) return value;
  if (isProductionBuild) {
    throw new Error(`${name} is required for production builds.`);
  }
  return '';
}

// EXPO_PUBLIC_ 환경변수가 지정되지 않은 로컬 개발 환경에서
// 모바일 기기(Expo Go)가 컴퓨터에서 실행 중인 백엔드 서버(Port 4000)에 접속할 수 있도록
// Metro Bundler의 호스트 IP 주소를 자동으로 탐색하여 API URL로 설정합니다.
const getDevApiUrl = (): string => {
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip) {
      return `http://${ip}:4000/api`;
    }
  }
  return 'http://localhost:4000/api';
};

const apiUrl = isProductionBuild
  ? requireProductionValue('EXPO_PUBLIC_API_URL', process.env.EXPO_PUBLIC_API_URL)
  : process.env.EXPO_PUBLIC_API_URL ?? getDevApiUrl();
assertProductionHttpsUrl('EXPO_PUBLIC_API_URL', apiUrl);
const defaultAccountDeletionUrl = apiUrl.replace(/\/api\/?$/, '/account-deletion');
const authModeValue = process.env.EXPO_PUBLIC_AUTH_MODE ?? (__DEV__ ? 'stub' : 'firebase');
if (authModeValue !== 'stub' && authModeValue !== 'firebase') {
  throw new Error('EXPO_PUBLIC_AUTH_MODE must be stub or firebase.');
}
if (isProductionBuild && authModeValue !== 'firebase') {
  throw new Error('EXPO_PUBLIC_AUTH_MODE must be firebase for production builds.');
}
const authMode = authModeValue;

const termsUrl = requireProductionValue('EXPO_PUBLIC_TERMS_URL', process.env.EXPO_PUBLIC_TERMS_URL);
const privacyUrl = requireProductionValue('EXPO_PUBLIC_PRIVACY_URL', process.env.EXPO_PUBLIC_PRIVACY_URL);
const communityGuidelinesUrl = requireProductionValue(
  'EXPO_PUBLIC_COMMUNITY_GUIDELINES_URL',
  process.env.EXPO_PUBLIC_COMMUNITY_GUIDELINES_URL,
);
const supportUrl = requireProductionValue('EXPO_PUBLIC_SUPPORT_URL', process.env.EXPO_PUBLIC_SUPPORT_URL);
const accountDeletionUrl = isProductionBuild
  ? requireProductionValue('EXPO_PUBLIC_ACCOUNT_DELETION_URL', process.env.EXPO_PUBLIC_ACCOUNT_DELETION_URL)
  : process.env.EXPO_PUBLIC_ACCOUNT_DELETION_URL ?? defaultAccountDeletionUrl;
[
  ['EXPO_PUBLIC_TERMS_URL', termsUrl],
  ['EXPO_PUBLIC_PRIVACY_URL', privacyUrl],
  ['EXPO_PUBLIC_COMMUNITY_GUIDELINES_URL', communityGuidelinesUrl],
  ['EXPO_PUBLIC_SUPPORT_URL', supportUrl],
  ['EXPO_PUBLIC_ACCOUNT_DELETION_URL', accountDeletionUrl],
].forEach(([name, value]) => assertProductionHttpsUrl(name, value));

const iosRevenueCatApiKey = requireProductionValue(
  'EXPO_PUBLIC_REVENUECAT_IOS_API_KEY',
  process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY,
);
const androidRevenueCatApiKey = requireProductionValue(
  'EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY',
  process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY,
);

export const config = {
  apiUrl,
  authMode,
  aiConsentVersion: process.env.EXPO_PUBLIC_AI_CONSENT_VERSION ?? '2026-06-15',
  revenueCat: {
    iosApiKey: iosRevenueCatApiKey,
    androidApiKey: androidRevenueCatApiKey,
    premiumPackageId:
      process.env.EXPO_PUBLIC_REVENUECAT_PREMIUM_PACKAGE_ID ?? 'premium_monthly',
    vipPackageId: process.env.EXPO_PUBLIC_REVENUECAT_VIP_PACKAGE_ID ?? 'vip_monthly',
    premiumEntitlement:
      process.env.EXPO_PUBLIC_REVENUECAT_PREMIUM_ENTITLEMENT ?? 'premium',
    vipEntitlement: process.env.EXPO_PUBLIC_REVENUECAT_VIP_ENTITLEMENT ?? 'vip',
  },
  legal: {
    version: process.env.EXPO_PUBLIC_LEGAL_VERSION ?? '2026-06-14',
    termsUrl,
    privacyUrl,
    communityGuidelinesUrl,
    supportUrl,
    accountDeletionUrl,
  },
} as const;
