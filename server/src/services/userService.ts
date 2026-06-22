// 유저/프로필/태그/선호 도메인 로직 (Prisma).

import type { User } from '@prisma/client';
import type {
  SetPreferencesInput,
  SetTagsInput,
  UpdateBasicInfoInput,
  UpdateMatchSettingsInput,
  UserMatchSettings,
  UserPublic,
} from '@sharelove/shared';
import { isValidTag } from '@sharelove/shared';

import { prisma } from '../config/prisma';
import { redis } from '../config/redis';
import { logger } from '../config/logger';
import {
  deleteFirebaseProfileImage,
  validateAndPublishProfileImage,
} from '../config/firebase';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { removeUserLocation } from './locationService';
import { processAccountDeletionJob } from './accountDeletionService';

/** DB User → 클라이언트 안전 표현 (내부 카운터/타임스탬프 제외) */
export function toUserPublic(u: User): UserPublic {
  return {
    id: u.id,
    phone: u.phone,
    name: u.name,
    birthDate: u.birthDate !== null ? u.birthDate.toISOString().slice(0, 10) : null,
    gender: u.gender,
    region: u.region,
    profileImageUrl: u.profileImageUrl,
    subscriptionTier: u.subscriptionTier,
    onboarded: u.onboarded,
    aiConsentVersion: u.aiConsentVersion,
  };
}

export async function getUserPublic(userId: string): Promise<UserPublic> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (user === null) {
    throw new AppError(404, 'USER_NOT_FOUND', '유저를 찾을 수 없습니다.');
  }
  return toUserPublic(user);
}

/** Firebase uid 기준 유저 조회/생성 (phone 으로도 연결 시도) */
export async function upsertUserByFirebase(
  uid: string,
  phone: string | null,
): Promise<{ user: User; isNew: boolean }> {
  const byUid = await prisma.user.findUnique({ where: { firebaseUid: uid } });
  if (byUid !== null) return { user: byUid, isNew: false };

  if (phone !== null) {
    const byPhone = await prisma.user.findUnique({ where: { phone } });
    if (byPhone !== null) {
      const linked = await prisma.user.update({
        where: { id: byPhone.id },
        data: { firebaseUid: uid },
      });
      return { user: linked, isNew: false };
    }
  }

  // phone 은 unique·필수 → 누락 시 uid 로 대체 (정상 전화인증에선 항상 존재)
  const created = await prisma.user.create({
    data: { firebaseUid: uid, phone: phone ?? uid },
  });
  return { user: created, isNew: true };
}

/** 기본정보+태그+선호 가 모두 채워지면 onboarded=true 로 갱신 */
async function recomputeOnboarded(userId: string): Promise<UserPublic> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { tags: true, preferences: true },
  });
  if (user === null) {
    throw new AppError(404, 'USER_NOT_FOUND', '유저를 찾을 수 없습니다.');
  }

  const hasBasic =
    user.name !== '' &&
    user.birthDate !== null &&
    user.gender !== null &&
    user.region !== null &&
    user.profileImageUrl !== null &&
    user.profileImageUrl !== '';
  const onboarded = hasBasic && user.tags.length > 0 && user.preferences !== null;

  if (onboarded !== user.onboarded) {
    const updated = await prisma.user.update({ where: { id: userId }, data: { onboarded } });
    return toUserPublic(updated);
  }
  return toUserPublic(user);
}

export async function updateBasicInfo(
  userId: string,
  input: UpdateBasicInfoInput,
): Promise<UserPublic> {
  const current = await prisma.user.findUnique({
    where: { id: userId },
    select: { birthDate: true, onboarded: true },
  });
  if (current === null) {
    throw new AppError(404, 'USER_NOT_FOUND', '유저를 찾을 수 없습니다.');
  }
  const currentBirthDate = current.birthDate?.toISOString().slice(0, 10) ?? null;
  if (current.onboarded && currentBirthDate !== input.birthDate) {
    throw new AppError(
      409,
      'BIRTH_DATE_LOCKED',
      '가입 완료 후 생년월일 변경은 고객지원으로 문의해 주세요.',
    );
  }
  await prisma.user.update({
    where: { id: userId },
    data: {
      name: input.name,
      birthDate: new Date(input.birthDate),
      gender: input.gender,
      region: input.region,
    },
  });
  return recomputeOnboarded(userId);
}

export async function setTags(userId: string, input: SetTagsInput): Promise<UserPublic> {
  for (const t of input.tags) {
    if (!isValidTag(t.category, t.value)) {
      throw new AppError(400, 'INVALID_TAG', `유효하지 않은 태그: ${t.category}/${t.value}`);
    }
  }
  // 전체 교체 (멱등)
  await prisma.$transaction([
    prisma.userTag.deleteMany({ where: { userId } }),
    prisma.userTag.createMany({
      data: input.tags.map((t) => ({ userId, tagCategory: t.category, tagValue: t.value })),
      skipDuplicates: true,
    }),
  ]);
  return recomputeOnboarded(userId);
}

export async function setPreferences(
  userId: string,
  input: SetPreferencesInput,
): Promise<UserPublic> {
  await prisma.userPreferences.upsert({
    where: { userId },
    create: {
      userId,
      targetGender: input.targetGender,
      ageMin: input.ageMin,
      ageMax: input.ageMax,
    },
    update: {
      targetGender: input.targetGender,
      ageMin: input.ageMin,
      ageMax: input.ageMax,
    },
  });
  return recomputeOnboarded(userId);
}

export async function getMatchSettings(userId: string): Promise<UserMatchSettings> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      tags: {
        select: { tagCategory: true, tagValue: true },
        orderBy: [{ tagCategory: 'asc' }, { tagValue: 'asc' }],
      },
      preferences: {
        select: { targetGender: true, ageMin: true, ageMax: true },
      },
    },
  });
  if (user === null) {
    throw new AppError(404, 'USER_NOT_FOUND', '유저를 찾을 수 없습니다.');
  }
  return {
    tags: user.tags.map((tag) => ({
      category: tag.tagCategory,
      value: tag.tagValue,
    })),
    preferences: user.preferences,
  };
}

export async function updateMatchSettings(
  userId: string,
  input: UpdateMatchSettingsInput,
): Promise<UserMatchSettings> {
  for (const tag of input.tags) {
    if (!isValidTag(tag.category, tag.value)) {
      throw new AppError(
        400,
        'INVALID_TAG',
        `유효하지 않은 태그: ${tag.category}/${tag.value}`,
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.userTag.deleteMany({ where: { userId } });
    await tx.userTag.createMany({
      data: input.tags.map((tag) => ({
        userId,
        tagCategory: tag.category,
        tagValue: tag.value,
      })),
      skipDuplicates: true,
    });
    await tx.userPreferences.upsert({
      where: { userId },
      create: { userId, ...input.preferences },
      update: input.preferences,
    });
  });
  await recomputeOnboarded(userId);
  return getMatchSettings(userId);
}

export async function setProfileImageUrl(userId: string, url: string): Promise<UserPublic> {
  if (env.NODE_ENV === 'production') {
    const expectedPrefix = `https://storage.googleapis.com/${env.FIREBASE_STORAGE_BUCKET}/profile-images/${userId}/`;
    if (!url.startsWith(expectedPrefix)) {
      throw new AppError(400, 'INVALID_PROFILE_IMAGE_URL', '허용되지 않은 프로필 이미지 URL입니다.');
    }
  }
  const current = await prisma.user.findUnique({
    where: { id: userId },
    select: { profileImageUrl: true },
  });
  if (current === null) {
    throw new AppError(404, 'USER_NOT_FOUND', '유저를 찾을 수 없습니다.');
  }
  const finalizedUrl = await validateAndPublishProfileImage(userId, url);
  const user = await prisma.user.update({
    where: { id: userId },
    data: { profileImageUrl: finalizedUrl },
  });
  if (
    current.profileImageUrl !== null &&
    current.profileImageUrl !== finalizedUrl
  ) {
    try {
      await deleteFirebaseProfileImage(userId, current.profileImageUrl);
    } catch (error) {
      logger.warn('previous profile image cleanup failed', {
        userId,
        message: error instanceof Error ? error.message : 'unknown',
      });
    }
  }
  return recomputeOnboarded(user.id);
}

export async function setPushToken(userId: string, token: string): Promise<void> {
  await prisma.$transaction([
    prisma.user.updateMany({
      where: { fcmToken: token, id: { not: userId } },
      data: { fcmToken: null },
    }),
    prisma.user.update({ where: { id: userId }, data: { fcmToken: token } }),
  ]);
}

export async function clearPushToken(userId: string): Promise<void> {
  await prisma.user.update({ where: { id: userId }, data: { fcmToken: null } });
}

export async function setAiConsent(
  userId: string,
  accepted: boolean,
  version: string,
): Promise<UserPublic> {
  if (accepted && version !== env.AI_CONSENT_VERSION) {
    throw new AppError(
      409,
      'AI_CONSENT_VERSION_OUTDATED',
      'AI 데이터 사용 안내가 변경되었습니다. 최신 안내를 확인해 주세요.',
    );
  }
  const user = await prisma.user.update({
    where: { id: userId },
    data: accepted
      ? {
          aiConsentAt: new Date(),
          aiConsentVersion: env.AI_CONSENT_VERSION,
        }
      : {
          aiConsentAt: null,
          aiConsentVersion: null,
        },
  });
  return toUserPublic(user);
}

export async function acceptLegalTerms(userId: string, legalVersion: string): Promise<User> {
  const acceptedAt = new Date();
  return prisma.user.update({
    where: { id: userId },
    data: {
      termsAcceptedAt: acceptedAt,
      privacyAcceptedAt: acceptedAt,
      legalVersion,
    },
  });
}

export async function deleteUserAccount(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      firebaseUid: true,
      matchesAsA: { select: { id: true } },
      matchesAsB: { select: { id: true } },
    },
  });
  if (user === null) {
    throw new AppError(404, 'USER_NOT_FOUND', '사용자를 찾을 수 없습니다.');
  }

  const job = await prisma.$transaction(async (tx) => {
    const createdJob = await tx.accountDeletionJob.upsert({
      where: { userId },
      create: { userId, firebaseUid: user.firebaseUid },
      update: {
        firebaseUid: user.firebaseUid,
        nextAttemptAt: new Date(),
        lastError: null,
      },
    });
    await tx.user.delete({ where: { id: userId } });
    return createdJob;
  });

  const matchIds = [...user.matchesAsA, ...user.matchesAsB].map((match) => match.id);
  const cleanup = redis.pipeline();
  matchIds.forEach((matchId) => cleanup.del(`chat:messages:${matchId}`));
  cleanup.del(`notify:daily:${userId}`);
  const cacheCleanup = await Promise.allSettled([cleanup.exec(), removeUserLocation(userId)]);
  if (cacheCleanup.some((result) => result.status === 'rejected')) {
    logger.warn('account cache cleanup partially failed', { userId });
  }
  try {
    await processAccountDeletionJob(job);
  } catch (error) {
    logger.error('account cleanup job deferred after immediate processing error', {
      userId,
      message: error instanceof Error ? error.message : 'unknown',
    });
  }
}

export async function deleteUserAccountByFirebaseIdentity(
  firebaseUid: string,
  phone: string | null,
): Promise<boolean> {
  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { firebaseUid },
        ...(phone !== null ? [{ phone }] : []),
      ],
    },
    select: { id: true },
  });
  if (user === null) return false;
  try {
    await deleteUserAccount(user.id);
    return true;
  } catch (error) {
    if (error instanceof AppError && error.code === 'USER_NOT_FOUND') return false;
    throw error;
  }
}
