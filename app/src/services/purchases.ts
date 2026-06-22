import { Platform } from 'react-native';
import Purchases, {
  LOG_LEVEL,
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesPackage,
} from 'react-native-purchases';
import type { SubscriptionPlatform, SubscriptionTier } from '@sharelove/shared';

import { config } from '../config/env';

type PaidTier = Exclude<SubscriptionTier, 'free'>;

export interface PurchaseResult {
  ok: boolean;
  platform: SubscriptionPlatform;
  reason?: string;
  canceled?: boolean;
}

export interface SubscriptionPrices {
  premium: string;
  vip: string;
}

let configuredUserId: string | null = null;

function platform(): SubscriptionPlatform {
  return Platform.OS === 'ios' ? 'ios' : 'android';
}

function apiKey(): string {
  return Platform.OS === 'ios'
    ? config.revenueCat.iosApiKey
    : config.revenueCat.androidApiKey;
}

async function ensureConfigured(userId: string): Promise<void> {
  const key = apiKey();
  if (key.length === 0) {
    throw new Error('RevenueCat 공개 API 키가 설정되지 않았습니다.');
  }

  const configured = await Purchases.isConfigured();
  if (!configured) {
    Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.DEBUG : LOG_LEVEL.INFO);
    Purchases.configure({ apiKey: key, appUserID: userId });
    configuredUserId = userId;
    return;
  }

  if (configuredUserId !== userId) {
    await Purchases.logIn(userId);
    configuredUserId = userId;
  }
}

function packageId(tier: PaidTier): string {
  return tier === 'vip'
    ? config.revenueCat.vipPackageId
    : config.revenueCat.premiumPackageId;
}

function entitlementId(tier: PaidTier): string {
  return tier === 'vip'
    ? config.revenueCat.vipEntitlement
    : config.revenueCat.premiumEntitlement;
}

function findPackage(
  packages: PurchasesPackage[],
  tier: PaidTier,
): PurchasesPackage | undefined {
  const expected = packageId(tier);
  return packages.find(
    (item) => item.identifier === expected || item.product.identifier === expected,
  );
}

async function currentPackages(userId: string): Promise<PurchasesPackage[]> {
  await ensureConfigured(userId);
  const offerings = await Purchases.getOfferings();
  if (offerings.current === null) {
    throw new Error('현재 구매 가능한 상품이 없습니다.');
  }
  return offerings.current.availablePackages;
}

function hasEntitlement(customerInfo: CustomerInfo, tier: PaidTier): boolean {
  return customerInfo.entitlements.active[entitlementId(tier)] !== undefined;
}

export async function purchaseSubscription(
  tier: PaidTier,
  userId: string,
): Promise<PurchaseResult> {
  try {
    const selected = findPackage(await currentPackages(userId), tier);
    if (selected === undefined) {
      throw new Error(`RevenueCat package '${packageId(tier)}'를 찾을 수 없습니다.`);
    }

    const { customerInfo } = await Purchases.purchasePackage(selected);
    if (!hasEntitlement(customerInfo, tier)) {
      throw new Error('구매는 완료됐지만 구독 권한을 확인하지 못했습니다.');
    }
    return { ok: true, platform: platform() };
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    if (code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) {
      return { ok: false, platform: platform(), canceled: true };
    }
    return {
      ok: false,
      platform: platform(),
      reason: error instanceof Error ? error.message : '결제를 완료하지 못했습니다.',
    };
  }
}

export async function getSubscriptionPrices(userId: string): Promise<SubscriptionPrices> {
  const packages = await currentPackages(userId);
  const premium = findPackage(packages, 'premium');
  const vip = findPackage(packages, 'vip');
  if (premium === undefined || vip === undefined) {
    throw new Error('구독 상품 가격을 불러오지 못했습니다.');
  }
  return {
    premium: premium.product.priceString,
    vip: vip.product.priceString,
  };
}

export async function restoreSubscriptions(userId: string): Promise<PurchaseResult> {
  try {
    await ensureConfigured(userId);
    await Purchases.restorePurchases();
    return { ok: true, platform: platform() };
  } catch (error) {
    return {
      ok: false,
      platform: platform(),
      reason: error instanceof Error ? error.message : '구매 복원에 실패했습니다.',
    };
  }
}

export async function clearPurchaseIdentity(): Promise<void> {
  try {
    if (await Purchases.isConfigured()) {
      await Purchases.logOut();
    }
  } catch {
    // Local auth state must still be cleared if the store SDK is unavailable.
  } finally {
    configuredUserId = null;
  }
}
