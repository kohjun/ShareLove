import type { ChatMessageView } from '@sharelove/shared';

import { api } from '../api/endpoints';

export type IncomingMessage = ChatMessageView;

export async function sendMessage(
  matchId: string,
  text: string,
): Promise<void> {
  const result = await api.sendChatMessage(matchId, text);
  if (!result.ok) throw new Error(result.error.message);
}

export function subscribeMessages(
  matchId: string,
  onMessage: (message: IncomingMessage) => void,
): () => void {
  let active = true;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const loadedIds = new Set<string>();
  let latestTimestamp: number | undefined;

  const poll = async (): Promise<void> => {
    if (!active) return;
    const result = await api.getChatMessages(matchId, latestTimestamp);
    if (result.ok && active) {
      result.data.forEach((message) => {
        if (loadedIds.has(message.id)) return;
        loadedIds.add(message.id);
        latestTimestamp = Math.max(latestTimestamp ?? 0, message.timestamp);
        onMessage(message);
      });
    }
    if (active) {
      timer = setTimeout(() => {
        void poll();
      }, 2000);
    }
  };

  void poll();

  return () => {
    active = false;
    if (timer !== null) clearTimeout(timer);
  };
}
