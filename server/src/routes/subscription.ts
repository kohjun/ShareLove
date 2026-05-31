// 구독 라우트 — 결제 검증(인증) + 스토어 webhook(시크릿 가드).

import { Router } from 'express';
import { z } from 'zod';
import type { ApiSuccess, UserPublic } from '@sharelove/shared';

import { env } from '../config/env';
import { asyncHandler } from '../middleware/asyncHandler';
import { getUserId, requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { parseBody } from '../utils/validation';
import * as subscriptionService from '../services/subscriptionService';

export const subscriptionRouter = Router();

const verifySchema = z.object({
  platform: z.enum(['ios', 'android', 'stub']),
  token: z.string().min(1),
});
const webhookSchema = z.object({
  userId: z.string().min(1),
  tier: z.enum(['free', 'premium']),
});

// 앱 결제 후 검증 → tier 갱신 (인증 필요)
subscriptionRouter.post(
  '/verify',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { platform, token } = parseBody(verifySchema, req.body);
    const data = await subscriptionService.activatePremium(getUserId(req), platform, token);
    const body: ApiSuccess<UserPublic> = { ok: true, data };
    res.json(body);
  }),
);

// 스토어 구독 상태 webhook (인증 토큰 아님 — 공유 시크릿으로 가드)
subscriptionRouter.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    if (env.SUBSCRIPTION_WEBHOOK_SECRET === undefined) {
      throw new AppError(404, 'NOT_FOUND', '구독 webhook 이 비활성화되어 있습니다.');
    }
    if (req.header('x-webhook-secret') !== env.SUBSCRIPTION_WEBHOOK_SECRET) {
      throw new AppError(401, 'UNAUTHORIZED', 'webhook 시크릿이 올바르지 않습니다.');
    }
    const { userId, tier } = parseBody(webhookSchema, req.body);
    await subscriptionService.setTier(userId, tier);
    const body: ApiSuccess<{ updated: true }> = { ok: true, data: { updated: true } };
    res.json(body);
  }),
);
