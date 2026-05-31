// 서버 진입점 — env 검증(import 시점) 후 리스닝 시작.

import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { startMatchingScheduler, stopMatchingScheduler } from './services/scheduler';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info('server listening', { port: env.PORT, env: env.NODE_ENV });
  startMatchingScheduler(); // MATCHING_ENABLED=true 일 때만 실제 가동
});

// 그레이스풀 셧다운 (docker/PM2 재시작 대비)
const shutdown = (signal: string): void => {
  logger.info('shutting down', { signal });
  stopMatchingScheduler();
  server.close(() => process.exit(0));
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
