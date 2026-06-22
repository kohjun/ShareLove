import type { Request, RequestHandler } from 'express';

import { logger } from '../config/logger';
import { redis } from '../config/redis';

interface RateLimitOptions {
  namespace: string;
  limit: number;
  windowSeconds: number;
  key?: (req: Request) => string;
}

export function rateLimit(options: RateLimitOptions): RequestHandler {
  return (req, res, next) => {
    if (process.env.NODE_ENV === 'test') {
      next();
      return;
    }
    const identity =
      options.key?.(req) ?? req.ip ?? req.socket.remoteAddress ?? 'unknown';
    const key = `ratelimit:${options.namespace}:${identity}`;

    void (async () => {
      try {
        const result = await redis
          .multi()
          .incr(key)
          .expire(key, options.windowSeconds, 'NX')
          .exec();
        const count = Number(result?.[0]?.[1] ?? 0);
        res.setHeader('RateLimit-Limit', String(options.limit));
        res.setHeader('RateLimit-Remaining', String(Math.max(0, options.limit - count)));
        if (count > options.limit) {
          res.status(429).json({
            ok: false,
            error: {
              code: 'RATE_LIMITED',
              message: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.',
            },
          });
          return;
        }
      } catch (error) {
        logger.warn('rate limiter unavailable', {
          message: error instanceof Error ? error.message : 'unknown error',
        });
      }
      next();
    })();
  };
}
