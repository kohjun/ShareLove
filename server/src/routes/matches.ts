// 매칭 라우트 — 목록/조회/응답. 모두 인증 필요. 응답은 상대 선택을 절대 노출하지 않음.

import { Router } from 'express';
import { z } from 'zod';
import type {
  ApiSuccess,
  ChatMessageView,
  ConversationTopics,
  DateRecommendations,
  MatchStateView,
} from '@sharelove/shared';

import { asyncHandler } from '../middleware/asyncHandler';
import { getUserId, requireAuth } from '../middleware/auth';
import { requirePremium } from '../middleware/requirePremium';
import { parseBody } from '../utils/validation';
import * as matchService from '../services/matchService';
import * as userService from '../services/userService';
import { generateTopics, generateChatRecommendations } from '../services/topicsService';
import { generateDateRecommendations, timeOfDay, type DateContext } from '../services/dateService';
import { getWeatherSummary } from '../services/weatherService';
import { getLocation } from '../services/locationService';
import { createMessage, listMessages } from '../services/chatService';
import { AppError } from '../middleware/errorHandler';
import { rateLimit } from '../middleware/rateLimit';
import { notifyUser } from '../services/notificationService';
import { logger } from '../config/logger';

export const matchesRouter = Router();
matchesRouter.use(requireAuth);

const respondSchema = z.object({ response: z.enum(['like', 'pass']) });
const premiumAiRateLimit = rateLimit({
  namespace: 'premium-ai',
  limit: 20,
  windowSeconds: 600,
  key: (req) => req.auth?.userId ?? req.ip ?? req.socket.remoteAddress ?? 'unknown',
});

matchesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const data = await matchService.listMyMatches(getUserId(req));
    const body: ApiSuccess<MatchStateView[]> = { ok: true, data };
    res.json(body);
  }),
);

matchesRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const data = await matchService.getMatch(getUserId(req), req.params.id);
    const body: ApiSuccess<MatchStateView> = { ok: true, data };
    res.json(body);
  }),
);

matchesRouter.post(
  '/:id/respond',
  asyncHandler(async (req, res) => {
    const { response } = parseBody(respondSchema, req.body);
    const data = await matchService.respond(getUserId(req), req.params.id, response);
    const body: ApiSuccess<MatchStateView> = { ok: true, data };
    res.json(body);
  }),
);

// 프리미엄 — AI 대화 주제 코치 (Claude 설정 시 실연동, 없으면 규칙 기반)
matchesRouter.post(
  '/:id/topics',
  requirePremium,
  premiumAiRateLimit,
  asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    const view = await matchService.getMatch(userId, req.params.id);
    const topics = await generateTopics(
      view.hint.commonTags,
      await matchService.hasCurrentAiConsentForMatch(req.params.id),
    );
    const body: ApiSuccess<ConversationTopics> = { ok: true, data: { topics } };
    res.json(body);
  }),
);

// 프리미엄 — 데이트 장소 추천 (공통태그 + 위치 + 시간대 + 날씨 → Claude/규칙기반 + 지도 딥링크)
matchesRouter.post(
  '/:id/date-recommendations',
  requirePremium,
  premiumAiRateLimit,
  asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    const view = await matchService.getMatch(userId, req.params.id); // 참가자 검증
    const me = await userService.getUserPublic(userId);
    const location = await getLocation(userId);
    const weather = location !== null ? await getWeatherSummary(location.lat, location.lng) : null;
    const ctx: DateContext = {
      commonTags: view.hint.commonTags,
      region: me.region,
      timeOfDay: timeOfDay(new Date()),
      weather,
    };
    const items = await generateDateRecommendations(
      ctx,
      await matchService.hasCurrentAiConsentForMatch(req.params.id),
    );
    const body: ApiSuccess<DateRecommendations> = { ok: true, data: { items } };
    res.json(body);
  }),
);

// 프리미엄 — 실시간 AI 대화 조력자 (맥락 인지 추천 답변)
matchesRouter.post(
  '/:id/chat-assistant',
  requirePremium,
  premiumAiRateLimit,
  asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    await matchService.getMatch(userId, req.params.id); // 참가자 검증
    const [messages, allowExternalAi] = await Promise.all([
      listMessages(req.params.id),
      matchService.hasCurrentAiConsentForMatch(req.params.id),
    ]);
    const recommendations = await generateChatRecommendations(
      messages.slice(-20),
      userId,
      allowExternalAi,
    );
    const body: ApiSuccess<{ recommendations: string[] }> = { ok: true, data: { recommendations } };
    res.json(body);
  }),
);

const messageInputSchema = z.object({ text: z.string().trim().min(1).max(2000) });
const messageListQuerySchema = z.object({
  after: z.coerce.number().int().nonnegative().optional(),
});

// Authenticated, durable chat storage.
matchesRouter.post(
  '/:id/messages',
  rateLimit({
    namespace: 'chat-send',
    limit: 30,
    windowSeconds: 60,
    key: (req) => req.auth?.userId ?? req.ip ?? req.socket.remoteAddress ?? 'unknown',
  }),
  asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    const match = await matchService.getMatch(userId, req.params.id);
    if (match.status !== 'matched') {
      throw new AppError(403, 'CHAT_NOT_AVAILABLE', '매칭이 성사된 대화만 이용할 수 있습니다.');
    }
    const { text } = parseBody(messageInputSchema, req.body);
    const msg = await createMessage(req.params.id, userId, text);
    const recipientId = match.revealedProfile?.userId;
    if (recipientId !== undefined) {
      void notifyUser(recipientId, {
        title: 'ShareLove',
        body: '새 메시지가 도착했어요.',
        data: { matchId: req.params.id, type: 'chat_message' },
      }).catch((error: unknown) => {
        logger.error('chat push dispatch failed', {
          matchId: req.params.id,
          message: error instanceof Error ? error.message : 'unknown',
        });
      });
    }
    const body: ApiSuccess<ChatMessageView> = { ok: true, data: msg };
    res.json(body);
  }),
);

matchesRouter.get(
  '/:id/messages',
  asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    const match = await matchService.getMatch(userId, req.params.id);
    if (match.status !== 'matched') {
      throw new AppError(403, 'CHAT_NOT_AVAILABLE', '매칭이 성사된 대화만 이용할 수 있습니다.');
    }
    const query = messageListQuerySchema.safeParse(req.query);
    if (!query.success) {
      throw new AppError(400, 'VALIDATION_ERROR', '메시지 조회 기준이 올바르지 않습니다.');
    }
    const messages = await listMessages(req.params.id, query.data.after);
    const body: ApiSuccess<ChatMessageView[]> = { ok: true, data: messages };
    res.json(body);
  }),
);

// 채팅방 나가기 (매칭 종료)
matchesRouter.post(
  '/:id/leave',
  asyncHandler(async (req, res) => {
    const userId = getUserId(req);
    await matchService.leaveMatch(userId, req.params.id);
    const body: ApiSuccess<{ success: true }> = { ok: true, data: { success: true } };
    res.json(body);
  }),
);
