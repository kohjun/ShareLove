import { generateTopics, ruleBasedTopics } from '../services/topicsService';

describe('ruleBasedTopics', () => {
  it('항상 3개의 주제를 반환', () => {
    expect(ruleBasedTopics(['food:파스타', 'mbti:ENFP'])).toHaveLength(3);
    expect(ruleBasedTopics([])).toHaveLength(3);
  });

  it('공통 태그를 첫 주제에 반영(카테고리 접두사 제거)', () => {
    const topics = ruleBasedTopics(['food:파스타']);
    expect(topics[0]).toContain('파스타');
    expect(topics[0]).not.toContain('food:');
  });
});

describe('generateTopics', () => {
  it('외부 AI 동의가 없으면 규칙 기반으로 3개를 반환', async () => {
    const topics = await generateTopics(['food:파스타'], false);
    expect(topics).toHaveLength(3);
    expect(topics[0]).toContain('파스타');
  });
});
