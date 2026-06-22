import { AppError } from '../middleware/errorHandler';

const BLOCKED_PATTERNS = [
  /시\s*발/i,
  /씨\s*발/i,
  /개\s*새\s*끼/i,
  /강\s*간/i,
  /죽\s*여\s*버/i,
  /자\s*살\s*해/i,
  /\bkill\s+you\b/i,
  /\bi(?:'|’)ll\s+kill\s+you\b/i,
  /\brape\b/i,
];

export function containsBlockedChatContent(text: string): boolean {
  return BLOCKED_PATTERNS.some((pattern) => pattern.test(text));
}

export function assertChatTextAllowed(text: string): void {
  if (containsBlockedChatContent(text)) {
    throw new AppError(
      400,
      'CHAT_CONTENT_NOT_ALLOWED',
      '위협적이거나 심각하게 모욕적인 표현은 보낼 수 없습니다.',
    );
  }
}
