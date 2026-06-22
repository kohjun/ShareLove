// Anthropic(Claude) 클라이언트 — 키 없으면 비활성(호출부에서 규칙 기반 폴백).

import Anthropic from '@anthropic-ai/sdk';

import { env } from '../config/env';

// 빈 문자열(예: .env 의 `ANTHROPIC_API_KEY=`)은 미설정으로 취급
export const isClaudeConfigured =
  typeof env.ANTHROPIC_API_KEY === 'string' && env.ANTHROPIC_API_KEY.length > 0;

/** 고볼륨 대화 추천에는 고정된 Haiku 4.5 스냅샷을 기본 사용한다. */
export const CLAUDE_MODEL = env.CLAUDE_MODEL;

let cached: Anthropic | null = null;

export function getClaude(): Anthropic | null {
  if (!isClaudeConfigured) return null;
  if (cached === null) {
    cached = new Anthropic({
      timeout: 15_000,
      maxRetries: 1,
    });
  }
  return cached;
}
