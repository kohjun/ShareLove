// 주기 매칭 스케줄러 — MATCHING_ENABLED=true 일 때만 가동.

import { env } from '../config/env';
import { logger } from '../config/logger';
import { expireStaleMatches } from './matchService';
import { runMatchingRound } from './matchingService';

let timer: NodeJS.Timeout | null = null;

export function startMatchingScheduler(): void {
  if (!env.MATCHING_ENABLED) {
    logger.info('matching scheduler disabled (MATCHING_ENABLED!=true)');
    return;
  }
  if (timer !== null) return;

  logger.info('matching scheduler started', { intervalMs: env.MATCHING_INTERVAL_MS });
  timer = setInterval(() => {
    void (async () => {
      await expireStaleMatches(); // 만료 처리 먼저
      await runMatchingRound(); // 그 다음 신규 후보
    })().catch((e: unknown) => {
      logger.error('matching tick failed', {
        message: e instanceof Error ? e.message : 'unknown',
      });
    });
  }, env.MATCHING_INTERVAL_MS);
  timer.unref(); // 프로세스 종료를 막지 않도록
}

export function stopMatchingScheduler(): void {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
}
