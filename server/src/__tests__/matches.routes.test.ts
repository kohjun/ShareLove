import request from 'supertest';
import type { MatchStateView } from '@sharelove/shared';

// 팩토리 목 — prisma/firebase 미로드. matchService 의 모든 export 를 mock.
jest.mock('../services/matchService', () => ({
  listMyMatches: jest.fn(),
  getMatch: jest.fn(),
  respond: jest.fn(),
  createMatchFromCandidate: jest.fn(),
  expireStaleMatches: jest.fn(),
  resolveStatus: jest.fn(),
  toMatchStateView: jest.fn(),
}));

import * as matchService from '../services/matchService';
import { createApp } from '../app';
import { signAccessToken } from '../utils/jwt';

const mockedRespond = matchService.respond as jest.MockedFunction<typeof matchService.respond>;
const mockedList = matchService.listMyMatches as jest.MockedFunction<typeof matchService.listMyMatches>;

const app = createApp();
const token = signAccessToken({ sub: 'u1', tier: 'free' });
const auth = { Authorization: `Bearer ${token}` };

const view: MatchStateView = {
  matchId: 'm1',
  status: 'pending',
  myResponse: 'like',
  expiresAt: new Date('2026-01-01T02:00:00Z').toISOString(),
  hint: { commonTags: ['food:파스타'] },
};

describe('POST /api/matches/:id/respond', () => {
  it('like 응답 → 200, 상대 응답 필드 없음', async () => {
    mockedRespond.mockResolvedValue(view);
    const res = await request(app).post('/api/matches/m1/respond').set(auth).send({ response: 'like' });
    expect(res.status).toBe(200);
    expect(res.body.data.myResponse).toBe('like');
    expect(res.body.data).not.toHaveProperty('aResponse');
    expect(res.body.data).not.toHaveProperty('bResponse');
    expect(mockedRespond).toHaveBeenCalledWith('u1', 'm1', 'like');
  });

  it('잘못된 response 값 → 400', async () => {
    const res = await request(app).post('/api/matches/m1/respond').set(auth).send({ response: 'maybe' });
    expect(res.status).toBe(400);
    expect(mockedRespond).not.toHaveBeenCalled();
  });

  it('토큰 없으면 401', async () => {
    const res = await request(app).post('/api/matches/m1/respond').send({ response: 'like' });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/matches', () => {
  it('내 매칭 목록 반환', async () => {
    mockedList.mockResolvedValue([view]);
    const res = await request(app).get('/api/matches').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(mockedList).toHaveBeenCalledWith('u1');
  });
});
