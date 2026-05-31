// 매칭 라이프사이클 — 후보 생성/알림, 호감·패스 응답, 만료 처리.
// ⚠️ 단방향 호감 비노출: 클라이언트로 나가는 모든 값은 toMatchStateView 를 거치며,
//    상대방 응답(aResponse/bResponse)은 절대 포함되지 않는다.

import {
  MATCH_EXPIRY_HOURS,
  type MatchResponseChoice,
  type MatchStateView,
  type MatchStatus,
  type ProfileHint,
  type RevealedProfile,
} from '@sharelove/shared';
import type { MatchRequest } from '@prisma/client';

import { logger } from '../config/logger';
import { prisma } from '../config/prisma';
import { AppError } from '../middleware/errorHandler';
import { notifyUser } from './notificationService';

export interface CandidateInput {
  userAId: string;
  userBId: string;
  commonTags: string[];
}

function parseCommonTags(json: string): string[] {
  try {
    const parsed: unknown = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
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
): MatchStateView {
  const isA = record.userAId === viewerId;
  const myResponse: MatchResponseChoice = isA ? record.aResponse : record.bResponse;
  const hint: ProfileHint = { commonTags: parseCommonTags(record.commonTags) };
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
  if (record.status !== 'matched') return toMatchStateView(record, viewerId);

  const otherId = record.userAId === viewerId ? record.userBId : record.userAId;
  const other = await prisma.user.findUnique({
    where: { id: otherId },
    select: { id: true, name: true, profileImageUrl: true },
  });
  if (other === null) return toMatchStateView(record, viewerId);

  const revealed: RevealedProfile = {
    userId: other.id,
    name: other.name,
    profileImageUrl: other.profileImageUrl,
    commonTags: parseCommonTags(record.commonTags),
  };
  return toMatchStateView(record, viewerId, revealed);
}

/** 매칭 후보 생성 + 양쪽 익명 알림 (Step 4 배치 잡에서 호출) */
export async function createMatchFromCandidate(c: CandidateInput): Promise<MatchRequest> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + MATCH_EXPIRY_HOURS * 3600 * 1000);

  const record = await prisma.matchRequest.create({
    data: {
      userAId: c.userAId,
      userBId: c.userBId,
      commonTags: JSON.stringify(c.commonTags),
      notifiedAt: now,
      expiresAt,
      status: 'pending',
    },
  });

  const hintText = c.commonTags.slice(0, 3).join(', ');
  const body =
    hintText.length > 0
      ? `근처에 ${hintText} 취향이 맞는 분이 있어요 💫`
      : '근처에 취향이 잘 맞는 분이 있어요 💫';
  const payload = { title: 'ShareLove', body, data: { matchId: record.id, type: 'match_candidate' } };
  await Promise.all([notifyUser(c.userAId, payload), notifyUser(c.userBId, payload)]);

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
  return Promise.all(records.map((r) => viewForUser(r, userId)));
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
