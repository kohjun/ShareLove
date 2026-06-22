// 서버 엔드포인트 타입 안전 래퍼 (shared DTO 사용).

import type {
  AuthSession,
  BlockedUserView,
  ChatMessageView,
  ConversationTopics,
  DateRecommendations,
  MatchStateView,
  ProfileImageUploadTarget,
  SetPreferencesInput,
  SetTagsInput,
  UpdateBasicInfoInput,
  UpdateMatchSettingsInput,
  UserMatchSettings,
  UserPublic,
  VerifySubscriptionInput,
} from '@sharelove/shared';

import { request } from './client';
import { config } from '../config/env';

export const api = {
  verifyPhone: (idToken: string) =>
    request<AuthSession>('/auth/verify', {
      method: 'POST',
      body: {
        idToken,
        legalConsent: true,
        legalVersion: config.legal.version,
      },
    }),

  getMe: () => request<UserPublic>('/users/me', { auth: true }),

  setAiConsent: (accepted: boolean, version: string) =>
    request<UserPublic>('/users/me/ai-consent', {
      method: 'PUT',
      body: { accepted, version },
      auth: true,
    }),

  deleteAccount: () =>
    request<{ deleted: true }>('/users/me', {
      method: 'DELETE',
      body: { confirmation: 'DELETE' },
      auth: true,
    }),

  updateBasicInfo: (input: UpdateBasicInfoInput) =>
    request<UserPublic>('/users/me/basic-info', { method: 'PATCH', body: input, auth: true }),

  setTags: (input: SetTagsInput) =>
    request<UserPublic>('/users/me/tags', { method: 'PUT', body: input, auth: true }),

  setPreferences: (input: SetPreferencesInput) =>
    request<UserPublic>('/users/me/preferences', { method: 'PUT', body: input, auth: true }),

  getMatchSettings: () =>
    request<UserMatchSettings>('/users/me/match-settings', { auth: true }),

  updateMatchSettings: (input: UpdateMatchSettingsInput) =>
    request<UserMatchSettings>('/users/me/match-settings', {
      method: 'PUT',
      body: input,
      auth: true,
    }),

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

  unregisterPushToken: () =>
    request<{ cleared: true }>('/users/me/push-token', {
      method: 'DELETE',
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

  syncSubscription: () =>
    request<UserPublic>('/subscription/sync', { method: 'POST', auth: true }),

  // 구독 — 개발 환경에서만 활성화되는 모의 결제
  purchaseSubscription: (tier: 'free' | 'premium' | 'vip') =>
    request<UserPublic>('/subscription/purchase', { method: 'POST', body: { tier }, auth: true }),

  // VIP 전용 가상 위치 이동
  teleportLocation: (point: { lat: number; lng: number }) =>
    request<{ teleported: true }>('/location/teleport', { method: 'POST', body: point, auth: true }),

  // VIP 전용 가상 위치 해제
  cancelTeleport: () =>
    request<{ canceled: true }>('/location/teleport', { method: 'DELETE', auth: true }),

  // 프리미엄 — 실시간 AI 대화 조력자 (맥락 인지 추천 답변)
  getChatAssistantRecommendations: (matchId: string) =>
    request<{ recommendations: string[] }>(`/matches/${matchId}/chat-assistant`, {
      method: 'POST',
      auth: true,
    }),

  // 서버 영속 채팅 메시지 전송
  sendChatMessage: (matchId: string, text: string) =>
    request<ChatMessageView>(`/matches/${matchId}/messages`, {
      method: 'POST',
      body: { text },
      auth: true,
    }),

  // 서버 영속 채팅 메시지 목록 조회
  getChatMessages: (matchId: string, afterTimestamp?: number) =>
    request<ChatMessageView[]>(
      `/matches/${matchId}/messages${
        afterTimestamp !== undefined ? `?after=${afterTimestamp}` : ''
      }`,
      {
        method: 'GET',
        auth: true,
      },
    ),

  // 신고 (위험 유저)
  reportUser: (reportedUserId: string, reason: string) =>
    request<{ submitted: true }>('/reports', {
      method: 'POST',
      body: { reportedUserId, reason },
      auth: true,
    }),

  blockUser: (blockedUserId: string) =>
    request<{ blocked: true }>(`/blocks/${blockedUserId}`, {
      method: 'PUT',
      auth: true,
    }),

  listBlockedUsers: () => request<BlockedUserView[]>('/blocks', { auth: true }),

  unblockUser: (blockedUserId: string) =>
    request<{ blocked: false }>(`/blocks/${blockedUserId}`, {
      method: 'DELETE',
      auth: true,
    }),

  // 채팅방 나가기 (매칭 종료)
  leaveMatch: (matchId: string) =>
    request<{ success: true }>(`/matches/${matchId}/leave`, { method: 'POST', auth: true }),
};
