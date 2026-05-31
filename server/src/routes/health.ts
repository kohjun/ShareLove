// 헬스 체크 — 인프라/오케스트레이션 기동 확인용.

import { Router } from 'express';
import type { ApiSuccess } from '@sharelove/shared';

export const healthRouter = Router();

interface HealthPayload {
  status: 'ok';
  service: 'sharelove-server';
  uptimeSeconds: number;
}

healthRouter.get('/', (_req, res) => {
  const body: ApiSuccess<HealthPayload> = {
    ok: true,
    data: {
      status: 'ok',
      service: 'sharelove-server',
      uptimeSeconds: Math.floor(process.uptime()),
    },
  };
  res.status(200).json(body);
});
