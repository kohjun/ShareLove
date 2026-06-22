// Express 앱 팩토리 — 테스트(supertest)에서 리스닝 없이 재사용하기 위해 분리.

import { randomBytes } from 'node:crypto';
import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { apiRouter } from './routes';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { DASHBOARD_HTML } from './admin/dashboard';
import {
  env,
  isFirebaseAuthDomain,
  isProduction,
  isTest,
} from './config/env';
import { rateLimit } from './middleware/rateLimit';
import {
  accountDeletionPage,
  type FirebaseWebConfig,
} from './public/accountDeletionPage';

export function createApp(): Express {
  const app = express();

  if (env.TRUST_PROXY) app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!isProduction || origin === undefined || env.CORS_ORIGINS.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
    }),
  );
  app.use(express.json({ limit: '256kb' }));
  if (!isTest) {
    app.use(rateLimit({ namespace: 'api', limit: 300, windowSeconds: 60 }));
    app.use('/api/auth', rateLimit({ namespace: 'auth', limit: 10, windowSeconds: 900 }));
  }

  app.get('/account-deletion', (_req, res) => {
    const nonce = randomBytes(18).toString('base64');
    const firebaseAuthDomain =
      env.FIREBASE_WEB_AUTH_DOMAIN !== undefined &&
      isFirebaseAuthDomain(env.FIREBASE_WEB_AUTH_DOMAIN)
        ? env.FIREBASE_WEB_AUTH_DOMAIN.toLowerCase()
        : null;
    const firebaseAuthOrigin =
      firebaseAuthDomain === null ? null : `https://${firebaseAuthDomain}`;
    const firebaseConfig: FirebaseWebConfig | null =
      env.FIREBASE_WEB_API_KEY !== undefined &&
      firebaseAuthDomain !== null &&
      env.FIREBASE_PROJECT_ID !== undefined &&
      env.FIREBASE_WEB_APP_ID !== undefined
        ? {
            apiKey: env.FIREBASE_WEB_API_KEY,
            authDomain: firebaseAuthDomain,
            projectId: env.FIREBASE_PROJECT_ID,
            appId: env.FIREBASE_WEB_APP_ID,
          }
        : null;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'none'",
        `script-src 'nonce-${nonce}' https://www.gstatic.com https://www.google.com`,
        `style-src 'nonce-${nonce}'`,
        `connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com${firebaseAuthOrigin === null ? '' : ` ${firebaseAuthOrigin}`}`,
        `frame-src https://www.google.com https://recaptcha.google.com${firebaseAuthOrigin === null ? '' : ` ${firebaseAuthOrigin}`}`,
        "img-src 'self' data:",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ].join('; '),
    );
    res.type('html').send(
      accountDeletionPage(firebaseConfig, env.PRIVACY_URL ?? '', nonce),
    );
  });

  // 관리자 대시보드 (정적 HTML) — 인라인 스크립트 허용 위해 CSP 완화
  app.get('/admin', (_req, res) => {
    if (env.ADMIN_API_TOKEN === undefined) {
      res.status(404).end();
      return;
    }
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
