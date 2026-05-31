// 유저/프로필/태그/선호 도메인 로직 (Prisma).

import type { User } from '@prisma/client';
import type {
  SetPreferencesInput,
  SetTagsInput,
  UpdateBasicInfoInput,
  UserPublic,
} from '@sharelove/shared';
import { isValidTag } from '@sharelove/shared';

import { prisma } from '../config/prisma';
import { AppError } from '../middleware/errorHandler';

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
    user.region !== null;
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

export async function setProfileImageUrl(userId: string, url: string): Promise<UserPublic> {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { profileImageUrl: url },
  });
  return toUserPublic(user);
}

export async function setPushToken(userId: string, token: string): Promise<void> {
  await prisma.user.update({ where: { id: userId }, data: { fcmToken: token } });
}
