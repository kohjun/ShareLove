import { Router } from 'express';
import { z } from 'zod';
import type { ApiSuccess, UserPublic } from '@sharelove/shared';

import { env } from '../config/env';
import { asyncHandler } from '../middleware/asyncHandler';
import { getUserId, requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { parseBody } from '../utils/validation';
import { secretsEqual } from '../utils/secrets';
import * as subscriptionService from '../services/subscriptionService';
import * as subscriptionWebhookService from '../services/subscriptionWebhookService';

export const subscriptionRouter = Router();

const verifySchema = z.object({
  platform: z.enum(['ios', 'android', 'stub']),
  token: z.string().min(1),
});

const purchaseSchema = z.object({
  tier: z.enum(['free', 'premium', 'vip']),
});

const webhookSchema = z
  .object({
    api_version: z.string(),
    event: z
      .object({
        id: z.string().min(1),
        app_user_id: z.string().optional(),
        original_app_user_id: z.string().optional(),
        aliases: z.array(z.string()).optional(),
        transferred_to: z.array(z.string()).optional(),
      })
      .passthrough(),
  })
  .passthrough();

// Development-only receipt stub retained for local UI testing.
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

// The server is authoritative: it reads current entitlements from RevenueCat.
subscriptionRouter.post(
  '/sync',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await subscriptionService.syncRevenueCatSubscription(getUserId(req));
    const body: ApiSuccess<UserPublic> = { ok: true, data };
    res.json(body);
  }),
);

// Development-only tier switch. This endpoint can never be enabled in production.
subscriptionRouter.post(
  '/purchase',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!env.ALLOW_STUB_PURCHASES || env.NODE_ENV === 'production') {
      throw new AppError(404, 'NOT_FOUND', '개발용 결제 API가 비활성화되어 있습니다.');
    }
    const { tier } = parseBody(purchaseSchema, req.body);
    const data = await subscriptionService.setTier(getUserId(req), tier);
    const body: ApiSuccess<UserPublic> = { ok: true, data };
    res.json(body);
  }),
);

subscriptionRouter.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    if (env.SUBSCRIPTION_WEBHOOK_SECRET === undefined) {
      throw new AppError(404, 'NOT_FOUND', '구독 webhook이 비활성화되어 있습니다.');
    }
    if (!secretsEqual(req.header('authorization'), env.SUBSCRIPTION_WEBHOOK_SECRET)) {
      throw new AppError(401, 'UNAUTHORIZED', 'webhook 인증값이 올바르지 않습니다.');
    }

    const { event } = parseBody(webhookSchema, req.body);
    const reservation = await subscriptionWebhookService.reserveSubscriptionWebhookEvent(event.id);
    if (reservation === 'processed') {
      const body: ApiSuccess<{ updated: true; eventId: string; duplicate: true }> = {
        ok: true,
        data: { updated: true, eventId: event.id, duplicate: true },
      };
      res.json(body);
      return;
    }

    const userIds = new Set(
      [
        event.app_user_id,
        event.original_app_user_id,
        ...(event.aliases ?? []),
        ...(event.transferred_to ?? []),
      ].filter((id): id is string => id !== undefined && id.length > 0),
    );
    const internalUserIds = Array.from(userIds).filter(
      (userId) => z.string().uuid().safeParse(userId).success,
    );

    await Promise.all(
      internalUserIds.map(async (userId) => {
        try {
          await subscriptionService.syncRevenueCatSubscription(userId);
        } catch (error) {
          if (error instanceof AppError && error.status === 404) return;
          throw error;
        }
      }),
    );

    await subscriptionWebhookService.markSubscriptionWebhookEventProcessed(event.id);

    const body: ApiSuccess<{ updated: true; eventId: string; duplicate: boolean }> = {
      ok: true,
      data: { updated: true, eventId: event.id, duplicate: false },
    };
    res.json(body);
  }),
);
