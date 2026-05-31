// zod 본문 검증 헬퍼 — 실패 시 400 VALIDATION_ERROR(AppError) 로 통일.

import type { ZodSchema } from 'zod';

import { AppError } from '../middleware/errorHandler';

export function parseBody<T>(schema: ZodSchema<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    const message = result.error.issues
      .map((i) => `${i.path.join('.') || 'body'}: ${i.message}`)
      .join('; ');
    throw new AppError(400, 'VALIDATION_ERROR', message);
  }
  return result.data;
}
