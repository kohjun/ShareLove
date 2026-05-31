// 중앙 에러 핸들러 — 모든 응답을 ApiResponse 봉투로 통일.

import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { ApiError } from '@sharelove/shared';
import { logger } from '../config/logger';

/** 도메인 에러: HTTP 상태 + 안정적인 code 를 지닌다 */
export class AppError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
  }
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  const body: ApiError = {
    ok: false,
    error: { code: 'NOT_FOUND', message: '요청한 리소스를 찾을 수 없습니다.' },
  };
  res.status(404).json(body);
};

// Express 에러 핸들러는 인자 4개 시그니처를 반드시 유지해야 인식된다.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    const body: ApiError = { ok: false, error: { code: err.code, message: err.message } };
    res.status(err.status).json(body);
    return;
  }

  const message = err instanceof Error ? err.message : 'unknown error';
  logger.error('unhandled error', { message });
  const body: ApiError = {
    ok: false,
    error: { code: 'INTERNAL_ERROR', message: '서버 내부 오류가 발생했습니다.' },
  };
  res.status(500).json(body);
};
