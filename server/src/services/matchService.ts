// 매칭 라이프사이클 — 후보 생성/알림, 호감·패스 응답, 만료 처리.
// ⚠️ 단방향 호감 비노출: 클라이언트로 나가는 모든 값은 toMatchStateView 를 거치며,
//    상대방 응답(aResponse/bResponse)은 절대 포함되지 않는다.

import {
  FREE_DAILY_NOTIFY_LIMIT,
  MATCH_EXPIRY_HOURS,
  type MatchResponseChoice,
  type MatchStateView,
  type MatchStatus,
  type ProfileHint,
  type ProfileTagGroups,
  type RevealedProfile,
  type TagCategory,
} from '@sharelove/shared';
import { Prisma, type MatchRequest } from '@prisma/client';

import { logger } from '../config/logger';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { notifyUser } from './notificationService';
import { areUsersBlocked } from './blockService';

export interface CandidateInput {
  userAId: string;
  userBId: string;
  commonTags: string[];
}

type HintUser = {
  birthDate: Date | null;
  region: string | null;
  tags: Array<{ tagCategory: TagCategory; tagValue: string }>;
};

export async function hasCurrentAiConsentForMatch(matchId: string): Promise<boolean> {
  const match = await prisma.matchRequest.findUnique({
    where: { id: matchId },
    select: {
      userA: { select: { aiConsentVersion: true } },
      userB: { select: { aiConsentVersion: true } },
    },
  });
  return (
    match !== null &&
    match.userA.aiConsentVersion === env.AI_CONSENT_VERSION &&
    match.userB.aiConsentVersion === env.AI_CONSENT_VERSION
  );
}

function parseCommonTags(json: string): string[] {
  try {
    const parsed: unknown = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function tagText(tag: string): string {
  const [, value] = tag.split(':');
  return value ?? tag;
}

function ageBand(birthDate: Date | null, now: Date = new Date()): string | undefined {
  if (birthDate === null) return undefined;
  let age = now.getFullYear() - birthDate.getFullYear();
  const hasBirthdayPassed =
    now.getMonth() > birthDate.getMonth() ||
    (now.getMonth() === birthDate.getMonth() && now.getDate() >= birthDate.getDate());
  if (!hasBirthdayPassed) age -= 1;
  if (age < 18 || age > 99) return undefined;
  const decade = Math.floor(age / 10) * 10;
  const offset = age - decade;
  const phase = offset <= 3 ? '초반' : offset <= 6 ? '중반' : '후반';
  return `${decade}대 ${phase}`;
}

function coarseRegion(region: string | null): string | undefined {
  const trimmed = region?.trim();
  if (trimmed === undefined || trimmed.length === 0) return undefined;
  return trimmed.split(/\s+/).slice(0, 2).join(' ');
}

function tagGroups(tags: HintUser['tags']): ProfileTagGroups {
  return tags.reduce<ProfileTagGroups>((groups, tag) => {
    const key = tag.tagCategory;
    groups[key] = [...(groups[key] ?? []), tag.tagValue];
    return groups;
  }, {});
}

function conversationStarters(commonTags: string[], groups: ProfileTagGroups): string[] {
  const common = commonTags.map(tagText).slice(0, 3);
  const starters: string[] = [];
  if (common.length > 0) {
    starters.push(`${common.join(', ')} 이야기를 자연스럽게 꺼내보세요.`);
  }
  if ((groups.hobby?.length ?? 0) > 0) {
    starters.push(`${groups.hobby?.slice(0, 2).join(', ')} 취미로 주말 이야기를 시작해보세요.`);
  }
  if ((groups.lifestyle?.length ?? 0) > 0) {
    starters.push(`${groups.lifestyle?.slice(0, 2).join(', ')} 라이프스타일이 잘 맞을 수 있어요.`);
  }
  if ((groups.food?.length ?? 0) > 0) {
    starters.push(`${groups.food?.slice(0, 2).join(', ')} 맛집 이야기로 가볍게 시작해보세요.`);
  }
  return starters.slice(0, 3);
}

function buildHint(record: MatchRequest, other?: HintUser): ProfileHint {
  const commonTags = parseCommonTags(record.commonTags);
  if (other === undefined) return { commonTags };
  const groups = tagGroups(other.tags);
  return {
    commonTags,
    ageBand: ageBand(other.birthDate),
    region: coarseRegion(other.region),
    tagsByCategory: groups,
    conversationStarters: conversationStarters(commonTags, groups),
  };
}

/** 순수: 양쪽 응답 → 상태 (둘 다 like 일 때만 matched) */
export function resolveStatus(a: MatchResponseChoice, b: MatchResponseChoice): MatchStatus {
  return a === 'like' && b === 'like' ? 'matched' : 'pending';
}

/** 순수: 뷰어 관점의 안전한 View (상대 응답 미포함) */
export function toMatchStateView(
  record: MatchRequest,
  viewerId: string,
  revealed?: RevealedProfile,
  hint: ProfileHint = buildHint(record),
): MatchStateView {
  const isA = record.userAId === viewerId;
  const myResponse: MatchResponseChoice = isA ? record.aResponse : record.bResponse;
  const base: MatchStateView = {
    matchId: record.id,
    status: record.status,
    myResponse,
    expiresAt: record.expiresAt.toISOString(),
    hint,
  };
  return revealed !== undefined ? { ...base, revealedProfile: revealed } : base;
}

async function viewForUser(record: MatchRequest, viewerId: string): Promise<MatchStateView> {
  const otherId = record.userAId === viewerId ? record.userBId : record.userAId;
  if (await areUsersBlocked(viewerId, otherId)) {
    throw new AppError(403, 'USER_BLOCKED', '차단된 사용자와의 매칭에는 접근할 수 없습니다.');
  }
  const other = await prisma.user.findUnique({
    where: { id: otherId },
    select: {
      id: true,
      name: true,
      birthDate: true,
      region: true,
      profileImageUrl: true,
      tags: { select: { tagCategory: true, tagValue: true } },
    },
  });
  if (other === null) return toMatchStateView(record, viewerId);
  const hint = buildHint(record, other);
  if (record.status !== 'matched') return toMatchStateView(record, viewerId, undefined, hint);

  const revealed: RevealedProfile = {
    userId: other.id,
    name: other.name,
    profileImageUrl: other.profileImageUrl,
    commonTags: parseCommonTags(record.commonTags),
    ageBand: hint.ageBand,
    region: hint.region,
    tagsByCategory: hint.tagsByCategory,
  };
  return toMatchStateView(record, viewerId, revealed, hint);
}

/** 매칭 후보 생성 + 양쪽 익명 알림 (Step 4 배치 잡에서 호출) */
export async function createMatchFromCandidate(c: CandidateInput): Promise<MatchRequest> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + MATCH_EXPIRY_HOURS * 3600 * 1000);
  const dayStart = new Date(now);
  dayStart.setUTCHours(0, 0, 0, 0);

  const record = await prisma.$transaction(async (tx) => {
    const users = await tx.user.findMany({
      where: { id: { in: [c.userAId, c.userBId] } },
      select: { id: true, subscriptionTier: true },
    });
    if (users.length !== 2) {
      throw new AppError(404, 'USER_NOT_FOUND', '매칭 사용자를 찾을 수 없습니다.');
    }

    const freeUserIds = users
      .filter((user) => user.subscriptionTier === 'free')
      .map((user) => user.id);
    if (freeUserIds.length > 0) {
      const activeMatch = await tx.matchRequest.findFirst({
        where: {
          status: { in: ['pending', 'matched'] },
          OR: [
            { userAId: { in: freeUserIds } },
            { userBId: { in: freeUserIds } },
          ],
        },
        select: { id: true },
      });
      if (activeMatch !== null) {
        throw new AppError(
          409,
          'FREE_ACTIVE_MATCH_EXISTS',
          '무료 요금제는 한 번에 하나의 매칭만 진행할 수 있습니다.',
        );
      }
    }

    for (const user of users) {
      if (user.subscriptionTier !== 'free') continue;
      await tx.user.updateMany({
        where: {
          id: user.id,
          OR: [{ notifyResetAt: null }, { notifyResetAt: { lt: dayStart } }],
        },
        data: { dailyNotifyCount: 0, notifyResetAt: dayStart },
      });
      const reserved = await tx.user.updateMany({
        where: {
          id: user.id,
          subscriptionTier: 'free',
          dailyNotifyCount: { lt: FREE_DAILY_NOTIFY_LIMIT },
        },
        data: { dailyNotifyCount: { increment: 1 } },
      });
      if (reserved.count !== 1) {
        throw new AppError(
          429,
          'FREE_DAILY_MATCH_LIMIT',
          '무료 요금제의 오늘 매칭 알림 한도를 사용했습니다.',
        );
      }
    }

    return tx.matchRequest.create({
      data: {
        userAId: c.userAId,
        userBId: c.userBId,
        commonTags: JSON.stringify(c.commonTags),
        notifiedAt: now,
        expiresAt,
        status: 'pending',
      },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  const hintText = c.commonTags.slice(0, 3).join(', ');
  const body =
    hintText.length > 0
      ? `근처에 ${hintText} 취향이 맞는 분이 있어요 💫`
      : '근처에 취향이 잘 맞는 분이 있어요 💫';
  const payload = { title: 'ShareLove', body, data: { matchId: record.id, type: 'match_candidate' } };
  const notifications = await Promise.allSettled([
    notifyUser(c.userAId, payload),
    notifyUser(c.userBId, payload),
  ]);
  if (notifications.some((result) => result.status === 'rejected')) {
    logger.warn('match notification dispatch partially failed', { matchId: record.id });
  }

  return record;
}

/** 호감/패스 응답. 상대 응답은 절대 반환하지 않는다. */
export async function respond(
  userId: string,
  matchId: string,
  choice: 'like' | 'pass',
): Promise<MatchStateView> {
  const record = await prisma.matchRequest.findUnique({ where: { id: matchId } });
  if (record === null) throw new AppError(404, 'MATCH_NOT_FOUND', '매칭을 찾을 수 없습니다.');
  if (record.userAId !== userId && record.userBId !== userId) {
    throw new AppError(403, 'FORBIDDEN', '권한이 없습니다.');
  }

  if (record.status !== 'pending') {
    return viewForUser(record, userId); // 이미 성사/만료 — 현재 상태만
  }
  if (record.expiresAt.getTime() < Date.now()) {
    const expired = await prisma.matchRequest.update({
      where: { id: matchId },
      data: { status: 'expired' },
    });
    return toMatchStateView(expired, userId);
  }

  const isA = record.userAId === userId;
  const aResponse: MatchResponseChoice = isA ? choice : record.aResponse;
  const bResponse: MatchResponseChoice = isA ? record.bResponse : choice;
  const status = resolveStatus(aResponse, bResponse);

  const updated = await prisma.matchRequest.update({
    where: { id: matchId },
    data: { aResponse, bResponse, status },
  });

  if (status === 'matched') {
    const payload = {
      title: '매칭 성사 💞',
      body: '서로 호감을 표시했어요! 대화를 시작해보세요.',
      data: { matchId, type: 'matched' },
    };
    await Promise.all([notifyUser(updated.userAId, payload), notifyUser(updated.userBId, payload)]);
  }

  return viewForUser(updated, userId);
}

export async function listMyMatches(userId: string): Promise<MatchStateView[]> {
  const records = await prisma.matchRequest.findMany({
    where: {
      OR: [{ userAId: userId }, { userBId: userId }],
      status: { in: ['pending', 'matched'] },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  const views = await Promise.all(
    records.map(async (record) => {
      const otherId = record.userAId === userId ? record.userBId : record.userAId;
      return (await areUsersBlocked(userId, otherId)) ? null : viewForUser(record, userId);
    }),
  );
  return views.filter((view): view is MatchStateView => view !== null);
}

export async function getMatch(userId: string, matchId: string): Promise<MatchStateView> {
  const record = await prisma.matchRequest.findUnique({ where: { id: matchId } });
  if (record === null) throw new AppError(404, 'MATCH_NOT_FOUND', '매칭을 찾을 수 없습니다.');
  if (record.userAId !== userId && record.userBId !== userId) {
    throw new AppError(403, 'FORBIDDEN', '권한이 없습니다.');
  }
  return viewForUser(record, userId);
}

/** 만료 처리 — pending & expiresAt 경과 → expired + 부드러운 알림(거절 비노출) */
export async function expireStaleMatches(now: Date = new Date()): Promise<number> {
  const stale = await prisma.matchRequest.findMany({
    where: { status: 'pending', expiresAt: { lt: now } },
    select: { id: true, userAId: true, userBId: true },
  });
  if (stale.length === 0) return 0;

  await prisma.matchRequest.updateMany({
    where: { id: { in: stale.map((s) => s.id) } },
    data: { status: 'expired' },
  });

  await Promise.all(
    stale.flatMap((s) => {
      const payload = {
        title: 'ShareLove',
        body: '이번엔 타이밍이 맞지 않았어요. 또 좋은 인연을 찾아드릴게요.',
        data: { matchId: s.id, type: 'expired' },
      };
      return [notifyUser(s.userAId, payload), notifyUser(s.userBId, payload)];
    }),
  );

  logger.info('expired stale matches', { count: stale.length });
  return stale.length;
}

export async function leaveMatch(userId: string, matchId: string): Promise<void> {
  const record = await prisma.matchRequest.findUnique({ where: { id: matchId } });
  if (record === null) throw new AppError(404, 'MATCH_NOT_FOUND', '매칭을 찾을 수 없습니다.');
  if (record.userAId !== userId && record.userBId !== userId) {
    throw new AppError(403, 'FORBIDDEN', '권한이 없습니다.');
  }

  await prisma.matchRequest.update({
    where: { id: matchId },
    data: { status: 'expired' },
  });
}
