// 테스트용 환경변수 — env.ts(zod) 가 import 시점에 검증되므로 미리 채운다.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'mysql://test:test@localhost:3306/test';
process.env.MONGO_URI ??= 'mongodb://localhost:27017/test';
process.env.REDIS_URL ??= 'redis://localhost:6379';
process.env.JWT_SECRET ??= 'test-secret-please-change-0123456789';
process.env.SUBSCRIPTION_WEBHOOK_SECRET ??= 'test-webhook-secret';
