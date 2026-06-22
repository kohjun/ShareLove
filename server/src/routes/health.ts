import { Router } from 'express';
import type { ApiSuccess } from '@sharelove/shared';

import { prisma } from '../config/prisma';
import { redis } from '../config/redis';

export const healthRouter = Router();

interface HealthPayload {
  status: 'ok';
  service: 'sharelove-server';
  uptimeSeconds: number;
}

function payload(): ApiSuccess<HealthPayload> {
  return {
    ok: true,
    data: {
      status: 'ok',
      service: 'sharelove-server',
      uptimeSeconds: Math.floor(process.uptime()),
    },
  };
}

healthRouter.get('/', (_req, res) => {
  res.status(200).json(payload());
});

healthRouter.get('/live', (_req, res) => {
  res.status(200).json(payload());
});

healthRouter.get('/ready', async (_req, res) => {
  try {
    await Promise.all([prisma.$queryRaw`SELECT 1`, redis.ping()]);
    res.status(200).json(payload());
  } catch {
    res.status(503).json({
      ok: false,
      error: {
        code: 'NOT_READY',
        message: '필수 데이터 저장소에 연결할 수 없습니다.',
      },
    });
  }
});
