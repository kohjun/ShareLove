// 환경변수 로딩 + 검증 (Constraints: API 키/DB 정보는 .env 분리, 하드코딩 금지)
// 부팅 시 단 한 번 검증하고, 이후엔 타입 안전한 `env` 객체만 사용한다.

import { config as loadDotenv } from 'dotenv';
import { existsSync, readFileSync } from 'node:fs';
import { z } from 'zod';

loadDotenv();

const numericString = (def: number) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === '' ? def : Number(v)))
    .pipe(z.number().int().positive());

export function isProductionHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      url.hostname !== 'localhost' &&
      url.hostname !== '127.0.0.1' &&
      !url.hostname.endsWith('example.com')
    );
  } catch {
    return false;
  }
}

export function isFirebaseAuthDomain(value: string): boolean {
  if (
    value.length > 253 ||
    value.endsWith('.') ||
    !/^[a-z0-9.-]+$/i.test(value)
  ) {
    return false;
  }
  try {
    const url = new URL(`https://${value}`);
    return (
      url.hostname === value.toLowerCase() &&
      url.hostname.includes('.') &&
      url.hostname !== 'localhost' &&
      url.hostname !== '127.0.0.1' &&
      !url.hostname.endsWith('.example.com')
    );
  } catch {
    return false;
  }
}

export function isFirebaseServiceAccountFile(filePath: string): boolean {
  try {
    const value = JSON.parse(readFileSync(filePath, 'utf8')) as Record<string, unknown>;
    return (
      typeof value.project_id === 'string' &&
      value.project_id.length > 0 &&
      typeof value.client_email === 'string' &&
      value.client_email.length > 0 &&
      typeof value.private_key === 'string' &&
      value.private_key.includes('BEGIN PRIVATE KEY')
    );
  } catch {
    return false;
  }
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: numericString(4000),
  TRUST_PROXY: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  CORS_ORIGINS: z
    .string()
    .optional()
    .transform((v) =>
      (v ?? '')
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    ),

  // Prisma 연결 문자열 (mysql://user:pass@host:port/db)
  DATABASE_URL: z.string().min(1),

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
  ALLOW_STUB_PURCHASES: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  REVENUECAT_SECRET_API_KEY: z.string().optional(),
  REVENUECAT_PREMIUM_ENTITLEMENT: z.string().default('premium'),
  REVENUECAT_VIP_ENTITLEMENT: z.string().default('vip'),
  LEGAL_VERSION: z.string().min(1).default('2026-06-14'),
  TERMS_URL: z.string().url().optional(),
  PRIVACY_URL: z.string().url().optional(),
  AI_CONSENT_VERSION: z.string().min(1).default('2026-06-15'),

  // 외부 서비스 키는 단계적으로 채워지므로 선택값으로 둔다 (Step 3/7)
  GOOGLE_MAPS_API_KEY: z.string().optional(),
  OPENWEATHER_API_KEY: z.string().optional(),
  // 프리미엄 AI 대화 주제 코치 — 설정 시 실제 Claude 호출, 없으면 규칙 기반 (Step 6 후속)
  ANTHROPIC_API_KEY: z.string().optional(),
  CLAUDE_MODEL: z.string().default('claude-haiku-4-5-20251001'),
  FIREBASE_PROJECT_ID: z.string().optional(),
  FIREBASE_SERVICE_ACCOUNT_PATH: z.string().optional(),
  // 프로필 이미지용 Storage 버킷 (예: sharelove.appspot.com)
  FIREBASE_STORAGE_BUCKET: z.string().optional(),
  FIREBASE_WEB_API_KEY: z.string().optional(),
  FIREBASE_WEB_AUTH_DOMAIN: z.string().optional(),
  FIREBASE_WEB_APP_ID: z.string().optional(),
}).superRefine((value, ctx) => {
  if (value.NODE_ENV !== 'production') return;

  const requiredSecrets: Array<[keyof typeof value, string | undefined]> = [
    ['ADMIN_API_TOKEN', value.ADMIN_API_TOKEN],
    ['SUBSCRIPTION_WEBHOOK_SECRET', value.SUBSCRIPTION_WEBHOOK_SECRET],
    ['REVENUECAT_SECRET_API_KEY', value.REVENUECAT_SECRET_API_KEY],
  ];
  requiredSecrets.forEach(([path, secret]) => {
    if (secret === undefined || secret.length < 16) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [path],
        message: '운영 환경에서는 16자 이상의 값이 필요합니다.',
      });
    }
  });
  const requiredValues: Array<[keyof typeof value, string | undefined]> = [
    ['FIREBASE_SERVICE_ACCOUNT_PATH', value.FIREBASE_SERVICE_ACCOUNT_PATH],
    ['FIREBASE_STORAGE_BUCKET', value.FIREBASE_STORAGE_BUCKET],
    ['FIREBASE_PROJECT_ID', value.FIREBASE_PROJECT_ID],
    ['FIREBASE_WEB_API_KEY', value.FIREBASE_WEB_API_KEY],
    ['FIREBASE_WEB_AUTH_DOMAIN', value.FIREBASE_WEB_AUTH_DOMAIN],
    ['FIREBASE_WEB_APP_ID', value.FIREBASE_WEB_APP_ID],
  ];
  requiredValues.forEach(([path, item]) => {
    if (item === undefined || item.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [path],
        message: '운영 환경에서는 값이 필요합니다.',
      });
    }
  });
  if (
    value.FIREBASE_WEB_AUTH_DOMAIN !== undefined &&
    !isFirebaseAuthDomain(value.FIREBASE_WEB_AUTH_DOMAIN)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['FIREBASE_WEB_AUTH_DOMAIN'],
      message: '운영 환경에서는 유효한 Firebase 인증 도메인이 필요합니다.',
    });
  }

  if (value.JWT_SECRET.length < 32) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['JWT_SECRET'],
      message: '운영 환경에서는 32자 이상이어야 합니다.',
    });
  }
  if (value.CORS_ORIGINS.length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['CORS_ORIGINS'],
      message: '운영 환경에서는 허용 Origin을 하나 이상 지정해야 합니다.',
    });
  } else if (value.CORS_ORIGINS.some((origin) => !isProductionHttpsUrl(origin))) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['CORS_ORIGINS'],
      message: '운영 Origin은 실제 HTTPS 주소여야 합니다.',
    });
  }
  if (value.TERMS_URL === undefined || value.PRIVACY_URL === undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['TERMS_URL'],
      message: '운영 환경에서는 약관과 개인정보처리방침 URL이 필요합니다.',
    });
  } else if (
    !isProductionHttpsUrl(value.TERMS_URL) ||
    !isProductionHttpsUrl(value.PRIVACY_URL)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['TERMS_URL'],
      message: '운영 약관과 개인정보처리방침은 실제 HTTPS 주소여야 합니다.',
    });
  }
  if (value.ALLOW_STUB_PURCHASES) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['ALLOW_STUB_PURCHASES'],
      message: '운영 환경에서는 개발용 결제를 활성화할 수 없습니다.',
    });
  }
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
  if (
    parsed.data.NODE_ENV === 'production' &&
    parsed.data.FIREBASE_SERVICE_ACCOUNT_PATH !== undefined &&
    (!existsSync(parsed.data.FIREBASE_SERVICE_ACCOUNT_PATH) ||
      !isFirebaseServiceAccountFile(parsed.data.FIREBASE_SERVICE_ACCOUNT_PATH))
  ) {
    throw new Error(
      '환경변수 검증 실패:\n  - FIREBASE_SERVICE_ACCOUNT_PATH: 유효한 서비스 계정 JSON 파일이 아닙니다.',
    );
  }
  return parsed.data;
}

export const env: Env = loadEnv();

export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
