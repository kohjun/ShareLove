// 관리자 라우트 — 매칭 라운드 수동 트리거(테스트/운영). ADMIN_API_TOKEN 헤더 가드.

import { Router } from 'express';
import { z } from 'zod';
import type { AdminStats, ApiSuccess, ReportView } from '@sharelove/shared';

import { env } from '../config/env';
import { asyncHandler } from '../middleware/asyncHandler';
import { AppError } from '../middleware/errorHandler';
import { parseBody } from '../utils/validation';
import { runMatchingRound } from '../services/matchingService';
import { getStats, listReports, resolveReport } from '../services/adminStatsService';
import { secretsEqual } from '../utils/secrets';

export const adminRouter = Router();

adminRouter.use((req, _res, next) => {
  if (env.ADMIN_API_TOKEN === undefined) {
    throw new AppError(404, 'NOT_FOUND', '관리자 API가 비활성화되어 있습니다.');
  }
  if (!secretsEqual(req.header('x-admin-token'), env.ADMIN_API_TOKEN)) {
    throw new AppError(401, 'UNAUTHORIZED', '관리자 토큰이 올바르지 않습니다.');
  }
  next();
});

adminRouter.post(
  '/matching/run',
  asyncHandler(async (_req, res) => {
    const candidates = await runMatchingRound();
    const body: ApiSuccess<{ candidates: number }> = {
      ok: true,
      data: { candidates: candidates.length },
    };
    res.json(body);
  }),
);

// 집계 통계 (일별 알림 수 · 매칭 성사율 · 유료 전환율 · 대기 신고)
adminRouter.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const data = await getStats();
    const body: ApiSuccess<AdminStats> = { ok: true, data };
    res.json(body);
  }),
);

// 위험 유저 신고 목록
adminRouter.get(
  '/reports',
  asyncHandler(async (_req, res) => {
    const data = await listReports();
    const body: ApiSuccess<ReportView[]> = { ok: true, data };
    res.json(body);
  }),
);

const resolveSchema = z.object({ status: z.enum(['reviewed', 'actioned']) });
adminRouter.post(
  '/reports/:id/resolve',
  asyncHandler(async (req, res) => {
    const { status } = parseBody(resolveSchema, req.body);
    await resolveReport(req.params.id, status);
    const body: ApiSuccess<{ updated: true }> = { ok: true, data: { updated: true } };
    res.json(body);
  }),
);
