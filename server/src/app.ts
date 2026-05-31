// Express 앱 팩토리 — 테스트(supertest)에서 리스닝 없이 재사용하기 위해 분리.

import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { apiRouter } from './routes';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { DASHBOARD_HTML } from './admin/dashboard';

export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  // 관리자 대시보드 (정적 HTML) — 인라인 스크립트 허용 위해 CSP 완화
  app.get('/admin', (_req, res) => {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'",
    );
    res.type('html').send(DASHBOARD_HTML);
  });

  app.use('/api', apiRouter);

  // 404 → 에러 핸들러 순서 유지
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
