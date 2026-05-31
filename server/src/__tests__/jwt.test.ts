import { signAccessToken, verifyToken } from '../utils/jwt';
import { AppError } from '../middleware/errorHandler';

describe('jwt', () => {
  it('서명 후 검증하면 동일 페이로드를 돌려준다', () => {
    const token = signAccessToken({ sub: 'u1', tier: 'premium' });
    const payload = verifyToken(token);
    expect(payload.sub).toBe('u1');
    expect(payload.tier).toBe('premium');
  });

  it('변조된 토큰은 401 AppError', () => {
    const token = signAccessToken({ sub: 'u1', tier: 'free' });
    const tampered = `${token.slice(0, -2)}xx`;
    expect(() => verifyToken(tampered)).toThrow(AppError);
  });

  it('형식이 아닌 토큰은 거부된다', () => {
    expect(() => verifyToken('not-a-token')).toThrow('유효하지 않거나');
  });
});
