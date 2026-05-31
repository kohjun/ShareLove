import request from 'supertest';
import type { UserPublic } from '@sharelove/shared';

jest.mock('../services/subscriptionService', () => ({
  activatePremium: jest.fn(),
  setTier: jest.fn(),
}));

import * as subscriptionService from '../services/subscriptionService';
import { createApp } from '../app';
import { signAccessToken } from '../utils/jwt';

const mockedActivate = subscriptionService.activatePremium as jest.MockedFunction<
  typeof subscriptionService.activatePremium
>;
const mockedSetTier = subscriptionService.setTier as jest.MockedFunction<
  typeof subscriptionService.setTier
>;

const app = createApp();
const token = signAccessToken({ sub: 'u1', tier: 'free' });
const auth = { Authorization: `Bearer ${token}` };

const premiumUser: UserPublic = {
  id: 'u1',
  phone: '+821000000000',
  name: '코지',
  birthDate: '1995-03-01',
  gender: 'male',
  region: '서울',
  profileImageUrl: null,
  subscriptionTier: 'premium',
  onboarded: true,
};

describe('POST /api/subscription/verify', () => {
  it('검증 성공 시 프리미엄 유저 반환', async () => {
    mockedActivate.mockResolvedValue(premiumUser);
    const res = await request(app)
      .post('/api/subscription/verify')
      .set(auth)
      .send({ platform: 'stub', token: 'receipt-1' });
    expect(res.status).toBe(200);
    expect(res.body.data.subscriptionTier).toBe('premium');
    expect(mockedActivate).toHaveBeenCalledWith('u1', 'stub', 'receipt-1');
  });

  it('토큰(인증) 없으면 401', async () => {
    const res = await request(app)
      .post('/api/subscription/verify')
      .send({ platform: 'stub', token: 'x' });
    expect(res.status).toBe(401);
  });

  it('잘못된 platform 이면 400', async () => {
    const res = await request(app)
      .post('/api/subscription/verify')
      .set(auth)
      .send({ platform: 'paypal', token: 'x' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/subscription/webhook', () => {
  it('올바른 시크릿이면 tier 갱신', async () => {
    mockedSetTier.mockResolvedValue(premiumUser);
    const res = await request(app)
      .post('/api/subscription/webhook')
      .set({ 'x-webhook-secret': 'test-webhook-secret' })
      .send({ userId: 'u2', tier: 'premium' });
    expect(res.status).toBe(200);
    expect(mockedSetTier).toHaveBeenCalledWith('u2', 'premium');
  });

  it('시크릿이 틀리면 401', async () => {
    const res = await request(app)
      .post('/api/subscription/webhook')
      .set({ 'x-webhook-secret': 'wrong' })
      .send({ userId: 'u2', tier: 'premium' });
    expect(res.status).toBe(401);
  });
});
