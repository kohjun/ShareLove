// Express Request 확장 — requireAuth 미들웨어가 채우는 인증 컨텍스트.
import 'express';

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        tier: 'free' | 'premium';
      };
    }
  }
}

export {};
