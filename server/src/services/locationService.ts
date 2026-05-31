// 위치 캐시 + 근접 감지.
// 제약: 위치는 Redis TTL(LOCATION_TTL_SECONDS)만, DB 영구 저장 없음.

import {
  LOCATION_TTL_SECONDS,
  MATCH_RADIUS_METERS,
  type CachedLocation,
  type GeoPoint,
} from '@sharelove/shared';

import { redis } from '../config/redis';
import { filterWithinRadius } from '../utils/geo';

const PREFIX = 'user:location:';
const keyOf = (userId: string): string => `${PREFIX}${userId}`;

export async function saveLocation(userId: string, point: GeoPoint): Promise<void> {
  const value: CachedLocation = { lat: point.lat, lng: point.lng, timestamp: Date.now() };
  await redis.set(keyOf(userId), JSON.stringify(value), 'EX', LOCATION_TTL_SECONDS);
}

export async function getLocation(userId: string): Promise<CachedLocation | null> {
  const raw = await redis.get(keyOf(userId));
  if (raw === null) return null;
  return JSON.parse(raw) as CachedLocation;
}

/** 캐시에 살아있는(=TTL 미만) 모든 유저 위치 조회 (매칭 배치 잡에서도 사용) */
export async function getAllLocations(): Promise<Array<{ userId: string; location: GeoPoint }>> {
  const keys: string[] = [];
  let cursor = '0';
  do {
    const [next, batch] = await redis.scan(cursor, 'MATCH', `${PREFIX}*`, 'COUNT', 200);
    keys.push(...batch);
    cursor = next;
  } while (cursor !== '0');

  if (keys.length === 0) return [];

  const values = await redis.mget(keys);
  const result: Array<{ userId: string; location: GeoPoint }> = [];
  keys.forEach((key, i) => {
    const raw = values[i];
    if (raw === null || raw === undefined) return; // 조회 사이 만료
    const loc = JSON.parse(raw) as CachedLocation;
    result.push({ userId: key.slice(PREFIX.length), location: { lat: loc.lat, lng: loc.lng } });
  });
  return result;
}

/** 본인 기준 radius 이내의 다른 유저 id (본인 제외). 매칭 후보 산정에 사용(Step 4/5). */
export async function findNearbyUserIds(
  userId: string,
  radiusMeters: number = MATCH_RADIUS_METERS,
): Promise<string[]> {
  const self = await getLocation(userId);
  if (self === null) return [];

  const others = (await getAllLocations()).filter((o) => o.userId !== userId);
  return filterWithinRadius({ lat: self.lat, lng: self.lng }, others, radiusMeters);
}
