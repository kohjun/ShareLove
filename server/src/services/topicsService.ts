// 대화 주제 생성 — Claude(설정 시) 구조화 출력 또는 규칙 기반 폴백.

import { z } from 'zod';

import { logger } from '../config/logger';
import { CLAUDE_MODEL, getClaude, isClaudeConfigured } from './claudeClient';

const stripCategory = (t: string): string => (t.includes(':') ? t.split(':')[1] : t);

const FALLBACK = [
  '주말엔 보통 어떻게 시간 보내세요?',
  '요즘 가장 빠져있는 게 있다면 뭐예요?',
  '최근에 가본 곳 중 또 가고 싶은 데 있어요?',
];

/** 규칙 기반 대화 주제 (Claude 미설정/실패 시 폴백) */
export function ruleBasedTopics(commonTags: string[]): string[] {
  const tags = commonTags.map(stripCategory).filter((t) => t.length > 0);
  const topics: string[] = [];
  if (tags.length > 0) {
    topics.push(`${tags[0]} 좋아하시는군요! 어쩌다 좋아하게 되셨어요?`);
  }
  if (tags.length > 1) {
    topics.push(`${tags[1]} 관련해서 최근에 해본 것 중 추천할 만한 게 있어요?`);
  }
  for (const f of FALLBACK) {
    if (topics.length >= 3) break;
    topics.push(f);
  }
  return topics.slice(0, 3);
}

const TopicsSchema = z.object({ topics: z.array(z.string()) });

const TOPICS_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['topics'],
  properties: {
    topics: { type: 'array', items: { type: 'string' } },
  },
};

const SYSTEM =
  '당신은 소개팅 대화 코치입니다. 두 사람의 공통 관심사를 바탕으로, 자연스럽고 부담 없는 ' +
  '한국어 대화 시작 질문 3개를 제안하세요. 각 질문은 한 문장, 존댓말로 작성합니다.';

async function tryClaude(commonTags: string[]): Promise<string[] | null> {
  const claude = getClaude();
  if (claude === null) return null;
  try {
    const tags = commonTags.map(stripCategory).filter((t) => t.length > 0);
    const res = await claude.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 512,
      system: SYSTEM,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: TOPICS_JSON_SCHEMA } },
      messages: [
        {
          role: 'user',
          content: `공통 관심사: ${tags.join(', ') || '(없음)'}\n대화 시작 질문 3개를 제안해 주세요.`,
        },
      ],
    });

    let jsonText = '';
    for (const block of res.content) {
      if (block.type === 'text') jsonText += block.text;
    }
    if (jsonText === '') return null;

    const parsed = TopicsSchema.safeParse(JSON.parse(jsonText));
    if (!parsed.success || parsed.data.topics.length === 0) return null;
    return parsed.data.topics.slice(0, 3);
  } catch (e) {
    logger.error('claude topics failed', { message: e instanceof Error ? e.message : 'unknown' });
    return null;
  }
}

export async function generateTopics(commonTags: string[]): Promise<string[]> {
  if (isClaudeConfigured) {
    const viaClaude = await tryClaude(commonTags);
    if (viaClaude !== null) return viaClaude;
  }
  return ruleBasedTopics(commonTags);
}
