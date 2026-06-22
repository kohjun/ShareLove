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

export async function generateTopics(
  commonTags: string[],
  allowExternalAi = false,
): Promise<string[]> {
  if (allowExternalAi && isClaudeConfigured) {
    const viaClaude = await tryClaude(commonTags);
    if (viaClaude !== null) return viaClaude;
  }
  return ruleBasedTopics(commonTags);
}

const AssistantSchema = z.object({ recommendations: z.array(z.string()) });

const ASSISTANT_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['recommendations'],
  properties: {
    recommendations: { type: 'array', items: { type: 'string' } },
  },
};

const ASSISTANT_SYSTEM =
  '당신은 소개팅 메신저의 실시간 AI 대화 조력자입니다. 대화 내역을 분석하여, 사용자가 보낼 만한 ' +
  '자연스럽고 흥미로운 한국어 추천 답변이나 이어갈 만한 질문 3개를 제안하세요. 각 제안은 존댓말, 한 문장으로 친근하게 작성합니다.';

export function ruleBasedRecommendations(history: Array<{ senderId: string; text: string }>): string[] {
  if (history.length === 0) return FALLBACK;
  const lastMsg = history[history.length - 1].text.toLowerCase();

  if (lastMsg.includes('안녕') || lastMsg.includes('반갑') || lastMsg.includes('안녕하세요')) {
    return [
      '안녕하세요! 반갑습니다. 오늘 날씨가 참 좋네요!',
      '반가워요! 주말은 잘 보내고 계신가요?',
      '안녕하세요! 매칭되어 기뻐요. 어떤 음식 좋아하세요?',
    ];
  }
  if (lastMsg.includes('뭐') || lastMsg.includes('하고') || lastMsg.includes('요즘')) {
    return [
      '저는 요즘 영화 보는 취미에 푹 빠져 있어요. 어떤 영화 좋아하세요?',
      '지금 퇴근하고 쉬는 중이에요! 보통 퇴근 후에 뭐 하세요?',
      '오늘 날씨가 좋아서 산책하고 있어요. 산책하는 거 좋아하시나요?',
    ];
  }
  if (lastMsg.includes('밥') || lastMsg.includes('먹') || lastMsg.includes('맛집') || lastMsg.includes('음식')) {
    return [
      '음식 얘기하니까 배고프네요! 어떤 종류 음식(한식/일식/양식) 선호하시나요?',
      '오, 거기 맛집 저도 가보고 싶었는데! 조만간 기회 되면 같이 가요.',
      '오늘 저녁은 가볍게 먹으려고요. 맛있는 거 챙겨 드셨나요?',
    ];
  }

  return [
    '아하, 그렇군요! 그럼 주말엔 보통 뭐 하세요?',
    '재미있겠네요! 저도 관심 있는 분야예요.',
    '오늘 하루는 어떻게 보내셨어요? 맛있는 거 드셨나요?',
  ];
}

async function tryClaudeRecommendations(
  history: Array<{ senderId: string; text: string }>,
  userId: string,
): Promise<string[] | null> {
  const claude = getClaude();
  if (claude === null) return null;
  try {
    const formattedHistory = history
      .map((m) => `${m.senderId === userId ? '나' : '상대방'}: ${m.text}`)
      .join('\n');

    const res = await claude.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 512,
      system: ASSISTANT_SYSTEM,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: ASSISTANT_JSON_SCHEMA } },
      messages: [
        {
          role: 'user',
          content: `대화 내역:\n${formattedHistory}\n\n사용자("나")가 이어서 보낼 만한 자연스러운 추천 답변이나 대화 유도 질문 3개를 제안해 주세요.`,
        },
      ],
    });

    let jsonText = '';
    for (const block of res.content) {
      if (block.type === 'text') jsonText += block.text;
    }
    if (jsonText === '') return null;

    const parsed = AssistantSchema.safeParse(JSON.parse(jsonText));
    if (!parsed.success || parsed.data.recommendations.length === 0) return null;
    return parsed.data.recommendations.slice(0, 3);
  } catch (e) {
    logger.error('claude chat assistant failed', { message: e instanceof Error ? e.message : 'unknown' });
    return null;
  }
}

export async function generateChatRecommendations(
  history: Array<{ senderId: string; text: string }>,
  userId: string,
  allowExternalAi = false,
): Promise<string[]> {
  if (allowExternalAi && isClaudeConfigured && history.length > 0) {
    const viaClaude = await tryClaudeRecommendations(history, userId);
    if (viaClaude !== null) return viaClaude;
  }
  return ruleBasedRecommendations(history);
}
