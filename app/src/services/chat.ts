// RTDB 채팅 — 방 생성/메시지 전송/실시간 구독.

import { get, onChildAdded, push, ref, serverTimestamp, set } from 'firebase/database';
import type { ChatMessage, ChatRoomMeta } from '@sharelove/shared';

import { isFirebaseConfigured, rtdb } from '../config/firebaseClient';

export { isFirebaseConfigured };

export interface IncomingMessage extends ChatMessage {
  id: string;
}

export async function ensureRoom(matchId: string, meta: ChatRoomMeta): Promise<void> {
  if (rtdb === null) return;
  const metaRef = ref(rtdb, `chats/${matchId}/meta`);
  const snapshot = await get(metaRef);
  if (!snapshot.exists()) await set(metaRef, meta);
}

export async function sendMessage(matchId: string, senderId: string, text: string): Promise<void> {
  if (rtdb === null) return;
  const messagesRef = ref(rtdb, `chats/${matchId}/messages`);
  await push(messagesRef, { senderId, text, type: 'text' as const, timestamp: serverTimestamp() });
}

/** child_added 구독. 반환된 함수로 해제. */
export function subscribeMessages(
  matchId: string,
  onMessage: (message: IncomingMessage) => void,
): () => void {
  if (rtdb === null) return () => undefined;
  const messagesRef = ref(rtdb, `chats/${matchId}/messages`);
  return onChildAdded(messagesRef, (snapshot) => {
    const value = snapshot.val() as ChatMessage | null;
    if (value === null) return;
    onMessage({
      id: snapshot.key ?? '',
      senderId: value.senderId,
      text: value.text,
      type: value.type,
      timestamp: typeof value.timestamp === 'number' ? value.timestamp : Date.now(),
    });
  });
}
