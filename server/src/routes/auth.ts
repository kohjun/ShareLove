// 인증 라우트 — POST /api/auth/verify, POST /api/auth/refresh

import { Router } from 'express';
import { z } from 'zod';
import type { ApiSuccess, AuthSession, AuthTokens } from '@sharelove/shared';

import { asyncHandler } from '../middleware/asyncHandler';
import { parseBody } from '../utils/validation';
import { refreshAccess, verifyAndIssue } from '../services/authService';

export const authRouter = Router();

const verifySchema = z.object({
  idToken: z.string().min(1),
  legalConsent: z.literal(true),
  legalVersion: z.string().min(1).max(40),
});
const refreshSchema = z.object({ refreshToken: z.string().min(1) });

authRouter.post(
  '/verify',
  asyncHandler(async (req, res) => {
    const { idToken, legalVersion } = parseBody(verifySchema, req.body);
    const session = await verifyAndIssue(idToken, legalVersion);
    const body: ApiSuccess<AuthSession> = { ok: true, data: session };
    res.status(200).json(body);
  }),
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const { refreshToken } = parseBody(refreshSchema, req.body);
    const tokens: AuthTokens = await refreshAccess(refreshToken);
    const body: ApiSuccess<AuthTokens> = { ok: true, data: tokens };
    res.status(200).json(body);
  }),
);
