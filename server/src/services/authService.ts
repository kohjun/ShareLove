// 인증 흐름 — Firebase ID 토큰 검증 → 유저 upsert → 자체 JWT 발급/갱신.

import type { AuthSession, AuthTokens, JwtPayload } from '@sharelove/shared';

import { env } from '../config/env';
import { verifyFirebaseIdToken } from '../config/firebase';
import { signAccessToken, signRefreshToken, verifyToken } from '../utils/jwt';
import { toUserPublic, upsertUserByFirebase } from './userService';

function issueTokens(payload: JwtPayload): AuthTokens {
  return {
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
    expiresIn: env.JWT_ACCESS_TTL,
  };
}

export async function verifyAndIssue(idToken: string): Promise<AuthSession> {
  const { uid, phone } = await verifyFirebaseIdToken(idToken);
  const { user, isNew } = await upsertUserByFirebase(uid, phone);
  const tokens = issueTokens({ sub: user.id, tier: user.subscriptionTier });
  return { tokens, user: toUserPublic(user), isNewUser: isNew };
}

export function refreshAccess(refreshToken: string): AuthTokens {
  const payload = verifyToken(refreshToken);
  return issueTokens({ sub: payload.sub, tier: payload.tier });
}
