import type { AccountDeletionJob } from '@prisma/client';

jest.mock('../config/firebase', () => ({
  deleteFirebaseProfileImages: jest.fn(),
  deleteFirebaseUser: jest.fn(),
}));
jest.mock('../services/revenueCatClient', () => ({
  deleteRevenueCatCustomer: jest.fn(),
}));
jest.mock('../config/prisma', () => ({
  prisma: {
    accountDeletionJob: {
      deleteMany: jest.fn(),
      updateMany: jest.fn(),
      findMany: jest.fn(),
    },
  },
}));
jest.mock('../config/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
  },
}));

import {
  deleteFirebaseProfileImages,
  deleteFirebaseUser,
} from '../config/firebase';
import { prisma } from '../config/prisma';
import {
  processAccountDeletionJob,
  processDueAccountDeletions,
} from '../services/accountDeletionService';
import { deleteRevenueCatCustomer } from '../services/revenueCatClient';

const deleteImages = deleteFirebaseProfileImages as jest.MockedFunction<
  typeof deleteFirebaseProfileImages
>;
const deleteFirebaseAccount = deleteFirebaseUser as jest.MockedFunction<
  typeof deleteFirebaseUser
>;
const deleteRevenueCat = deleteRevenueCatCustomer as jest.MockedFunction<
  typeof deleteRevenueCatCustomer
>;

const job: AccountDeletionJob = {
  id: 'job-1',
  userId: 'user-1',
  firebaseUid: 'firebase-1',
  attempts: 0,
  nextAttemptAt: new Date('2026-06-15T00:00:00.000Z'),
  lastError: null,
  createdAt: new Date('2026-06-15T00:00:00.000Z'),
  updatedAt: new Date('2026-06-15T00:00:00.000Z'),
};

beforeEach(() => {
  jest.clearAllMocks();
  deleteImages.mockResolvedValue();
  deleteFirebaseAccount.mockResolvedValue();
  deleteRevenueCat.mockResolvedValue();
  (prisma.accountDeletionJob.deleteMany as jest.Mock).mockResolvedValue({ count: 1 });
  (prisma.accountDeletionJob.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
  (prisma.accountDeletionJob.findMany as jest.Mock).mockResolvedValue([]);
});

describe('accountDeletionService', () => {
  it('모든 외부 삭제가 성공하면 작업을 제거한다', async () => {
    await expect(processAccountDeletionJob(job)).resolves.toBe(true);

    expect(deleteImages).toHaveBeenCalledWith('user-1');
    expect(deleteFirebaseAccount).toHaveBeenCalledWith('firebase-1');
    expect(deleteRevenueCat).toHaveBeenCalledWith('user-1');
    expect(prisma.accountDeletionJob.deleteMany).toHaveBeenCalledWith({
      where: { id: 'job-1' },
    });
    expect(prisma.accountDeletionJob.updateMany).not.toHaveBeenCalled();
  });

  it('일부 외부 삭제 실패를 기록하고 지수 백오프로 재시도한다', async () => {
    deleteImages.mockRejectedValue(new Error('storage unavailable'));
    deleteRevenueCat.mockRejectedValue(new Error('billing unavailable'));
    const before = Date.now();

    await expect(processAccountDeletionJob(job)).resolves.toBe(false);

    expect(deleteFirebaseAccount).toHaveBeenCalledWith('firebase-1');
    expect(prisma.accountDeletionJob.deleteMany).not.toHaveBeenCalled();
    expect(prisma.accountDeletionJob.updateMany).toHaveBeenCalledTimes(1);
    const update = (prisma.accountDeletionJob.updateMany as jest.Mock).mock.calls[0][0];
    expect(update.where).toEqual({ id: 'job-1' });
    expect(update.data.attempts).toBe(1);
    expect(update.data.lastError).toContain('storage unavailable');
    expect(update.data.lastError).toContain('billing unavailable');
    expect(update.data.nextAttemptAt.getTime()).toBeGreaterThanOrEqual(before + 2 * 60_000);
  });

  it('Firebase UID가 없는 과거 계정도 나머지 외부 데이터를 삭제한다', async () => {
    await expect(
      processAccountDeletionJob({ ...job, firebaseUid: null }),
    ).resolves.toBe(true);

    expect(deleteFirebaseAccount).not.toHaveBeenCalled();
    expect(deleteImages).toHaveBeenCalledWith('user-1');
    expect(deleteRevenueCat).toHaveBeenCalledWith('user-1');
  });

  it('기한이 지난 작업을 오래된 순서로 최대 20개 가져와 처리한다', async () => {
    (prisma.accountDeletionJob.findMany as jest.Mock).mockResolvedValue([
      job,
      { ...job, id: 'job-2', userId: 'user-2', firebaseUid: 'firebase-2' },
    ]);

    await processDueAccountDeletions();

    expect(prisma.accountDeletionJob.findMany).toHaveBeenCalledWith({
      where: { nextAttemptAt: { lte: expect.any(Date) } },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });
    expect(prisma.accountDeletionJob.deleteMany).toHaveBeenCalledTimes(2);
  });
});
