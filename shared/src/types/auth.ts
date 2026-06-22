// 인증 계약 — Firebase Phone Auth(클라이언트) → ID 토큰 → 서버 검증 → 자체 JWT 발급.

import type { SubscriptionTier } from './user';
import type { AuthTokens } from './api';
import type { UserPublic } from './onboarding';

/** 클라이언트가 Firebase 전화 인증 후 받은 ID 토큰을 서버로 전달 */
export interface VerifyPhoneRequest {
  idToken: string;
  legalConsent: true;
  legalVersion: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

/** FCM 디바이스 토큰 등록 (Step 5 푸시 알림) */
export interface DeviceTokenInput {
  token: string;
}

/** 자체 JWT 페이로드 (access/refresh 공통 식별) */
export interface JwtPayload {
  /** user id */
  sub: string;
  tier: SubscriptionTier;
  type: 'access' | 'refresh';
}

/** 인증 성공 시 클라이언트로 반환 */
export interface AuthSession {
  tokens: AuthTokens;
  user: UserPublic;
  /** 최초 가입(온보딩 필요) 여부 */
  isNewUser: boolean;
}
