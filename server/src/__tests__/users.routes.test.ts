import request from 'supertest';
import type { UserPublic } from '@sharelove/shared';

// 팩토리 목 — prisma 를 로드하지 않고 서비스 경계만 대체.
jest.mock('../services/userService', () => ({
  getUserPublic: jest.fn(),
  updateBasicInfo: jest.fn(),
  setTags: jest.fn(),
  setPreferences: jest.fn(),
  setProfileImageUrl: jest.fn(),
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
