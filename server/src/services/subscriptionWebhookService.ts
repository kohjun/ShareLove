import { Prisma } from '@prisma/client';

import { prisma } from '../config/prisma';

export type SubscriptionWebhookReservation = 'new' | 'retry' | 'processed';

export async function reserveSubscriptionWebhookEvent(
  eventId: string,
): Promise<SubscriptionWebhookReservation> {
  try {
    await prisma.subscriptionWebhookEvent.create({ data: { eventId } });
    return 'new';
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const existing = await prisma.subscriptionWebhookEvent.findUnique({
        where: { eventId },
        select: { processedAt: true },
      });
      return existing?.processedAt === null ? 'retry' : 'processed';
    }
    throw error;
  }
}

export async function markSubscriptionWebhookEventProcessed(eventId: string): Promise<void> {
  await prisma.subscriptionWebhookEvent.update({
    where: { eventId },
    data: { processedAt: new Date() },
  });
}
