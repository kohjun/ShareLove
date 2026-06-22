import type { MatchRequest } from '@prisma/client';

const mockTx = {
  user: {
    findMany: jest.fn(),
    updateMany: jest.fn(),
  },
  matchRequest: {
    findFirst: jest.fn(),
    create: jest.fn(),
  },
};

jest.mock('../config/prisma', () => ({
  prisma: {
    $transaction: jest.fn((callback: (tx: typeof mockTx) => unknown) => callback(mockTx)),
  },
}));
jest.mock('../services/notificationService', () => ({
  notifyUser: jest.fn(),
}));
jest.mock('../services/blockService', () => ({
  areUsersBlocked: jest.fn(),
}));

import { notifyUser } from '../services/notificationService';
import { createMatchFromCandidate } from '../services/matchService';

const mockedNotify = notifyUser as jest.MockedFunction<typeof notifyUser>;

const record: MatchRequest = {
  id: 'match-1',
  userAId: 'user-a',
  userBId: 'user-b',
  aResponse: 'pending',
  bResponse: 'pending',
  commonTags: '["food:파스타"]',
  notifiedAt: new Date('2026-06-15T00:00:00.000Z'),
  expiresAt: new Date('2026-06-15T02:00:00.000Z'),
  status: 'pending',
  createdAt: new Date('2026-06-15T00:00:00.000Z'),
};

beforeEach(() => {
  jest.clearAllMocks();
  mockTx.matchRequest.create.mockResolvedValue(record);
  mockTx.matchRequest.findFirst.mockResolvedValue(null);
  mockTx.user.updateMany.mockResolvedValue({ count: 1 });
  mockedNotify.mockResolvedValue();
});

describe('createMatchFromCandidate daily limits', () => {
  it('Premium/VIP 사용자는 일일 카운터 없이 매칭을 생성한다', async () => {
    mockTx.user.findMany.mockResolvedValue([
      { id: 'user-a', subscriptionTier: 'premium' },
      { id: 'user-b', subscriptionTier: 'vip' },
    ]);

    await expect(
      createMatchFromCandidate({
        userAId: 'user-a',
        userBId: 'user-b',
        commonTags: ['food:파스타'],
      }),
    ).resolves.toEqual(record);

    expect(mockTx.user.updateMany).not.toHaveBeenCalled();
    expect(mockTx.matchRequest.create).toHaveBeenCalledTimes(1);
    expect(mockedNotify).toHaveBeenCalledTimes(2);
  });

  it('무료 사용자마다 날짜를 초기화하고 알림 슬롯을 원자적으로 예약한다', async () => {
    mockTx.user.findMany.mockResolvedValue([
      { id: 'user-a', subscriptionTier: 'free' },
      { id: 'user-b', subscriptionTier: 'free' },
    ]);

    await createMatchFromCandidate({
      userAId: 'user-a',
      userBId: 'user-b',
      commonTags: ['food:파스타'],
    });

    expect(mockTx.user.updateMany).toHaveBeenCalledTimes(4);
    expect(mockTx.user.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'user-a',
        subscriptionTier: 'free',
        dailyNotifyCount: { lt: 3 },
      },
      data: { dailyNotifyCount: { increment: 1 } },
    });
    expect(mockTx.matchRequest.create).toHaveBeenCalledTimes(1);
  });

  it('무료 일일 한도에 도달하면 매칭과 알림을 만들지 않는다', async () => {
    mockTx.user.findMany.mockResolvedValue([
      { id: 'user-a', subscriptionTier: 'free' },
      { id: 'user-b', subscriptionTier: 'premium' },
    ]);
    mockTx.user.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 0 });

    await expect(
      createMatchFromCandidate({
        userAId: 'user-a',
        userBId: 'user-b',
        commonTags: ['food:파스타'],
      }),
    ).rejects.toMatchObject({ code: 'FREE_DAILY_MATCH_LIMIT' });

    expect(mockTx.matchRequest.create).not.toHaveBeenCalled();
    expect(mockedNotify).not.toHaveBeenCalled();
  });

  it('무료 사용자에게 pending 또는 matched 요청이 있으면 새 후보를 만들지 않는다', async () => {
    mockTx.user.findMany.mockResolvedValue([
      { id: 'user-a', subscriptionTier: 'free' },
      { id: 'user-b', subscriptionTier: 'premium' },
    ]);
    mockTx.matchRequest.findFirst.mockResolvedValue({ id: 'existing-match' });

    await expect(
      createMatchFromCandidate({
        userAId: 'user-a',
        userBId: 'user-b',
        commonTags: ['food:파스타'],
      }),
    ).rejects.toMatchObject({ code: 'FREE_ACTIVE_MATCH_EXISTS' });

    expect(mockTx.user.updateMany).not.toHaveBeenCalled();
    expect(mockTx.matchRequest.create).not.toHaveBeenCalled();
  });
});
