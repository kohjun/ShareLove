// 구독 tier 갱신. 운영 환경은 RevenueCat entitlement를 서버에서 재검증한다.

import type { SubscriptionTier, UserPublic } from '@sharelove/shared';

import { logger } from '../config/logger';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { toUserPublic } from './userService';
import { getRevenueCatTier } from './revenueCatClient';

export async function setTier(userId: string, tier: SubscriptionTier): Promise<UserPublic> {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { subscriptionTier: tier },
  });
  return toUserPublic(user);
}

/** 로컬 UI 테스트 전용 영수증 stub. 운영 환경에서는 항상 거부된다. */
export async function activatePremium(
  userId: string,
  platform: string,
  token: string,
): Promise<UserPublic> {
  if (!env.ALLOW_STUB_PURCHASES || env.NODE_ENV === 'production' || platform !== 'stub') {
    throw new AppError(
      503,
      'PURCHASE_VERIFICATION_UNAVAILABLE',
      '스토어 구독 검증이 아직 구성되지 않았습니다.',
    );
  }
  logger.info('subscription verify (stub)', { userId, platform, tokenLen: token.length });
  return setTier(userId, 'premium');
}

export async function syncRevenueCatSubscription(userId: string): Promise<UserPublic> {
  return setTier(userId, await getRevenueCatTier(userId));
}
