// JWT 인증 미들웨어 — Bearer 토큰 검증 후 req.auth 채움.

import type { Request, RequestHandler } from 'express';

import { verifyToken } from '../utils/jwt';
import { AppError } from './errorHandler';

export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.header('authorization');
  if (header === undefined || !header.startsWith('Bearer ')) {
    throw new AppError(401, 'UNAUTHORIZED', '인증 토큰이 필요합니다.');
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token); // 실패 시 AppError(401)
  req.auth = { userId: payload.sub, tier: payload.tier };
  next();
};

/** 라우트 핸들러에서 인증된 userId 추출 (requireAuth 이후 보장) */
export function getUserId(req: Request): string {
  if (req.auth === undefined) {
    throw new AppError(401, 'UNAUTHORIZED', '인증이 필요합니다.');
  }
  return req.auth.userId;
}
