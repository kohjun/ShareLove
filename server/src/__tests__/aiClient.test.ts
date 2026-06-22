jest.mock('../config/logger', () => ({
  logger: {
    warn: jest.fn(),
  },
}));

import {
  scoreCompatibilityBatch,
  scoreCompatibilityLocally,
  type CompatibilityPair,
} from '../services/aiClient';

const highPair: CompatibilityPair = {
  userA: {
    userId: 'user-a',
    tags: ['food:파스타', 'hobby:영화'],
    behaviorVector: [],
  },
  userB: {
    userId: 'user-b',
    tags: ['food:파스타', 'hobby:영화'],
    behaviorVector: [],
  },
};

describe('aiClient', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('AI 엔진과 같은 규칙으로 로컬 호환성을 계산한다', () => {
    expect(scoreCompatibilityLocally(highPair)).toEqual({
      score: 1,
      commonTags: ['food:파스타', 'hobby:영화'],
      isMatchCandidate: true,
    });
    expect(
      scoreCompatibilityLocally({
        userA: { userId: 'a', tags: ['food:한식'], behaviorVector: [] },
        userB: { userId: 'b', tags: ['hobby:게임'], behaviorVector: [] },
      }).isMatchCandidate,
    ).toBe(false);
  });

  it('AI 엔진 연결 실패 시 로컬 결과로 폴백한다', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('connection refused'));

    await expect(scoreCompatibilityBatch([highPair])).resolves.toEqual([
      scoreCompatibilityLocally(highPair),
    ]);
  });

  it('AI 엔진 응답 계약이 잘못된 경우에도 폴백한다', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => [{ score: 'wrong' }],
    } as Response);

    await expect(scoreCompatibilityBatch([highPair])).resolves.toEqual([
      scoreCompatibilityLocally(highPair),
    ]);
  });
});
