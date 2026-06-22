// 신고 라우트 — 유저가 위험 유저 신고 (인증 필요).

import { Router } from 'express';
import { z } from 'zod';
import type { ApiSuccess } from '@sharelove/shared';

import { asyncHandler } from '../middleware/asyncHandler';
import { getUserId, requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { parseBody } from '../utils/validation';
import { createReport } from '../services/reportService';

export const reportsRouter = Router();
reportsRouter.use(requireAuth);

const schema = z.object({
  reportedUserId: z.string().min(1).max(191),
  reason: z.string().trim().min(1).max(500),
});

reportsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const me = getUserId(req);
    const { reportedUserId, reason } = parseBody(schema, req.body);
    if (reportedUserId === me) {
      throw new AppError(400, 'INVALID_REPORT', '자기 자신은 신고할 수 없습니다.');
    }
    await createReport(me, reportedUserId, reason);
    const body: ApiSuccess<{ submitted: true }> = { ok: true, data: { submitted: true } };
    res.json(body);
  }),
);
