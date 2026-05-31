// 서버 엔드포인트 타입 안전 래퍼 (shared DTO 사용).

import type {
  AuthSession,
  ConversationTopics,
  DateRecommendations,
  MatchStateView,
  ProfileImageUploadTarget,
  SetPreferencesInput,
  SetTagsInput,
  UpdateBasicInfoInput,
  UserPublic,
  VerifySubscriptionInput,
} from '@sharelove/shared';

import { request } from './client';

export const api = {
  verifyPhone: (idToken: string) =>
    request<AuthSession>('/auth/verify', { method: 'POST', body: { idToken } }),

  getMe: () => request<UserPublic>('/users/me', { auth: true }),

  updateBasicInfo: (input: UpdateBasicInfoInput) =>
    request<UserPublic>('/users/me/basic-info', { method: 'PATCH', body: input, auth: true }),

  setTags: (input: SetTagsInput) =>
    request<UserPublic>('/users/me/tags', { method: 'PUT', body: input, auth: true }),

  setPreferences: (input: SetPreferencesInput) =>
    request<UserPublic>('/users/me/preferences', { method: 'PUT', body: input, auth: true }),

  getImageUploadUrl: (contentType: string) =>
    request<ProfileImageUploadTarget>('/users/me/profile-image/upload-url', {
      method: 'POST',
      body: { contentType },
      auth: true,
    }),

  setProfileImage: (url: string) =>
    request<UserPublic>('/users/me/profile-image', { method: 'PUT', body: { url }, auth: true }),

  postLocation: (point: { lat: number; lng: number }) =>
    request<{ saved: true }>('/location', { method: 'POST', body: point, auth: true }),

  // ── 매칭 (Step 5) ──
  listMatches: () => request<MatchStateView[]>('/matches', { auth: true }),

  getMatch: (id: string) => request<MatchStateView>(`/matches/${id}`, { auth: true }),

  respondMatch: (id: string, response: 'like' | 'pass') =>
    request<MatchStateView>(`/matches/${id}/respond`, {
      method: 'POST',
      body: { response },
      auth: true,
    }),

  registerPushToken: (token: string) =>
    request<{ saved: true }>('/users/me/push-token', {
      method: 'PUT',
      body: { token },
      auth: true,
    }),

  // 프리미엄 — AI 대화 주제
  getTopics: (matchId: string) =>
    request<ConversationTopics>(`/matches/${matchId}/topics`, { method: 'POST', auth: true }),

  // 프리미엄 — 데이트 장소 추천
  getDateRecommendations: (matchId: string) =>
    request<DateRecommendations>(`/matches/${matchId}/date-recommendations`, {
      method: 'POST',
      auth: true,
    }),

  // 구독 — 결제 검증 → 갱신된 유저(tier) 반환
  verifySubscription: (input: VerifySubscriptionInput) =>
    request<UserPublic>('/subscription/verify', { method: 'POST', body: input, auth: true }),

  // 신고 (위험 유저)
  reportUser: (reportedUserId: string, reason: string) =>
    request<{ submitted: true }>('/reports', {
      method: 'POST',
      body: { reportedUserId, reason },
      auth: true,
    }),
};

