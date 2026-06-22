import request from 'supertest';
import type { AuthSession } from '@sharelove/shared';

// 팩토리 목 — 실제 authService(및 prisma/firebase 의존)를 로드하지 않는다.
jest.mock('../services/authService', () => ({
  verifyAndIssue: jest.fn(),
  refreshAccess: jest.fn(),
}));

import { verifyAndIssue } from '../services/authService';
import { createApp } from '../app';

const mockedVerify = verifyAndIssue as jest.MockedFunction<typeof verifyAndIssue>;
const app = createApp();

const session: AuthSession = {
  tokens: { accessToken: 'a', refreshToken: 'r', expiresIn: 900 },
  user: {
    id: 'u1',
    phone: '+821000000000',
    name: '',
    birthDate: null,
    gender: null,
    region: null,
    profileImageUrl: null,
    subscriptionTier: 'free',
    onboarded: false,
    aiConsentVersion: null,
  },
  isNewUser: true,
};

describe('POST /api/auth/verify', () => {
  it('idToken 을 검증하고 세션을 반환한다', async () => {
    mockedVerify.mockResolvedValue(session);

    const res = await request(app).post('/api/auth/verify').send({
      idToken: 'fb-id-token',
      legalConsent: true,
      legalVersion: '2026-06-14',
    });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.isNewUser).toBe(true);
    expect(mockedVerify).toHaveBeenCalledWith('fb-id-token', '2026-06-14');
  });

  it('idToken 누락 시 400 VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/auth/verify').send({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(mockedVerify).not.toHaveBeenCalled();
  });
});
