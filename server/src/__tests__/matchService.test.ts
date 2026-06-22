import type { MatchRequest } from '@prisma/client';

jest.mock('../config/prisma', () => ({
  prisma: {
    matchRequest: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}));

import { prisma } from '../config/prisma';
import { env } from '../config/env';
import {
  hasCurrentAiConsentForMatch,
  resolveStatus,
  toMatchStateView,
  leaveMatch,
} from '../services/matchService';

const mockPrisma = prisma as unknown as {
  matchRequest: {
    findUnique: jest.Mock;
    update: jest.Mock;
  };
};

function makeRecord(over: Partial<MatchRequest> = {}): MatchRequest {
  return {
    id: 'm1',
    userAId: 'a',
    userBId: 'b',
    aResponse: 'like',
    bResponse: 'pass',
    commonTags: '["food:파스타","mbti:ENFP"]',
    notifiedAt: new Date('2026-01-01T00:00:00Z'),
    expiresAt: new Date('2026-01-01T02:00:00Z'),
    status: 'pending',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    ...over,
  } as MatchRequest;
}

describe('resolveStatus', () => {
  it('둘 다 like → matched', () => expect(resolveStatus('like', 'like')).toBe('matched'));
  it('한쪽만 like → pending', () => expect(resolveStatus('like', 'pending')).toBe('pending'));
  it('like + pass → pending', () => expect(resolveStatus('like', 'pass')).toBe('pending'));
});

describe('hasCurrentAiConsentForMatch', () => {
  it('두 참여자가 모두 현재 버전에 동의한 경우에만 true', async () => {
    mockPrisma.matchRequest.findUnique.mockResolvedValue({
      userA: { aiConsentVersion: env.AI_CONSENT_VERSION },
      userB: { aiConsentVersion: env.AI_CONSENT_VERSION },
    });

    await expect(hasCurrentAiConsentForMatch('m1')).resolves.toBe(true);
  });

  it('한 참여자라도 미동의면 false', async () => {
    mockPrisma.matchRequest.findUnique.mockResolvedValue({
      userA: { aiConsentVersion: env.AI_CONSENT_VERSION },
      userB: { aiConsentVersion: null },
    });

    await expect(hasCurrentAiConsentForMatch('m1')).resolves.toBe(false);
  });
});

describe('toMatchStateView — 단방향 호감 비노출', () => {
  it('A 시점: 내 응답만 노출, 상대(b)의 pass 는 직렬화에도 없음', () => {
    const view = toMatchStateView(makeRecord(), 'a');
    expect(view.myResponse).toBe('like');
    const json = JSON.stringify(view);
    expect(json).not.toContain('aResponse');
    expect(json).not.toContain('bResponse');
    expect(json).not.toContain('pass');
    expect(view.hint.commonTags).toEqual(['food:파스타', 'mbti:ENFP']);
  });

  it('pending hint can include profile cues without revealing identity', () => {
    const view = toMatchStateView(makeRecord(), 'a', undefined, {
      commonTags: ['food:파스타', 'mbti:ENFP'],
      ageBand: '20대 후반',
      region: '서울 강남구',
      tagsByCategory: {
        hobby: ['영화', '음악'],
        lifestyle: ['맛집탐방'],
      },
      conversationStarters: ['파스타 맛집 이야기로 시작해보세요.'],
    });

    expect(view.hint.ageBand).toBe('20대 후반');
    expect(view.hint.tagsByCategory?.hobby).toEqual(['영화', '음악']);
    expect(JSON.stringify(view)).not.toContain('profileImageUrl');
    expect(JSON.stringify(view)).not.toContain('revealedProfile');
  });

  it('B 시점: 상대(a)의 like 가 노출되지 않음', () => {
    const view = toMatchStateView(makeRecord(), 'b');
    expect(view.myResponse).toBe('pass');
    expect(JSON.stringify(view)).not.toContain('like');
  });

  it('matched + revealed: 상대 프로필 포함', () => {
    const record = makeRecord({ status: 'matched', aResponse: 'like', bResponse: 'like' });
    const view = toMatchStateView(record, 'a', {
      userId: 'b',
      name: '상대',
      profileImageUrl: null,
      commonTags: ['food:파스타'],
    });
    expect(view.status).toBe('matched');
    expect(view.revealedProfile?.name).toBe('상대');
  });
});

describe('leaveMatch', () => {
  it('존재하지 않는 매칭이면 에러 발생', async () => {
    mockPrisma.matchRequest.findUnique.mockResolvedValue(null);
    await expect(leaveMatch('u1', 'm1')).rejects.toThrow('매칭을 찾을 수 없습니다.');
  });

  it('해당 매칭에 참여하지 않은 유저면 에러 발생', async () => {
    mockPrisma.matchRequest.findUnique.mockResolvedValue({
      id: 'm1',
      userAId: 'user-a',
      userBId: 'user-b',
      status: 'matched',
    });
    await expect(leaveMatch('user-c', 'm1')).rejects.toThrow('권한이 없습니다.');
  });

  it('매칭 참여자면 status를 expired로 업데이트', async () => {
    mockPrisma.matchRequest.findUnique.mockResolvedValue({
      id: 'm1',
      userAId: 'user-a',
      userBId: 'user-b',
      status: 'matched',
    });
    mockPrisma.matchRequest.update.mockResolvedValue({});

    await leaveMatch('user-a', 'm1');

    expect(mockPrisma.matchRequest.update).toHaveBeenCalledWith({
      where: { id: 'm1' },
      data: { status: 'expired' },
    });
  });
});
