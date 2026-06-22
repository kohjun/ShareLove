// 프리미엄 전용 게이트 — requireAuth 이후 사용. tier 는 DB 에서 확인(토큰 stale 방지).

import { prisma } from '../config/prisma';
import { asyncHandler } from './asyncHandler';
import { getUserId } from './auth';
import { AppError } from './errorHandler';

export const requirePremium = asyncHandler(async (req, _res, next) => {
  const user = await prisma.user.findUnique({
    where: { id: getUserId(req) },
    select: { subscriptionTier: true },
  });
  if (user === null) throw new AppError(404, 'USER_NOT_FOUND', '유저를 찾을 수 없습니다.');
  if (user.subscriptionTier !== 'premium' && user.subscriptionTier !== 'vip') {
    throw new AppError(403, 'PREMIUM_REQUIRED', '프리미엄 전용 기능입니다.');
  }
  next();
});
