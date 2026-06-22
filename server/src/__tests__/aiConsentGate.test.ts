const mockClaudeCreate = jest.fn();

jest.mock('../services/claudeClient', () => ({
  CLAUDE_MODEL: 'test-model',
  isClaudeConfigured: true,
  getClaude: () => ({
    messages: {
      create: mockClaudeCreate,
    },
  }),
}));

import { generateDateRecommendations } from '../services/dateService';
import {
  generateChatRecommendations,
  generateTopics,
} from '../services/topicsService';

beforeEach(() => {
  jest.clearAllMocks();
});

describe('external AI consent gate', () => {
  it('동의가 없으면 어떤 추천 기능도 Claude를 호출하지 않는다', async () => {
    await generateTopics(['food:파스타'], false);
    await generateChatRecommendations(
      [{ senderId: 'user-2', text: '안녕하세요' }],
      'user-1',
      false,
    );
    await generateDateRecommendations(
      {
        commonTags: ['food:파스타'],
        region: '서울',
        timeOfDay: '저녁',
        weather: '맑음',
      },
      false,
    );

    expect(mockClaudeCreate).not.toHaveBeenCalled();
  });

  it('현재 동의가 있으면 Claude 구조화 출력을 사용한다', async () => {
    mockClaudeCreate.mockResolvedValue({
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            topics: ['추천 1', '추천 2', '추천 3'],
          }),
        },
      ],
    });

    await expect(generateTopics(['food:파스타'], true)).resolves.toEqual([
      '추천 1',
      '추천 2',
      '추천 3',
    ]);
    expect(mockClaudeCreate).toHaveBeenCalledTimes(1);
  });
});
