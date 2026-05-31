import type { MatchRequest } from '@prisma/client';

import { resolveStatus, toMatchStateView } from '../services/matchService';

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
