// Redis 클라이언트 — 위치 캐시(TTL 5분) 전용. lazyConnect 로 첫 명령 시 연결.

import Redis from 'ioredis';

import { env } from './env';

export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 2,
});
