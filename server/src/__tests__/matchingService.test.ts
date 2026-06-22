import { runMatchingRound } from '../services/matchingService';
import { prisma } from '../config/prisma';
import { redis } from '../config/redis';

const mockPipeline = {
  get: jest.fn().mockReturnThis(),
  georadius: jest.fn().mockReturnThis(),
  exists: jest.fn().mockReturnThis(),
  exec: jest.fn(),
};

jest.mock('../config/redis', () => ({
  redis: {
    zrange: jest.fn(),
    pipeline: () => mockPipeline,
    zrem: jest.fn(),
    set: jest.fn(),
  },
}));

jest.mock('../config/prisma', () => ({
  prisma: {
    user: {
      findMany: jest.fn(),
    },
    matchRequest: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    block: {
      findMany: jest.fn(),
    },
  },
}));

jest.mock('../services/aiClient', () => ({
  scoreCompatibilityBatch: jest.fn().mockResolvedValue([]),
}));

const mockPrisma = prisma as unknown as {
  user: { findMany: jest.Mock };
  matchRequest: { findMany: jest.Mock };
  block: { findMany: jest.Mock };
};

const mockRedis = redis as unknown as {
  zrange: jest.Mock;
};

describe('runMatchingRound active match filtering', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('Free 티어 유저가 이미 active 매칭이 있는 경우 매칭 대상에서 제외된다', async () => {
    mockRedis.zrange.mockResolvedValue(['free-user-matched', 'free-user-unmatched-1', 'free-user-unmatched-2']);

    mockPrisma.user.findMany.mockResolvedValue([
      {
        id: 'free-user-matched',
        subscriptionTier: 'free',
        onboarded: true,
        birthDate: new Date('1995-01-01'),
        gender: 'male',
        preferences: { targetGender: 'female', ageMin: 20, ageMax: 40 },
        tags: [],
      },
      {
        id: 'free-user-unmatched-1',
        subscriptionTier: 'free',
        onboarded: true,
        birthDate: new Date('1995-01-01'),
        gender: 'female',
        preferences: { targetGender: 'male', ageMin: 20, ageMax: 40 },
        tags: [],
      },
      {
        id: 'free-user-unmatched-2',
        subscriptionTier: 'free',
        onboarded: true,
        birthDate: new Date('1995-01-01'),
        gender: 'female',
        preferences: { targetGender: 'male', ageMin: 20, ageMax: 40 },
        tags: [],
      },
    ]);

    mockPrisma.matchRequest.findMany.mockResolvedValue([
      { userAId: 'free-user-matched', userBId: 'some-other-user', status: 'matched' },
    ]);
    mockPrisma.block.findMany.mockResolvedValue([]);

    mockPipeline.exec.mockResolvedValueOnce([
      [null, JSON.stringify({ lat: 37.5, lng: 127.0 })],
      [null, JSON.stringify({ lat: 37.5, lng: 127.0 })],
      [null, JSON.stringify({ lat: 37.5, lng: 127.0 })],
    ]);

    mockPipeline.exec.mockResolvedValueOnce([
      [null, ['free-user-unmatched-2']],
      [null, ['free-user-unmatched-1']],
    ]);
    mockPipeline.exec.mockResolvedValueOnce([
      [null, 0],
    ]);

    await runMatchingRound();

    expect(mockPipeline.get).toHaveBeenCalledWith('user:location:free-user-matched');
    expect(mockPipeline.get).toHaveBeenCalledWith('user:location:free-user-unmatched-1');
    expect(mockPipeline.get).toHaveBeenCalledWith('user:location:free-user-unmatched-2');

    // georadius should be called twice (for unmatched-1 and unmatched-2),
    // but NOT for free-user-matched because it has an active match and is free tier.
    expect(mockPipeline.georadius).toHaveBeenCalledTimes(2);
  });
});
