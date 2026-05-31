// Anthropic(Claude) 클라이언트 — 키 없으면 비활성(호출부에서 규칙 기반 폴백).

import Anthropic from '@anthropic-ai/sdk';

import { env } from '../config/env';

// 빈 문자열(예: .env 의 `ANTHROPIC_API_KEY=`)은 미설정으로 취급
export const isClaudeConfigured =
  typeof env.ANTHROPIC_API_KEY === 'string' && env.ANTHROPIC_API_KEY.length > 0;

/** 비용/지연이 부담되면 'claude-sonnet-4-6' 또는 'claude-haiku-4-5' 로 교체 가능 (고볼륨 경로) */
export const CLAUDE_MODEL = 'claude-opus-4-8';

let cached: Anthropic | null = null;

export function getClaude(): Anthropic | null {
  if (!isClaudeConfigured) return null;
  if (cached === null) cached = new Anthropic(); // ANTHROPIC_API_KEY 자동 사용
  return cached;
}
