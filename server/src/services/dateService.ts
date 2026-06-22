// 데이트 장소 추천 — Claude(설정 시) 구조화 출력 또는 규칙 기반 폴백 + 지도 딥링크.

import { z } from 'zod';
import type { DateRecommendation, DateRecommendationCard } from '@sharelove/shared';

import { logger } from '../config/logger';
import { CLAUDE_MODEL, getClaude, isClaudeConfigured } from './claudeClient';

export interface DateContext {
  commonTags: string[];
  region: string | null;
  timeOfDay: string;
  weather: string | null;
}

export function timeOfDay(now: Date): string {
  const h = now.getHours();
  if (h < 6) return '새벽';
  if (h < 11) return '아침';
  if (h < 14) return '점심';
  if (h < 18) return '오후';
  if (h < 21) return '저녁';
  return '밤';
}

const stripCategory = (t: string): string => (t.includes(':') ? t.split(':')[1] : t);

function buildDeeplinks(query: string): { kakaoMapUrl: string; naverMapUrl: string } {
  const q = encodeURIComponent(query);
  return {
    kakaoMapUrl: `https://map.kakao.com/link/search/${q}`,
    naverMapUrl: `https://map.naver.com/v5/search/${q}`,
  };
}

// 응답 검증용 (zod v3) — SDK zod 헬퍼 대신 원시 JSON 스키마 + 수동 검증으로 버전 결합 제거
const RecsSchema = z.object({
  items: z.array(
    z.object({
      title: z.string(),
      category: z.string(),
      reason: z.string(),
      mapQuery: z.string(),
    }),
  ),
});

// Claude structured outputs 용 원시 JSON 스키마 (모든 object 에 additionalProperties:false 필요)
const RECS_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['items'],
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'category', 'reason', 'mapQuery'],
        properties: {
          title: { type: 'string' },
          category: { type: 'string' },
          reason: { type: 'string' },
          mapQuery: { type: 'string' },
        },
      },
    },
  },
};

const SYSTEM =
  '당신은 한국의 데이트 장소 큐레이터입니다. 두 사람의 공통 관심사·지역·시간대·날씨를 고려해 ' +
  '가볼 만한 데이트 장소 3곳을 추천합니다. 각 항목은 title(장소 성격), category(카페/레스토랑/액티비티/전시 등), ' +
  'reason(추천 이유 한 문장, 존댓말), mapQuery(지도 검색어, "지역 + 업종" 형태)로 구성합니다. 비가 오면 실내를 우선합니다.';

async function tryClaude(ctx: DateContext): Promise<DateRecommendation[] | null> {
  const claude = getClaude();
  if (claude === null) return null;
  try {
    const userPrompt =
      `공통 관심사: ${ctx.commonTags.map(stripCategory).join(', ') || '(없음)'}\n` +
      `지역: ${ctx.region ?? '미상'}\n시간대: ${ctx.timeOfDay}\n날씨: ${ctx.weather ?? '미상'}\n\n` +
      '위 조건에 맞는 데이트 장소 3곳을 추천해 주세요.';
    const res = await claude.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 1024,
      system: SYSTEM,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: RECS_JSON_SCHEMA } },
      messages: [{ role: 'user', content: userPrompt }],
    });

    let jsonText = '';
    for (const block of res.content) {
      if (block.type === 'text') jsonText += block.text;
    }
    if (jsonText === '') return null;

    const parsed = RecsSchema.safeParse(JSON.parse(jsonText));
    if (!parsed.success || parsed.data.items.length === 0) return null;
    return parsed.data.items;
  } catch (e) {
    logger.error('claude date recs failed', { message: e instanceof Error ? e.message : 'unknown' });
    return null;
  }
}

function fallback(ctx: DateContext): DateRecommendation[] {
  const region = ctx.region ?? '근처';
  const tag = ctx.commonTags.map(stripCategory)[0] ?? '취향';
  const rainy = ctx.weather?.includes('비') ?? false;
  return [
    {
      title: `${region} 분위기 좋은 카페`,
      category: '카페',
      reason: `대화 나누기 좋고 ${tag} 이야기 풀기 좋아요.`,
      mapQuery: `${region} 카페`,
    },
    {
      title: `${region} 맛집`,
      category: '레스토랑',
      reason: `${ctx.timeOfDay}에 함께 식사하며 가까워지기 좋아요.`,
      mapQuery: `${region} 맛집`,
    },
    rainy
      ? {
          title: `${region} 실내 전시`,
          category: '전시',
          reason: '비 오는 날 실내에서 천천히 둘러보기 좋아요.',
          mapQuery: `${region} 전시`,
        }
      : {
          title: `${region} 산책 코스`,
          category: '액티비티',
          reason: '가볍게 걸으며 이야기 나누기 좋아요.',
          mapQuery: `${region} 공원`,
        },
  ];
}

export async function generateDateRecommendations(
  ctx: DateContext,
  allowExternalAi = false,
): Promise<DateRecommendationCard[]> {
  const recs = allowExternalAi && isClaudeConfigured ? await tryClaude(ctx) : null;
  const base = (recs ?? fallback(ctx)).slice(0, 3);
  return base.map((r) => ({ ...r, ...buildDeeplinks(r.mapQuery) }));
}
