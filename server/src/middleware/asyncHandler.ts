// async 핸들러의 reject 를 Express 에러 파이프라인으로 전달 (Express 4 는 자동 캐치 안 함).

import type { RequestHandler } from 'express';

export const asyncHandler =
  (fn: RequestHandler): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
