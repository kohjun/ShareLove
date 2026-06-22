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
  leaveMatch: jest.fn(),
  hasCurrentAiConsentForMatch: jest.fn(),
}));
jest.mock('../services/chatService', () => ({
  createMessage: jest.fn(),
  listMessages: jest.fn(),
}));
jest.mock('../services/notificationService', () => ({
  notifyUser: jest.fn(),
}));

import * as matchService from '../services/matchService';
import * as chatService from '../services/chatService';
import { notifyUser } from '../services/notificationService';
import { createApp } from '../app';
import { signAccessToken } from '../utils/jwt';

const mockedRespond = matchService.respond as jest.MockedFunction<typeof matchService.respond>;
const mockedList = matchService.listMyMatches as jest.MockedFunction<typeof matchService.listMyMatches>;
const mockedLeave = matchService.leaveMatch as jest.MockedFunction<typeof matchService.leaveMatch>;
const mockedGetMatch = matchService.getMatch as jest.MockedFunction<typeof matchService.getMatch>;
const mockedCreateMessage = chatService.createMessage as jest.MockedFunction<
  typeof chatService.createMessage
>;
const mockedListMessages = chatService.listMessages as jest.MockedFunction<
  typeof chatService.listMessages
>;
const mockedNotifyUser = notifyUser as jest.MockedFunction<typeof notifyUser>;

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

describe('POST /api/matches/:id/leave', () => {
  it('채팅방 나가기 성공 시 200 반환', async () => {
    mockedLeave.mockResolvedValue(undefined);
    const res = await request(app).post('/api/matches/m1/leave').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.success).toBe(true);
    expect(mockedLeave).toHaveBeenCalledWith('u1', 'm1');
  });

  it('인증 토큰 없으면 401', async () => {
    const res = await request(app).post('/api/matches/m1/leave');
    expect(res.status).toBe(401);
  });
});

describe('chat routes', () => {
  const matchedView: MatchStateView = {
    ...view,
    status: 'matched',
    revealedProfile: {
      userId: 'u2',
      name: '상대',
      profileImageUrl: null,
      commonTags: ['food:파스타'],
    },
  };

  it('성사된 매칭에 메시지를 저장한다', async () => {
    mockedGetMatch.mockResolvedValue(matchedView);
    mockedNotifyUser.mockResolvedValue();
    mockedCreateMessage.mockResolvedValue({
      id: 'message-1',
      senderId: 'u1',
      text: '안녕하세요',
      timestamp: 1000,
      type: 'text',
    });

    const res = await request(app)
      .post('/api/matches/m1/messages')
      .set(auth)
      .send({ text: '  안녕하세요  ' });

    expect(res.status).toBe(200);
    expect(mockedCreateMessage).toHaveBeenCalledWith('m1', 'u1', '안녕하세요');
    expect(mockedNotifyUser).toHaveBeenCalledWith('u2', {
      title: 'ShareLove',
      body: '새 메시지가 도착했어요.',
      data: { matchId: 'm1', type: 'chat_message' },
    });
  });

  it('성사되지 않은 매칭의 채팅을 거부한다', async () => {
    mockedGetMatch.mockResolvedValue(view);

    const res = await request(app)
      .post('/api/matches/m1/messages')
      .set(auth)
      .send({ text: '안녕하세요' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CHAT_NOT_AVAILABLE');
  });

  it('증분 조회 timestamp를 채팅 서비스에 전달한다', async () => {
    mockedGetMatch.mockResolvedValue(matchedView);
    mockedListMessages.mockResolvedValue([]);

    const res = await request(app).get('/api/matches/m1/messages?after=1234').set(auth);

    expect(res.status).toBe(200);
    expect(mockedListMessages).toHaveBeenCalledWith('m1', 1234);
  });
});
