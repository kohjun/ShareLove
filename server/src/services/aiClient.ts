// ai-engine(FastAPI) HTTP 클라이언트 — 배치 호환성 평가.

import type { AiUserProfile, CompatibilityResult } from '@sharelove/shared';

import { env } from '../config/env';

export interface CompatibilityPair {
  userA: AiUserProfile;
  userB: AiUserProfile;
}

/** 다수 쌍을 ai-engine 에서 일괄 평가. 입력 순서와 결과 순서 동일. */
export async function scoreCompatibilityBatch(
  pairs: CompatibilityPair[],
): Promise<CompatibilityResult[]> {
  if (pairs.length === 0) return [];
  const res = await fetch(`${env.AI_ENGINE_URL}/compatibility/batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pairs }),
  });
  if (!res.ok) {
    throw new Error(`ai-engine /compatibility/batch responded ${res.status}`);
  }
  return (await res.json()) as CompatibilityResult[];
}
