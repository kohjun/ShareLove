import type { ChatMessageView } from '@sharelove/shared';

import { prisma } from '../config/prisma';
import { assertChatTextAllowed } from './chatModerationService';

function toView(message: {
  id: string;
  senderId: string;
  text: string;
  createdAt: Date;
}): ChatMessageView {
  return {
    id: message.id,
    senderId: message.senderId,
    text: message.text,
    timestamp: message.createdAt.getTime(),
    type: 'text',
  };
}

export async function createMessage(
  matchId: string,
  senderId: string,
  text: string,
): Promise<ChatMessageView> {
  assertChatTextAllowed(text);
  const message = await prisma.chatMessage.create({
    data: { matchId, senderId, text },
  });
  return toView(message);
}

export async function listMessages(
  matchId: string,
  afterTimestamp?: number,
): Promise<ChatMessageView[]> {
  const messages = await prisma.chatMessage.findMany({
    where: {
      matchId,
      ...(afterTimestamp !== undefined
        ? { createdAt: { gte: new Date(afterTimestamp) } }
        : {}),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 200,
  });
  return messages.reverse().map(toView);
}
