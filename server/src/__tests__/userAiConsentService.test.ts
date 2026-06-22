jest.mock('../config/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}));
jest.mock('../config/redis', () => ({ redis: {} }));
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
import { env } from '../config/env';
import { validateAndPublishProfileImage } from '../config/firebase';
import { setAiConsent, setProfileImageUrl } from '../services/userService';

const userRecord = {
  id: 'user-1',
  phone: '+821000000000',
  name: '코지',
  birthDate: null,
  gender: null,
  region: null,
  profileImageUrl: null,
  subscriptionTier: 'premium',
  onboarded: true,
  aiConsentVersion: env.AI_CONSENT_VERSION,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

beforeEach(() => {
  jest.clearAllMocks();
  (prisma.user.update as jest.Mock).mockResolvedValue(userRecord);
  (validateAndPublishProfileImage as jest.Mock).mockImplementation((_, url: string) => url);
});

describe('setAiConsent', () => {
  it('현재 고지 버전에 대한 동의만 저장한다', async () => {
    await expect(
      setAiConsent('user-1', true, env.AI_CONSENT_VERSION),
    ).resolves.toMatchObject({
      id: 'user-1',
      aiConsentVersion: env.AI_CONSENT_VERSION,
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: {
        aiConsentAt: expect.any(Date),
        aiConsentVersion: env.AI_CONSENT_VERSION,
      },
    });
  });

  it('오래된 고지 버전 동의를 거부한다', async () => {
    await expect(
      setAiConsent('user-1', true, 'outdated'),
    ).rejects.toMatchObject({
      code: 'AI_CONSENT_VERSION_OUTDATED',
      status: 409,
    });
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('철회 즉시 동의 시각과 버전을 제거한다', async () => {
    (prisma.user.update as jest.Mock).mockResolvedValue({
      ...userRecord,
      aiConsentVersion: null,
    });

    await expect(
      setAiConsent('user-1', false, env.AI_CONSENT_VERSION),
    ).resolves.toMatchObject({ aiConsentVersion: null });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: {
        aiConsentAt: null,
        aiConsentVersion: null,
      },
    });
  });
});

describe('setProfileImageUrl', () => {
  it('프로필 이미지가 마지막 온보딩 단계여도 onboarded를 다시 계산한다', async () => {
    (prisma.user.findUnique as jest.Mock)
      .mockResolvedValueOnce({ profileImageUrl: null })
      .mockResolvedValueOnce({
        ...userRecord,
        name: 'QA',
        birthDate: new Date('1996-03-01T00:00:00Z'),
        gender: 'male',
        region: 'Seoul Gangnam',
        profileImageUrl: 'https://example.com/profile.jpg',
        onboarded: false,
        tags: [{ tagCategory: 'mbti', tagValue: 'ENFP' }],
        preferences: { targetGender: 'female', ageMin: 18, ageMax: 45 },
      });
    (prisma.user.update as jest.Mock)
      .mockResolvedValueOnce({ ...userRecord, profileImageUrl: 'https://example.com/profile.jpg' })
      .mockResolvedValueOnce({
        ...userRecord,
        name: 'QA',
        birthDate: new Date('1996-03-01T00:00:00Z'),
        gender: 'male',
        region: 'Seoul Gangnam',
        profileImageUrl: 'https://example.com/profile.jpg',
        onboarded: true,
      });

    await expect(
      setProfileImageUrl('user-1', 'https://example.com/profile.jpg'),
    ).resolves.toMatchObject({
      profileImageUrl: 'https://example.com/profile.jpg',
      onboarded: true,
    });

    expect(prisma.user.update).toHaveBeenLastCalledWith({
      where: { id: 'user-1' },
      data: { onboarded: true },
    });
  });
});
