const mockPipeline = {
  del: jest.fn().mockReturnThis(),
  exec: jest.fn(),
};
const mockTx = {
  accountDeletionJob: {
    upsert: jest.fn(),
  },
  user: {
    delete: jest.fn(),
  },
};

jest.mock('../config/prisma', () => ({
  prisma: {
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
    },
    $transaction: jest.fn((callback: (tx: typeof mockTx) => unknown) =>
      callback(mockTx),
    ),
  },
}));
jest.mock('../config/redis', () => ({
  redis: {
    pipeline: () => mockPipeline,
  },
}));
jest.mock('../config/firebase', () => ({
  deleteFirebaseProfileImage: jest.fn(),
  validateAndPublishProfileImage: jest.fn(),
}));
jest.mock('../services/locationService', () => ({
  removeUserLocation: jest.fn(),
}));
jest.mock('../services/accountDeletionService', () => ({
  processAccountDeletionJob: jest.fn(),
}));

import { prisma } from '../config/prisma';
import { removeUserLocation } from '../services/locationService';
import { processAccountDeletionJob } from '../services/accountDeletionService';
import { deleteUserAccountByFirebaseIdentity } from '../services/userService';

beforeEach(() => {
  jest.clearAllMocks();
  mockPipeline.del.mockReturnThis();
  mockPipeline.exec.mockResolvedValue([]);
  (removeUserLocation as jest.Mock).mockResolvedValue(undefined);
  (processAccountDeletionJob as jest.Mock).mockResolvedValue(true);
  mockTx.accountDeletionJob.upsert.mockResolvedValue({
    id: 'job-1',
    userId: 'user-1',
    firebaseUid: 'firebase-user-1',
    attempts: 0,
    nextAttemptAt: new Date(),
    lastError: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  mockTx.user.delete.mockResolvedValue({});
});

describe('deleteUserAccountByFirebaseIdentity', () => {
  it('검증된 uid 또는 전화번호로 사용자를 찾아 기존 삭제 파이프라인을 실행한다', async () => {
    (prisma.user.findFirst as jest.Mock).mockResolvedValue({ id: 'user-1' });
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      firebaseUid: 'firebase-user-1',
      matchesAsA: [],
      matchesAsB: [],
    });

    await expect(
      deleteUserAccountByFirebaseIdentity(
        'firebase-user-1',
        '+821012345678',
      ),
    ).resolves.toBe(true);

    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: {
        OR: [
          { firebaseUid: 'firebase-user-1' },
          { phone: '+821012345678' },
        ],
      },
      select: { id: true },
    });
    expect(mockTx.user.delete).toHaveBeenCalledWith({
      where: { id: 'user-1' },
    });
    expect(processAccountDeletionJob).toHaveBeenCalledTimes(1);
  });

  it('연결된 ShareLove 계정이 없으면 false를 반환한다', async () => {
    (prisma.user.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(
      deleteUserAccountByFirebaseIdentity('firebase-user-1', null),
    ).resolves.toBe(false);

    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(processAccountDeletionJob).not.toHaveBeenCalled();
  });
});
