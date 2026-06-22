import request from 'supertest';
import type { UserPublic } from '@sharelove/shared';

// 팩토리 목 — prisma 를 로드하지 않고 서비스 경계만 대체.
jest.mock('../services/userService', () => ({
  getUserPublic: jest.fn(),
  updateBasicInfo: jest.fn(),
  setTags: jest.fn(),
  setPreferences: jest.fn(),
  getMatchSettings: jest.fn(),
  updateMatchSettings: jest.fn(),
  setProfileImageUrl: jest.fn(),
  setPushToken: jest.fn(),
  clearPushToken: jest.fn(),
  setAiConsent: jest.fn(),
  deleteUserAccount: jest.fn(),
  upsertUserByFirebase: jest.fn(),
  toUserPublic: jest.fn(),
}));

import * as userService from '../services/userService';
import { createApp } from '../app';
import { signAccessToken } from '../utils/jwt';

const mockedGetUserPublic = userService.getUserPublic as jest.MockedFunction<
  typeof userService.getUserPublic
>;
const mockedSetTags = userService.setTags as jest.MockedFunction<typeof userService.setTags>;
const mockedUpdateBasicInfo = userService.updateBasicInfo as jest.MockedFunction<
  typeof userService.updateBasicInfo
>;
const mockedDeleteUserAccount = userService.deleteUserAccount as jest.MockedFunction<
  typeof userService.deleteUserAccount
>;
const mockedClearPushToken = userService.clearPushToken as jest.MockedFunction<
  typeof userService.clearPushToken
>;
const mockedGetMatchSettings = userService.getMatchSettings as jest.MockedFunction<
  typeof userService.getMatchSettings
>;
const mockedUpdateMatchSettings = userService.updateMatchSettings as jest.MockedFunction<
  typeof userService.updateMatchSettings
>;
const mockedSetAiConsent = userService.setAiConsent as jest.MockedFunction<
  typeof userService.setAiConsent
>;

const app = createApp();
const token = signAccessToken({ sub: 'user-1', tier: 'free' });
const auth = { Authorization: `Bearer ${token}` };

const sample: UserPublic = {
  id: 'user-1',
  phone: '+821000000000',
  name: '코지',
  birthDate: '1995-03-01',
  gender: 'male',
  region: '서울',
  profileImageUrl: null,
  subscriptionTier: 'free',
  onboarded: false,
  aiConsentVersion: null,
};

describe('GET /api/users/me', () => {
  it('토큰이 있으면 200 과 본인 프로필', async () => {
    mockedGetUserPublic.mockResolvedValue(sample);

    const res = await request(app).get('/api/users/me').set(auth);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe('user-1');
    expect(mockedGetUserPublic).toHaveBeenCalledWith('user-1');
  });

  it('토큰이 없으면 401', async () => {
    const res = await request(app).get('/api/users/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('PATCH /api/users/me/basic-info', () => {
  it('잘못된 본문이면 400 (서비스 미호출)', async () => {
    const res = await request(app)
      .patch('/api/users/me/basic-info')
      .set(auth)
      .send({ name: '', birthDate: 'nope', gender: 'male', region: '서울' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('만 18세 미만이면 거부한다', async () => {
    const nextYear = new Date().getUTCFullYear() - 17;
    const res = await request(app)
      .patch('/api/users/me/basic-info')
      .set(auth)
      .send({
        name: '미성년자',
        birthDate: `${nextYear}-01-01`,
        gender: 'female',
        region: '서울',
      });

    expect(res.status).toBe(400);
    expect(mockedUpdateBasicInfo).not.toHaveBeenCalled();
  });
});

describe('PUT /api/users/me/tags', () => {
  it('유효한 태그면 200', async () => {
    mockedSetTags.mockResolvedValue({ ...sample, onboarded: true });

    const res = await request(app)
      .put('/api/users/me/tags')
      .set(auth)
      .send({ tags: [{ category: 'food', value: '파스타' }] });

    expect(res.status).toBe(200);
    expect(res.body.data.onboarded).toBe(true);
    expect(mockedSetTags).toHaveBeenCalledTimes(1);
  });
});

describe('/api/users/me/match-settings', () => {
  const settings = {
    tags: [{ category: 'food' as const, value: '파스타' }],
    preferences: { targetGender: 'female' as const, ageMin: 25, ageMax: 35 },
  };

  it('현재 관심사와 매칭 조건을 조회한다', async () => {
    mockedGetMatchSettings.mockResolvedValue(settings);
    const res = await request(app).get('/api/users/me/match-settings').set(auth);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(settings);
    expect(mockedGetMatchSettings).toHaveBeenCalledWith('user-1');
  });

  it('관심사와 매칭 조건을 함께 갱신한다', async () => {
    mockedUpdateMatchSettings.mockResolvedValue(settings);
    const res = await request(app)
      .put('/api/users/me/match-settings')
      .set(auth)
      .send(settings);

    expect(res.status).toBe(200);
    expect(mockedUpdateMatchSettings).toHaveBeenCalledWith('user-1', settings);
  });

  it('빈 태그나 잘못된 나이 범위를 거부한다', async () => {
    const res = await request(app)
      .put('/api/users/me/match-settings')
      .set(auth)
      .send({
        tags: [],
        preferences: { targetGender: 'female', ageMin: 40, ageMax: 20 },
      });

    expect(res.status).toBe(400);
    expect(mockedUpdateMatchSettings).not.toHaveBeenCalled();
  });
});

describe('DELETE /api/users/me', () => {
  it('confirmation과 함께 계정을 삭제한다', async () => {
    mockedDeleteUserAccount.mockResolvedValue();
    const res = await request(app)
      .delete('/api/users/me')
      .set(auth)
      .send({ confirmation: 'DELETE' });

    expect(res.status).toBe(200);
    expect(mockedDeleteUserAccount).toHaveBeenCalledWith('user-1');
  });
});

describe('DELETE /api/users/me/push-token', () => {
  it('로그아웃 전에 서버 푸시 토큰을 해제한다', async () => {
    mockedClearPushToken.mockResolvedValue();
    const res = await request(app).delete('/api/users/me/push-token').set(auth);

    expect(res.status).toBe(200);
    expect(res.body.data.cleared).toBe(true);
    expect(mockedClearPushToken).toHaveBeenCalledWith('user-1');
  });
});

describe('PUT /api/users/me/ai-consent', () => {
  it('명시 동의 버전을 서비스에 전달한다', async () => {
    mockedSetAiConsent.mockResolvedValue({
      ...sample,
      aiConsentVersion: '2026-06-15',
    });
    const res = await request(app)
      .put('/api/users/me/ai-consent')
      .set(auth)
      .send({ accepted: true, version: '2026-06-15' });

    expect(res.status).toBe(200);
    expect(res.body.data.aiConsentVersion).toBe('2026-06-15');
    expect(mockedSetAiConsent).toHaveBeenCalledWith('user-1', true, '2026-06-15');
  });

  it('잘못된 동의 본문을 거부한다', async () => {
    const res = await request(app)
      .put('/api/users/me/ai-consent')
      .set(auth)
      .send({ accepted: 'yes', version: '' });

    expect(res.status).toBe(400);
    expect(mockedSetAiConsent).not.toHaveBeenCalled();
  });
});
