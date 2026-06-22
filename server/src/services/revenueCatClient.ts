import type { SubscriptionTier } from '@sharelove/shared';

import { env } from '../config/env';
import { logger } from '../config/logger';
import { AppError } from '../middleware/errorHandler';

interface RevenueCatEntitlement {
  expires_date: string | null;
}

interface RevenueCatSubscriberResponse {
  subscriber?: {
    entitlements?: Record<string, RevenueCatEntitlement>;
  };
}

async function revenueCatRequest(userId: string, method: 'GET' | 'DELETE'): Promise<Response> {
  if (env.REVENUECAT_SECRET_API_KEY === undefined) {
    throw new AppError(
      503,
      'REVENUECAT_NOT_CONFIGURED',
      '구독 검증 서비스가 구성되지 않았습니다.',
    );
  }
  try {
    return await fetch(
      `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`,
      {
        method,
        headers: {
          Authorization: `Bearer ${env.REVENUECAT_SECRET_API_KEY}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch (error) {
    logger.error('RevenueCat request failed', {
      userId,
      method,
      message: error instanceof Error ? error.message : 'unknown',
    });
    throw new AppError(502, 'SUBSCRIPTION_SYNC_FAILED', '구독 서비스에 연결하지 못했습니다.');
  }
}

function entitlementIsActive(entitlement: RevenueCatEntitlement | undefined): boolean {
  if (entitlement === undefined) return false;
  if (entitlement.expires_date === null) return true;
  const expiresAt = Date.parse(entitlement.expires_date);
  return Number.isFinite(expiresAt) && expiresAt > Date.now();
}

export async function getRevenueCatTier(userId: string): Promise<SubscriptionTier> {
  const response = await revenueCatRequest(userId, 'GET');
  if (!response.ok) {
    logger.error('RevenueCat customer sync failed', { userId, status: response.status });
    throw new AppError(502, 'SUBSCRIPTION_SYNC_FAILED', '구독 상태를 확인하지 못했습니다.');
  }

  const payload = (await response.json()) as RevenueCatSubscriberResponse;
  const entitlements = payload.subscriber?.entitlements ?? {};
  if (entitlementIsActive(entitlements[env.REVENUECAT_VIP_ENTITLEMENT])) return 'vip';
  if (entitlementIsActive(entitlements[env.REVENUECAT_PREMIUM_ENTITLEMENT])) {
    return 'premium';
  }
  return 'free';
}

export async function deleteRevenueCatCustomer(userId: string): Promise<void> {
  if (env.REVENUECAT_SECRET_API_KEY === undefined) return;
  const response = await revenueCatRequest(userId, 'DELETE');
  if (!response.ok && response.status !== 404) {
    logger.error('RevenueCat customer deletion failed', { userId, status: response.status });
    throw new AppError(502, 'ACCOUNT_DELETE_FAILED', '구독 고객 정보를 삭제하지 못했습니다.');
  }
}
