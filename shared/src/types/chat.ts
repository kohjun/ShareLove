// 채팅 계약 (Step 6) — Firebase RTDB 구조와 1:1.
//   chats/{matchId}/messages/{messageId} → ChatMessage
//   chats/{matchId}/meta → ChatRoomMeta

export type ChatMessageType = 'text';

export interface ChatMessage {
  senderId: string;
  text: string;
  /** epoch milliseconds */
  timestamp: number;
  type: ChatMessageType;
}

export interface ChatMessageView extends ChatMessage {
  id: string;
}

export interface ChatRoomMeta {
  userA: string;
  userB: string;
  createdAt: number;
  status: 'active';
}

/** 프리미엄 AI 대화 주제 코치 응답 */
export interface ConversationTopics {
  topics: string[];
}
