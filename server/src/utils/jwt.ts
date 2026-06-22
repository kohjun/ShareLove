// 자체 JWT 발급/검증 (Firebase 검증 이후 세션 토큰).

import jwt from 'jsonwebtoken';
import type { JwtPayload, SubscriptionTier } from '@sharelove/shared';

import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';

type TokenSubject = Omit<JwtPayload, 'type'>;

export function signAccessToken(payload: TokenSubject): string {
  return jwt.sign({ ...payload, type: 'access' }, env.JWT_SECRET, {
    expiresIn: env.JWT_ACCESS_TTL,
  });
}

export function signRefreshToken(payload: TokenSubject): string {
  return jwt.sign({ ...payload, type: 'refresh' }, env.JWT_SECRET, {
    expiresIn: env.JWT_REFRESH_TTL,
  });
}

export function verifyToken(
  token: string,
  expectedType: JwtPayload['type'] = 'access',
): JwtPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (typeof decoded === 'string') {
      throw new Error('unexpected string payload');
    }
    const sub = decoded.sub;
    const tier = (decoded as { tier?: unknown }).tier;
    const type = (decoded as { type?: unknown }).type;
    if (
      typeof sub !== 'string' ||
      (tier !== 'free' && tier !== 'premium' && tier !== 'vip') ||
      type !== expectedType
    ) {
      throw new Error('invalid payload shape');
    }
    return { sub, tier: tier as SubscriptionTier, type: expectedType };
  } catch {
    throw new AppError(401, 'INVALID_TOKEN', '유효하지 않거나 만료된 토큰입니다.');
  }
}
