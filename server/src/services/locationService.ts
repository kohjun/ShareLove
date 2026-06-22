// 위치 캐시 + 근접 감지.
// 제약: 위치는 Redis TTL(LOCATION_TTL_SECONDS)만, DB 영구 저장 없음.

import {
  LOCATION_TTL_SECONDS,
  MATCH_RADIUS_METERS,
  type CachedLocation,
  type GeoPoint,
} from '@sharelove/shared';

import { redis } from '../config/redis';

const PREFIX = 'user:location:';
const keyOf = (userId: string): string => `${PREFIX}${userId}`;
const GEO_KEY = 'user:locations:geo';
const TELEPORT_PREFIX = 'user:teleport:';
const teleportKeyOf = (userId: string): string => `${TELEPORT_PREFIX}${userId}`;

export async function getTeleportLocation(userId: string): Promise<GeoPoint | null> {
  const raw = await redis.get(teleportKeyOf(userId));
  if (raw === null) return null;
  return JSON.parse(raw) as GeoPoint;
}

export async function teleportLocation(userId: string, point: GeoPoint): Promise<void> {
  await redis.set(teleportKeyOf(userId), JSON.stringify(point), 'EX', 86400); // 24 hours TTL
  // Update location immediately to apply teleport coordinates
  await saveLocation(userId, point);
}

export async function cancelTeleport(userId: string): Promise<void> {
  await redis.del(teleportKeyOf(userId));
}

export async function removeUserLocation(userId: string): Promise<void> {
  await redis
    .pipeline()
    .del(keyOf(userId))
    .del(teleportKeyOf(userId))
    .zrem(GEO_KEY, userId)
    .exec();
}

export async function saveLocation(userId: string, point: GeoPoint): Promise<void> {
  let targetPoint = point;
  const teleport = await getTeleportLocation(userId);
  if (teleport !== null) {
    targetPoint = teleport;
  }

  const value: CachedLocation = { lat: targetPoint.lat, lng: targetPoint.lng, timestamp: Date.now() };
  await redis.pipeline()
    .set(keyOf(userId), JSON.stringify(value), 'EX', LOCATION_TTL_SECONDS)
    .geoadd(GEO_KEY, targetPoint.lng, targetPoint.lat, userId)
    .exec();
}

export async function getLocation(userId: string): Promise<CachedLocation | null> {
  const raw = await redis.get(keyOf(userId));
  if (raw === null) return null;
  return JSON.parse(raw) as CachedLocation;
}

/** 캐시에 살아있는(=TTL 미만) 모든 유저 위치 조회 (매칭 배치 잡에서도 사용) */
export async function getAllLocations(): Promise<Array<{ userId: string; location: GeoPoint }>> {
  const keys = await redis.zrange(GEO_KEY, 0, -1);
  if (keys.length === 0) return [];

  const pipeline = redis.pipeline();
  keys.forEach((k) => pipeline.get(keyOf(k)));
  const locStrings = await pipeline.exec();

  const result: Array<{ userId: string; location: GeoPoint }> = [];
  const expiredIds: string[] = [];

  keys.forEach((key, i) => {
    const resTuple = locStrings ? locStrings[i] : null;
    const val = resTuple ? (resTuple[1] as string | null) : null;
    if (val !== null) {
      const loc = JSON.parse(val) as CachedLocation;
      result.push({ userId: key, location: { lat: loc.lat, lng: loc.lng } });
    } else {
      expiredIds.push(key);
    }
  });

  if (expiredIds.length > 0) {
    void redis.zrem(GEO_KEY, ...expiredIds);
  }

  return result;
}

/** 본인 기준 radius 이내의 다른 유저 id (본인 제외). 매칭 후보 산정에 사용(Step 4/5). */
export async function findNearbyUserIds(
  userId: string,
  radiusMeters: number = MATCH_RADIUS_METERS,
): Promise<string[]> {
  const self = await getLocation(userId);
  if (self === null) return [];

  const nearbyIds = (await redis.georadius(
    GEO_KEY,
    self.lng,
    self.lat,
    radiusMeters,
    'm',
  )) as string[];

  const filteredIds = nearbyIds.filter((id) => id !== userId);
  if (filteredIds.length === 0) return [];

  const pipeline = redis.pipeline();
  filteredIds.forEach((id) => {
    pipeline.exists(keyOf(id));
  });
  const existResults = await pipeline.exec();

  const activeIds: string[] = [];
  const expiredIds: string[] = [];

  filteredIds.forEach((id, index) => {
    const resTuple = existResults ? existResults[index] : null;
    const exists = resTuple ? (resTuple[1] as number) : 0;
    if (exists === 1) {
      activeIds.push(id);
    } else {
      expiredIds.push(id);
    }
  });

  if (expiredIds.length > 0) {
    void redis.zrem(GEO_KEY, ...expiredIds);
  }

  return activeIds;
}
