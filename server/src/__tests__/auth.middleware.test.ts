import type { Request, Response } from 'express';

import { getUserId, requireAuth } from '../middleware/auth';
import { signAccessToken } from '../utils/jwt';
import { AppError } from '../middleware/errorHandler';

function reqWithAuthHeader(value: string | undefined): Request {
  return {
    header: (name: string): string | undefined =>
      name.toLowerCase() === 'authorization' ? value : undefined,
  } as unknown as Request;
}

describe('requireAuth', () => {
  const res = {} as Response;

  it('Authorization 헤더가 없으면 401', () => {
    const next = jest.fn();
    expect(() => requireAuth(reqWithAuthHeader(undefined), res, next)).toThrow(AppError);
    expect(next).not.toHaveBeenCalled();
  });

  it('유효한 Bearer 토큰이면 req.auth 를 채우고 next 를 호출한다', () => {
    const token = signAccessToken({ sub: 'u42', tier: 'free' });
    const req = reqWithAuthHeader(`Bearer ${token}`);
    const next = jest.fn();

    requireAuth(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.auth?.userId).toBe('u42');
    expect(getUserId(req)).toBe('u42');
  });
});
