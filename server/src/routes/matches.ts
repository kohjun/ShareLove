// 매칭 라우트 — 목록/조회/응답. 모두 인증 필요. 응답은 상대 선택을 절대 노출하지 않음.

import { Router } from 'express';
import { z } from 'zod';
import type {
  ApiSuccess,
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
import { generateTopics } from '../services/topicsService';
import { generateDateRecommendations, timeOfDay, type DateContext } from '../services/dateService';
import { getWeatherSummary } from '../services/weatherService';
import { getLocation } from '../services/locationService';

export const matchesRouter = Router();
matchesRouter.use(requireAuth);

const respondSchema = z.object({ response: z.enum(['like', 'pass']) });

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
  asyncHandler(async (req, res) => {
    const view = await matchService.getMatch(getUserId(req), req.params.id); // 참가자 검증
    const topics = await generateTopics(view.hint.commonTags);
    const body: ApiSuccess<ConversationTopics> = { ok: true, data: { topics } };
    res.json(body);
  }),
);

// 프리미엄 — 데이트 장소 추천 (공통태그 + 위치 + 시간대 + 날씨 → Claude/규칙기반 + 지도 딥링크)
matchesRouter.post(
  '/:id/date-recommendations',
  requirePremium,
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
    const items = await generateDateRecommendations(ctx);
    const body: ApiSuccess<DateRecommendations> = { ok: true, data: { items } };
    res.json(body);
  }),
);
