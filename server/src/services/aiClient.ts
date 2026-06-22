// ai-engine(FastAPI) HTTP 클라이언트 — 배치 호환성 평가.

import {
  BEHAVIOR_WEIGHT,
  COMMON_TAGS_MAX,
  COMPATIBILITY_THRESHOLD,
  TAG_WEIGHT,
  type AiUserProfile,
  type CompatibilityResult,
} from '@sharelove/shared';

import { env } from '../config/env';
import { logger } from '../config/logger';

export interface CompatibilityPair {
  userA: AiUserProfile;
  userB: AiUserProfile;
}

function jaccard(a: string[], b: string[]): number {
  const setA = new Set(a);
  const setB = new Set(b);
  const union = new Set([...setA, ...setB]);
  if (union.size === 0) return 0;
  let intersection = 0;
  setA.forEach((value) => {
    if (setB.has(value)) intersection += 1;
  });
  return intersection / union.size;
}

function cosine(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let index = 0; index < a.length; index += 1) {
    dot += a[index] * b[index];
    normA += a[index] ** 2;
    normB += b[index] ** 2;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function scoreCompatibilityLocally(pair: CompatibilityPair): CompatibilityResult {
  const tagScore = jaccard(pair.userA.tags, pair.userB.tags);
  const hasBehavior =
    pair.userA.behaviorVector.length > 0 && pair.userB.behaviorVector.length > 0;
  const raw = hasBehavior
    ? TAG_WEIGHT * tagScore +
      BEHAVIOR_WEIGHT *
        cosine(pair.userA.behaviorVector, pair.userB.behaviorVector)
    : tagScore;
  const score = Math.round(Math.max(0, Math.min(1, raw)) * 10_000) / 10_000;
  const tagsB = new Set(pair.userB.tags);
  const commonTags = pair.userA.tags
    .filter((tag) => tagsB.has(tag))
    .slice(0, COMMON_TAGS_MAX);
  return {
    score,
    commonTags,
    isMatchCandidate: score >= COMPATIBILITY_THRESHOLD,
  };
}

function validResults(value: unknown, expectedLength: number): value is CompatibilityResult[] {
  return (
    Array.isArray(value) &&
    value.length === expectedLength &&
    value.every(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.score === 'number' &&
        Array.isArray(item.commonTags) &&
        item.commonTags.every((tag: unknown) => typeof tag === 'string') &&
        typeof item.isMatchCandidate === 'boolean',
    )
  );
}

/** 다수 쌍을 ai-engine 에서 일괄 평가. 입력 순서와 결과 순서 동일. */
export async function scoreCompatibilityBatch(
  pairs: CompatibilityPair[],
): Promise<CompatibilityResult[]> {
  if (pairs.length === 0) return [];
  try {
    const res = await fetch(`${env.AI_ENGINE_URL}/compatibility/batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pairs }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      throw new Error(`ai-engine /compatibility/batch responded ${res.status}`);
    }
    const value: unknown = await res.json();
    if (!validResults(value, pairs.length)) {
      throw new Error('ai-engine returned an invalid response');
    }
    return value;
  } catch (error) {
    logger.warn('ai-engine unavailable; using local compatibility fallback', {
      message: error instanceof Error ? error.message : 'unknown',
      pairs: pairs.length,
    });
    return pairs.map(scoreCompatibilityLocally);
  }
}
