// 인증 흐름 — Firebase ID 토큰 검증 → 유저 upsert → 자체 JWT 발급/갱신.

import type { AuthSession, AuthTokens, JwtPayload } from '@sharelove/shared';

import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { verifyFirebaseIdToken } from '../config/firebase';
import { AppError } from '../middleware/errorHandler';
import { signAccessToken, signRefreshToken, verifyToken } from '../utils/jwt';
import { acceptLegalTerms, toUserPublic, upsertUserByFirebase } from './userService';

function issueTokens(payload: JwtPayload): AuthTokens {
  const subject = { sub: payload.sub, tier: payload.tier };
  return {
    accessToken: signAccessToken(subject),
    refreshToken: signRefreshToken(subject),
    expiresIn: env.JWT_ACCESS_TTL,
  };
}

export async function verifyAndIssue(
  idToken: string,
  legalVersion: string,
): Promise<AuthSession> {
  if (legalVersion !== env.LEGAL_VERSION) {
    throw new AppError(409, 'LEGAL_VERSION_OUTDATED', '최신 약관 동의가 필요합니다.');
  }
  const { uid, phone } = await verifyFirebaseIdToken(idToken);
  const { user: existingUser, isNew } = await upsertUserByFirebase(uid, phone);
  if (existingUser.suspendedAt !== null) {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', '운영 정책에 따라 이용이 제한된 계정입니다.');
  }
  const user = await acceptLegalTerms(existingUser.id, legalVersion);
  const tokens = issueTokens({ sub: user.id, tier: user.subscriptionTier, type: 'access' });
  return { tokens, user: toUserPublic(user), isNewUser: isNew };
}

export async function refreshAccess(refreshToken: string): Promise<AuthTokens> {
  const payload = verifyToken(refreshToken, 'refresh');
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { subscriptionTier: true, suspendedAt: true },
  });
  if (user === null) {
    throw new AppError(401, 'INVALID_TOKEN', '삭제되었거나 존재하지 않는 계정입니다.');
  }
  if (user.suspendedAt !== null) {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', '운영 정책에 따라 이용이 제한된 계정입니다.');
  }
  return issueTokens({
    sub: payload.sub,
    tier: user.subscriptionTier,
    type: 'access',
  });
}
