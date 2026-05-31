// 주기 배치 매칭 — 근접(Redis) × 선호(DB) × 호환성(ai-engine) → 후보 + 24h 중복방지 락.
// 매칭 후보의 영속화(match_requests)와 알림(FCM)은 Step 5 에서 추가.

import {
  MATCH_RADIUS_METERS,
  REMATCH_COOLDOWN_HOURS,
  type AiUserProfile,
  type Gender,
  type GeoPoint,
} from '@sharelove/shared';

import { logger } from '../config/logger';
import { prisma } from '../config/prisma';
import { redis } from '../config/redis';
import { haversineMeters } from '../utils/geo';
import { ageFromBirthDate, isMutuallyEligible, pairKey } from '../utils/matching';
import { scoreCompatibilityBatch, type CompatibilityPair } from './aiClient';
import { getAllLocations } from './locationService';
import { createMatchFromCandidate } from './matchService';

export interface MatchCandidate {
  userAId: string;
  userBId: string;
  score: number;
  commonTags: string[];
}

interface ActiveUser {
  id: string;
  gender: Gender;
  age: number;
  tags: string[];
  targetGender: Gender;
  ageMin: number;
  ageMax: number;
  location: GeoPoint;
}

const dedupKey = (idA: string, idB: string): string => `match:pair:${pairKey(idA, idB)}`;

const toAiProfile = (u: ActiveUser): AiUserProfile => ({
  userId: u.id,
  tags: u.tags,
  behaviorVector: [], // MVP: 행동 벡터 미사용 → ai-engine 태그 폴백
});

/** 활성(위치 캐시 보유)·온보딩 완료 유저를 적격성 판단 가능한 형태로 로드 */
async function loadActiveUsers(now: Date): Promise<ActiveUser[]> {
  const locations = await getAllLocations();
  if (locations.length < 2) return [];
  const locById = new Map(locations.map((l) => [l.userId, l.location]));

  const users = await prisma.user.findMany({
    where: { id: { in: [...locById.keys()] }, onboarded: true },
    include: { tags: true, preferences: true },
  });

  const active: ActiveUser[] = [];
  for (const u of users) {
    const location = locById.get(u.id);
    if (u.preferences === null || u.birthDate === null || u.gender === null) continue;
    if (location === undefined) continue;
    active.push({
      id: u.id,
      gender: u.gender,
      age: ageFromBirthDate(u.birthDate, now),
      tags: u.tags.map((t) => `${t.tagCategory}:${t.tagValue}`),
      targetGender: u.preferences.targetGender,
      ageMin: u.preferences.ageMin,
      ageMax: u.preferences.ageMax,
      location,
    });
  }
  return active;
}

export async function runMatchingRound(now: Date = new Date()): Promise<MatchCandidate[]> {
  const active = await loadActiveUsers(now);
  if (active.length < 2) return [];

  // 근접 + 상호 선호 + 미락(未lock) 쌍 수집
  const pairs: Array<{ a: ActiveUser; b: ActiveUser }> = [];
  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i];
      const b = active[j];
      if (haversineMeters(a.location, b.location) > MATCH_RADIUS_METERS) continue;
      if (!isMutuallyEligible(a, b)) continue;
      const locked = await redis.exists(dedupKey(a.id, b.id));
      if (locked === 1) continue;
      pairs.push({ a, b });
    }
  }
  if (pairs.length === 0) return [];

  const aiPairs: CompatibilityPair[] = pairs.map(({ a, b }) => ({
    userA: toAiProfile(a),
    userB: toAiProfile(b),
  }));
  const results = await scoreCompatibilityBatch(aiPairs);

  const candidates: MatchCandidate[] = [];
  for (let k = 0; k < pairs.length; k += 1) {
    const result = results[k];
    if (result === undefined || !result.isMatchCandidate) continue;
    const { a, b } = pairs[k];
    // 24h 중복 알림 방지 락 (NX). 새로 획득한 경우에만 후보 확정.
    const acquired = await redis.set(
      dedupKey(a.id, b.id),
      '1',
      'EX',
      REMATCH_COOLDOWN_HOURS * 3600,
      'NX',
    );
    if (acquired === null) continue;
    // 후보 영속화(match_requests) + 양쪽 익명 알림 (Step 5)
    await createMatchFromCandidate({
      userAId: a.id,
      userBId: b.id,
      commonTags: result.commonTags,
    });
    candidates.push({
      userAId: a.id,
      userBId: b.id,
      score: result.score,
      commonTags: result.commonTags,
    });
  }

  logger.info('matching round complete', {
    active: active.length,
    evaluated: pairs.length,
    candidates: candidates.length,
  });
  return candidates;
}
