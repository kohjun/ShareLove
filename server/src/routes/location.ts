// 위치 라우트 — POST /api/location (인증). 위치 저장만; 근접 대상 신원은 반환하지 않음(프라이버시).

import { Router } from 'express';
import { z } from 'zod';
import type { ApiSuccess } from '@sharelove/shared';

import { asyncHandler } from '../middleware/asyncHandler';
import { getUserId, requireAuth } from '../middleware/auth';
import { parseBody } from '../utils/validation';
import { saveLocation, teleportLocation, cancelTeleport } from '../services/locationService';
import { prisma } from '../config/prisma';
import { AppError } from '../middleware/errorHandler';

export const locationRouter = Router();
locationRouter.use(requireAuth);

const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

const requireVip = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { subscriptionTier: true },
  });
  if (user === null) throw new AppError(404, 'USER_NOT_FOUND', '유저를 찾을 수 없습니다.');
  if (user.subscriptionTier !== 'vip') {
    throw new AppError(403, 'VIP_REQUIRED', 'VIP 회원 전용 기능입니다.');
  }
};

locationRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const point = parseBody(locationSchema, req.body);
    await saveLocation(getUserId(req), point);
    const body: ApiSuccess<{ saved: true }> = { ok: true, data: { saved: true } };
    res.json(body);
  }),
);

locationRouter.post(
  '/teleport',
  asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    await requireVip(userId);
    const point = parseBody(locationSchema, req.body);
    await teleportLocation(userId, point);
    const body: ApiSuccess<{ teleported: true }> = { ok: true, data: { teleported: true } };
    res.json(body);
  }),
);

locationRouter.delete(
  '/teleport',
  asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    await requireVip(userId);
    await cancelTeleport(userId);
    const body: ApiSuccess<{ canceled: true }> = { ok: true, data: { canceled: true } };
    res.json(body);
  }),
);
