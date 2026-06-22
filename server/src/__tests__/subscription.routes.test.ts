import request from 'supertest';
import type { UserPublic } from '@sharelove/shared';

jest.mock('../services/subscriptionService', () => ({
  activatePremium: jest.fn(),
  setTier: jest.fn(),
  syncRevenueCatSubscription: jest.fn(),
}));
jest.mock('../services/subscriptionWebhookService', () => ({
  reserveSubscriptionWebhookEvent: jest.fn(),
  markSubscriptionWebhookEventProcessed: jest.fn(),
}));

import * as subscriptionService from '../services/subscriptionService';
import * as subscriptionWebhookService from '../services/subscriptionWebhookService';
import { createApp } from '../app';
import { signAccessToken } from '../utils/jwt';

const mockedActivate = subscriptionService.activatePremium as jest.MockedFunction<
  typeof subscriptionService.activatePremium
>;
const mockedSync = subscriptionService.syncRevenueCatSubscription as jest.MockedFunction<
  typeof subscriptionService.syncRevenueCatSubscription
>;
const mockedReserveWebhook =
  subscriptionWebhookService.reserveSubscriptionWebhookEvent as jest.MockedFunction<
    typeof subscriptionWebhookService.reserveSubscriptionWebhookEvent
  >;
const mockedMarkWebhookProcessed =
  subscriptionWebhookService.markSubscriptionWebhookEventProcessed as jest.MockedFunction<
    typeof subscriptionWebhookService.markSubscriptionWebhookEventProcessed
  >;

const app = createApp();
const token = signAccessToken({ sub: 'u1', tier: 'free' });
const auth = { Authorization: `Bearer ${token}` };

const premiumUser: UserPublic = {
  id: 'u1',
  phone: '+821000000000',
  name: '코덱스',
  birthDate: '1995-03-01',
  gender: 'male',
  region: '서울',
  profileImageUrl: null,
  subscriptionTier: 'premium',
  onboarded: true,
  aiConsentVersion: null,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockedReserveWebhook.mockResolvedValue('new');
  mockedMarkWebhookProcessed.mockResolvedValue(undefined);
});

describe('POST /api/subscription/verify', () => {
  it('returns the verified development subscription', async () => {
    mockedActivate.mockResolvedValue(premiumUser);
    const res = await request(app)
      .post('/api/subscription/verify')
      .set(auth)
      .send({ platform: 'stub', token: 'receipt-1' });
    expect(res.status).toBe(200);
    expect(mockedActivate).toHaveBeenCalledWith('u1', 'stub', 'receipt-1');
  });

  it('requires authentication', async () => {
    const res = await request(app)
      .post('/api/subscription/verify')
      .send({ platform: 'stub', token: 'x' });
    expect(res.status).toBe(401);
  });
});

describe('POST /api/subscription/sync', () => {
  it('syncs the signed-in RevenueCat customer', async () => {
    mockedSync.mockResolvedValue(premiumUser);
    const res = await request(app).post('/api/subscription/sync').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.subscriptionTier).toBe('premium');
    expect(mockedSync).toHaveBeenCalledWith('u1');
  });
});

describe('POST /api/subscription/webhook', () => {
  const revenueCatUserId = 'd54e5ec3-e390-4dca-82d3-2238863b32e7';

  it('authenticates and syncs a RevenueCat event', async () => {
    mockedSync.mockResolvedValue({ ...premiumUser, id: revenueCatUserId });
    const res = await request(app)
      .post('/api/subscription/webhook')
      .set({ Authorization: 'test-webhook-secret' })
      .send({
        api_version: '1.0',
        event: {
          id: 'evt-1',
          type: 'RENEWAL',
          app_user_id: revenueCatUserId,
        },
      });
    expect(res.status).toBe(200);
    expect(res.body.data.eventId).toBe('evt-1');
    expect(res.body.data.duplicate).toBe(false);
    expect(mockedReserveWebhook).toHaveBeenCalledWith('evt-1');
    expect(mockedSync).toHaveBeenCalledWith(revenueCatUserId);
    expect(mockedMarkWebhookProcessed).toHaveBeenCalledWith('evt-1');
  });

  it('skips already processed RevenueCat events', async () => {
    mockedReserveWebhook.mockResolvedValue('processed');
    const res = await request(app)
      .post('/api/subscription/webhook')
      .set({ Authorization: 'test-webhook-secret' })
      .send({
        api_version: '1.0',
        event: {
          id: 'evt-processed',
          type: 'RENEWAL',
          app_user_id: revenueCatUserId,
        },
      });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      updated: true,
      eventId: 'evt-processed',
      duplicate: true,
    });
    expect(mockedSync).not.toHaveBeenCalled();
    expect(mockedMarkWebhookProcessed).not.toHaveBeenCalled();
  });

  it('rejects an invalid authorization value', async () => {
    const res = await request(app)
      .post('/api/subscription/webhook')
      .set({ Authorization: 'wrong' })
      .send({ api_version: '1.0', event: { id: 'evt-2' } });
    expect(res.status).toBe(401);
  });
});
