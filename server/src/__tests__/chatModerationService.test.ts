import { containsBlockedChatContent } from '../services/chatModerationService';

describe('containsBlockedChatContent', () => {
  it('공백으로 우회한 심각한 욕설과 위협을 차단한다', () => {
    expect(containsBlockedChatContent('씨 발')).toBe(true);
    expect(containsBlockedChatContent('I will kill you')).toBe(true);
  });

  it('일반적인 대화는 허용한다', () => {
    expect(containsBlockedChatContent('오늘 저녁에 카페에서 만날까요?')).toBe(false);
  });
});
