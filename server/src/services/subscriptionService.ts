// 구독 tier 갱신. MVP: 실제 영수증 검증(Apple/Google)은 Phase 2 — 토큰 존재 시 프리미엄(stub).

import type { SubscriptionTier, UserPublic } from '@sharelove/shared';

import { logger } from '../config/logger';
import { prisma } from '../config/prisma';
import { toUserPublic } from './userService';

export async function setTier(userId: string, tier: SubscriptionTier): Promise<UserPublic> {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { subscriptionTier: tier },
  });
  return toUserPublic(user);
}

/** 앱 결제 검증 — 현재 stub. 실제 구현은 App Store/Play 서버 영수증 검증으로 교체. */
export async function activatePremium(
  userId: string,
  platform: string,
  token: string,
): Promise<UserPublic> {
  logger.info('subscription verify (stub)', { userId, platform, tokenLen: token.length });
  return setTier(userId, 'premium');
}
