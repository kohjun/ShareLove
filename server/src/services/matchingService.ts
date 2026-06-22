// 주기 배치 매칭 — 근접(Redis) × 선호(DB) × 호환성(ai-engine) → 후보 + 24h 중복방지 락.
// 매칭 후보의 영속화(match_requests)와 알림(FCM)은 Step 5 에서 추가.

import {
  MATCH_RADIUS_METERS,
  REMATCH_COOLDOWN_HOURS,
  type AiUserProfile,
  type Gender,
  type GeoPoint,
  type CachedLocation,
  type SubscriptionTier,
} from '@sharelove/shared';

import { logger } from '../config/logger';
import { prisma } from '../config/prisma';
import { redis } from '../config/redis';
import { AppError } from '../middleware/errorHandler';
import { ageFromBirthDate, isMutuallyEligible, pairKey } from '../utils/matching';
import { scoreCompatibilityBatch, type CompatibilityPair } from './aiClient';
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
  subscriptionTier: SubscriptionTier;
}

const GEO_KEY = 'user:locations:geo';
const PREFIX = 'user:location:';
const keyOf = (userId: string): string => `${PREFIX}${userId}`;
const dedupKey = (idA: string, idB: string): string => `match:pair:${pairKey(idA, idB)}`;

const toAiProfile = (u: ActiveUser): AiUserProfile => ({
  userId: u.id,
  tags: u.tags,
  behaviorVector: [], // MVP: 행동 벡터 미사용 → ai-engine 태그 폴백
});

export async function runMatchingRound(now: Date = new Date()): Promise<MatchCandidate[]> {
  const keys = await redis.zrange(GEO_KEY, 0, -1);
  if (keys.length === 0) return [];

  // 1) Load DB user profiles for active IDs in Redis
  const dbUsers = await prisma.user.findMany({
    where: { id: { in: keys }, onboarded: true, suspendedAt: null },
    include: { tags: true, preferences: true },
  });

  if (dbUsers.length === 0) return [];

  // Free users can only have one pending or matched request at a time.
  const activeMatches = await prisma.matchRequest.findMany({
    where: {
      status: { in: ['pending', 'matched'] },
      OR: [
        { userAId: { in: keys } },
        { userBId: { in: keys } },
      ],
    },
    select: {
      userAId: true,
      userBId: true,
    },
  });
  const activeLimitedUserIds = new Set<string>();
  activeMatches.forEach((m) => {
    activeLimitedUserIds.add(m.userAId);
    activeLimitedUserIds.add(m.userBId);
  });

  const blocks = await prisma.block.findMany({
    where: {
      blockerId: { in: keys },
      blockedId: { in: keys },
    },
    select: { blockerId: true, blockedId: true },
  });
  const blockedPairs = new Set(blocks.map((b) => pairKey(b.blockerId, b.blockedId)));

  // 2) Fetch locations for these DB users from Redis and prune expired ones
  const locPipeline = redis.pipeline();
  dbUsers.forEach((u) => locPipeline.get(keyOf(u.id)));
  const locStrings = await locPipeline.exec();

  const activeUsersMap = new Map<string, GeoPoint>();
  const usersMap = new Map<string, ActiveUser>();
  const expiredIds: string[] = [];

  dbUsers.forEach((u, index) => {
    if (u.preferences === null || u.birthDate === null || u.gender === null) return;
    if (u.subscriptionTier === 'free' && activeLimitedUserIds.has(u.id)) {
      return; // Free tier user is locked to their active match
    }
    const resTuple = locStrings ? locStrings[index] : null;
    const raw = resTuple ? (resTuple[1] as string | null) : null;
    if (raw !== null) {
      const loc = JSON.parse(raw) as CachedLocation;
      const location = { lat: loc.lat, lng: loc.lng };
      activeUsersMap.set(u.id, location);
      usersMap.set(u.id, {
        id: u.id,
        gender: u.gender,
        age: ageFromBirthDate(u.birthDate, now),
        tags: u.tags.map((t) => `${t.tagCategory}:${t.tagValue}`),
        targetGender: u.preferences.targetGender,
        ageMin: u.preferences.ageMin,
        ageMax: u.preferences.ageMax,
        location,
        subscriptionTier: u.subscriptionTier,
      });
    } else {
      expiredIds.push(u.id);
    }
  });

  if (expiredIds.length > 0) {
    void redis.zrem(GEO_KEY, ...expiredIds);
  }

  const activeIds = Array.from(usersMap.keys());
  if (activeIds.length < 2) return [];

  // 3) Batch search nearby users with dynamic radius: VIP = 3000m, Others = 500m
  const geoPipeline = redis.pipeline();
  activeIds.forEach((id) => {
    const user = usersMap.get(id)!;
    const radius = user.subscriptionTier === 'vip' ? 3000 : MATCH_RADIUS_METERS;
    geoPipeline.georadius(
      GEO_KEY,
      user.location.lng,
      user.location.lat,
      radius,
      'm',
    );
  });
  const geoResults = await geoPipeline.exec();

  const pairs: Array<{ aId: string; bId: string }> = [];
  const processedPairs = new Set<string>();

  activeIds.forEach((aId, index) => {
    const resTuple = geoResults ? geoResults[index] : null;
    const nearby = resTuple ? (resTuple[1] as string[] | null) : null;
    if (!nearby) return;

    nearby.forEach((bId) => {
      if (bId === aId) return;
      if (!usersMap.has(bId)) return;

      const pKey = pairKey(aId, bId);
      if (processedPairs.has(pKey)) return;
      if (blockedPairs.has(pKey)) return;
      processedPairs.add(pKey);

      const first = aId < bId ? aId : bId;
      const second = aId < bId ? bId : aId;

      pairs.push({ aId: first, bId: second });
    });
  });

  if (pairs.length === 0) return [];

  // 4) Filter out pairs that already have a 24h Lock in Redis
  const lockPipeline = redis.pipeline();
  pairs.forEach((p) => {
    lockPipeline.exists(dedupKey(p.aId, p.bId));
  });
  const lockResults = await lockPipeline.exec();

  const unlockedPairs: typeof pairs = [];
  pairs.forEach((p, index) => {
    const resTuple = lockResults ? lockResults[index] : null;
    const locked = resTuple ? (resTuple[1] as number) : 0;
    if (locked !== 1) {
      unlockedPairs.push(p);
    }
  });

  if (unlockedPairs.length === 0) return [];

  // 5) Build eligible candidate list and check mutual preferences
  const eligiblePairs: Array<{ a: ActiveUser; b: ActiveUser }> = [];
  unlockedPairs.forEach((p) => {
    const a = usersMap.get(p.aId);
    const b = usersMap.get(p.bId);
    if (!a || !b) return;
    if (isMutuallyEligible(a, b)) {
      eligiblePairs.push({ a, b });
    }
  });

  if (eligiblePairs.length === 0) return [];

  // 6) Batch call AI compatibility scoring engine
  const aiPairs: CompatibilityPair[] = eligiblePairs.map(({ a, b }) => ({
    userA: toAiProfile(a),
    userB: toAiProfile(b),
  }));
  const results = await scoreCompatibilityBatch(aiPairs);

  const candidates: MatchCandidate[] = [];
  for (let k = 0; k < eligiblePairs.length; k += 1) {
    const result = results[k];
    if (result === undefined || !result.isMatchCandidate) continue;
    const { a, b } = eligiblePairs[k];

    const acquired = await redis.set(
      dedupKey(a.id, b.id),
      '1',
      'EX',
      REMATCH_COOLDOWN_HOURS * 3600,
      'NX',
    );
    if (acquired === null) continue;

    try {
      await createMatchFromCandidate({
        userAId: a.id,
        userBId: b.id,
        commonTags: result.commonTags,
      });
    } catch (error) {
      await redis.del(dedupKey(a.id, b.id));
      if (
        error instanceof AppError &&
        (error.code === 'FREE_DAILY_MATCH_LIMIT' ||
          error.code === 'FREE_ACTIVE_MATCH_EXISTS')
      ) {
        continue;
      }
      throw error;
    }
    candidates.push({
      userAId: a.id,
      userBId: b.id,
      score: result.score,
      commonTags: result.commonTags,
    });
  }

  logger.info('matching round complete', {
    active: activeIds.length,
    evaluated: eligiblePairs.length,
    candidates: candidates.length,
  });
  return candidates;
}
