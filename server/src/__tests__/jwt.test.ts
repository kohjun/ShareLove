import { signAccessToken, signRefreshToken, verifyToken } from '../utils/jwt';
import { AppError } from '../middleware/errorHandler';

describe('jwt', () => {
  it('returns the signed payload', () => {
    const token = signAccessToken({ sub: 'u1', tier: 'premium' });
    const payload = verifyToken(token);
    expect(payload).toMatchObject({ sub: 'u1', tier: 'premium', type: 'access' });
  });

  it('rejects a tampered token', () => {
    const token = signAccessToken({ sub: 'u1', tier: 'free' });
    const tampered = `${token.slice(0, -2)}xx`;
    expect(() => verifyToken(tampered)).toThrow(AppError);
  });

  it('rejects an invalid token format', () => {
    expect(() => verifyToken('not-a-token')).toThrow(AppError);
  });

  it('allows VIP access tokens', () => {
    const token = signAccessToken({ sub: 'vip-user', tier: 'vip' });
    expect(verifyToken(token)).toMatchObject({
      sub: 'vip-user',
      tier: 'vip',
      type: 'access',
    });
  });

  it('does not accept an access token as a refresh token', () => {
    const token = signAccessToken({ sub: 'u1', tier: 'free' });
    expect(() => verifyToken(token, 'refresh')).toThrow(AppError);
  });

  it('only accepts a refresh token for refresh verification', () => {
    const token = signRefreshToken({ sub: 'u1', tier: 'premium' });
    expect(verifyToken(token, 'refresh').type).toBe('refresh');
    expect(() => verifyToken(token)).toThrow(AppError);
  });
});
