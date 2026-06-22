import type { AccountDeletionJob } from '@prisma/client';

import { deleteFirebaseProfileImages, deleteFirebaseUser } from '../config/firebase';
import { logger } from '../config/logger';
import { prisma } from '../config/prisma';
import { deleteRevenueCatCustomer } from './revenueCatClient';

let timer: NodeJS.Timeout | null = null;
let processing = false;

function errorMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message.slice(0, 2000) : 'unknown cleanup error';
}

export async function processAccountDeletionJob(job: AccountDeletionJob): Promise<boolean> {
  const results = await Promise.allSettled([
    deleteFirebaseProfileImages(job.userId),
    job.firebaseUid !== null ? deleteFirebaseUser(job.firebaseUid) : Promise.resolve(),
    deleteRevenueCatCustomer(job.userId),
  ]);
  const failures = results
    .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
    .map((result) => errorMessage(result.reason));

  if (failures.length === 0) {
    await prisma.accountDeletionJob.deleteMany({ where: { id: job.id } });
    logger.info('account external cleanup completed', { userId: job.userId });
    return true;
  }

  const attempts = job.attempts + 1;
  const retryMinutes = Math.min(24 * 60, 2 ** Math.min(attempts, 10));
  await prisma.accountDeletionJob.updateMany({
    where: { id: job.id },
    data: {
      attempts,
      lastError: failures.join('; '),
      nextAttemptAt: new Date(Date.now() + retryMinutes * 60_000),
    },
  });
  logger.error('account external cleanup deferred', {
    userId: job.userId,
    attempts,
    failureCount: failures.length,
  });
  return false;
}

export async function processDueAccountDeletions(): Promise<void> {
  if (processing) return;
  processing = true;
  try {
    const jobs = await prisma.accountDeletionJob.findMany({
      where: { nextAttemptAt: { lte: new Date() } },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });
    for (const job of jobs) {
      await processAccountDeletionJob(job);
    }
  } finally {
    processing = false;
  }
}

export function startAccountDeletionScheduler(): void {
  if (timer !== null) return;
  void processDueAccountDeletions().catch((error: unknown) => {
    logger.error('account deletion cleanup tick failed', { message: errorMessage(error) });
  });
  timer = setInterval(() => {
    void processDueAccountDeletions().catch((error: unknown) => {
      logger.error('account deletion cleanup tick failed', { message: errorMessage(error) });
    });
  }, 5 * 60_000);
  timer.unref();
}

export function stopAccountDeletionScheduler(): void {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
}
