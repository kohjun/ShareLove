// 서버 진입점 — env 검증(import 시점) 후 리스닝 시작.

import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { startMatchingScheduler, stopMatchingScheduler } from './services/scheduler';
import { prisma } from './config/prisma';
import { redis } from './config/redis';
import {
  startAccountDeletionScheduler,
  stopAccountDeletionScheduler,
} from './services/accountDeletionService';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info('server listening', { port: env.PORT, env: env.NODE_ENV });
  startMatchingScheduler(); // MATCHING_ENABLED=true 일 때만 실제 가동
  startAccountDeletionScheduler();
});

// 그레이스풀 셧다운 (docker/PM2 재시작 대비)
let shuttingDown = false;
const shutdown = async (signal: string): Promise<void> => {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info('shutting down', { signal });
  stopMatchingScheduler();
  stopAccountDeletionScheduler();
  server.close(async () => {
    await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
