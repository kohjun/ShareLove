// 환경변수 로딩 + 검증 (Constraints: API 키/DB 정보는 .env 분리, 하드코딩 금지)
// 부팅 시 단 한 번 검증하고, 이후엔 타입 안전한 `env` 객체만 사용한다.

import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

loadDotenv();

const numericString = (def: number) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === '' ? def : Number(v)))
    .pipe(z.number().int().positive());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: numericString(4000),

  // Prisma 연결 문자열 (mysql://user:pass@host:port/db)
  DATABASE_URL: z.string().min(1),

  MONGO_URI: z.string().min(1),
  REDIS_URL: z.string().min(1),

  JWT_SECRET: z.string().min(16, 'JWT_SECRET 은 16자 이상이어야 합니다'),
  JWT_ACCESS_TTL: numericString(900),
  JWT_REFRESH_TTL: numericString(1209600),

  AI_ENGINE_URL: z.string().url().default('http://localhost:8000'),

  // 매칭 배치 잡 (Step 4)
  MATCHING_ENABLED: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  MATCHING_INTERVAL_MS: numericString(60000),
  ADMIN_API_TOKEN: z.string().optional(),
  // 구독 스토어 webhook 시크릿 (Step 8)
  SUBSCRIPTION_WEBHOOK_SECRET: z.string().optional(),

  // 외부 서비스 키는 단계적으로 채워지므로 선택값으로 둔다 (Step 3/7)
  GOOGLE_MAPS_API_KEY: z.string().optional(),
  OPENWEATHER_API_KEY: z.string().optional(),
  // 프리미엄 AI 대화 주제 코치 — 설정 시 실제 Claude 호출, 없으면 규칙 기반 (Step 6 후속)
  ANTHROPIC_API_KEY: z.string().optional(),
  FIREBASE_PROJECT_ID: z.string().optional(),
  FIREBASE_SERVICE_ACCOUNT_PATH: z.string().optional(),
  // 프로필 이미지용 Storage 버킷 (예: sharelove.appspot.com)
  FIREBASE_STORAGE_BUCKET: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    // 부팅 실패를 명확히 알린다 (잘못된 설정으로 절반만 동작하는 상태 방지)
    throw new Error(`환경변수 검증 실패:\n${issues}`);
  }
  return parsed.data;
}

export const env: Env = loadEnv();

export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
